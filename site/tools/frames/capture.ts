/**
 * Captures one pass of the frames tool in one viewport: open the page, run the actions, then probe the
 * scope at every frame (dense, for the motion rules) and take a picture at every capture time, frozen
 * (through `window.frames.freeze`) or on the real clock (a screencast). Also the seek check: the
 * frozen picture at the clock time of a playing picture.
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, BrowserContext, Page } from 'playwright';
import type { Action, Options, Viewport } from './args.ts';
import type { Detail, Sample, Track } from './lint.ts';
import { decode, difference, onStages, shiftedDifference } from './pixels.ts';
import { probe, type Probe, type ProbeArgs, type Rect4, type ScopeProbe, type TextColours } from './probe.ts';
import type { Box } from './report.ts';

export interface Shot {
	/** Ms after the last action. */
	t: number;
	png: Buffer;
	/** The stage box inside the picture, when it differs from the picture. */
	stage: Box | null;
	/** The scope's text at that time, with `--text`. */
	text?: string | null;
	/** The colours in that text, with `--text`. */
	colours?: TextColours | null;
	/**
	 * Real passes: when the screencast frame shown was painted, in ms after the last action. A busy
	 * machine paints late, so this can lie a few frames before `t`; the seek check freezes at it.
	 */
	shown?: number;
}

export interface Pass {
	viewport: Viewport;
	reduced: boolean;
	mode: 'frozen' | 'real';
	track: Track;
	shots: Shot[];
	/** When each animation on the page ends, and how many still ran, per picture. */
	ends: number[];
	running: number[];
	/** Real passes: page clock time minus sample time, for the seek check. */
	clockOffset: number | null;
	/** Real passes with `--video`: the recording of the viewport and when the actions ended in it. */
	video: { path: string; start: number; crop: Box | null } | null;
}

/** What the tool needs of one pass: the page, the scope and the times. */
export interface Plan {
	options: Options;
	/** The element pictures are cut to, or null for the viewport. */
	crop: string | null;
	/** The scope the probe measures (default the crop, or the page). */
	scope: string | null;
	/** The box the picture rules judge (default the crop). */
	stage: string | null;
	/** Picture times. */
	times: number[];
	/** Dense probe step in frozen passes, in ms. */
	every: number;
	video: string | null;
}

/** The page as the tool sees it: the probe it installs and the freeze hook the root layout adds. */
type Hooked = Window & {
	__framesProbe: (args: ProbeArgs) => Probe;
	__framesStarted?: number;
	frames: { freeze?: (t: number | null) => Promise<void> };
};

export const digest = (png: Buffer) => createHash('sha1').update(png).digest('hex');

function pageUrl(options: Options): string {
	const url = new URL(options.path, options.base ?? undefined);
	url.searchParams.set('frames', '');
	return url.toString();
}

async function act(page: Page, action: Action) {
	switch (action.kind) {
		case 'click':
			return page.locator(action.selector).first().click();
		case 'hover':
			return page.locator(action.selector).first().hover();
		case 'waitfor':
			return page.locator(action.selector).first().waitFor();
		case 'wait':
			return page.waitForTimeout(action.ms);
		case 'press':
			return page.keyboard.press(action.key);
		case 'seek':
			// The replay scrub bar (timeline/Controls.svelte), counted from step 0.
			return page.evaluate((step) => {
				const input = document.querySelector<HTMLInputElement>('input[aria-label="Step"]');
				if (!input) throw new Error('seek: no replay scrub bar on the page');
				input.value = String(step);
				input.dispatchEvent(new Event('input', { bubbles: true }));
			}, action.step);
	}
}

async function open(browser: Browser, plan: Plan, viewport: Viewport, reduced: boolean, holdTimers: boolean) {
	const { options } = plan;
	const context = await browser.newContext({
		viewport,
		deviceScaleFactor: 1,
		reducedMotion: reduced ? 'reduce' : 'no-preference',
		...(plan.video ? { recordVideo: { dir: plan.video, size: viewport } } : {})
	});
	const page = await context.newPage();
	const opened = Date.now();
	await page.addInitScript({ content: `window.__framesProbe = ${probe.toString()};` });
	// Frozen passes hold the page's timers too, so nothing driven by setTimeout moves between frames.
	if (holdTimers) await page.clock.install();
	const response = await page.goto(pageUrl(options), { waitUntil: 'networkidle' });
	if (!response?.ok()) throw new Error(`${pageUrl(options)} answered ${response?.status() ?? 'nothing'}`);
	await page.evaluate(() => document.fonts.ready.then(() => undefined));
	await page.waitForTimeout(options.settle);
	if (plan.crop) {
		const target = page.locator(plan.crop).first();
		if ((await target.count()) === 0) throw new Error(`--crop ${plan.crop} matches nothing on ${options.path}`);
		await target.scrollIntoViewIfNeeded();
	}
	return { context, page, opened };
}

const probeArgs = (plan: Plan, full: boolean): ProbeArgs => ({
	scopes: [{ name: 'scope', selector: plan.scope ?? plan.crop }],
	watch: plan.options.watch,
	full,
	within: plan.options.within,
	crop: plan.crop,
	stage: plan.stage,
	text: plan.options.text
});

/**
 * Pauses the page clock a little ahead of its time: the clock keeps running while the time is read and
 * cannot go back, so on a busy machine (the kit runs passes side by side) it tries again further ahead.
 */
async function pause(page: Page) {
	for (const ahead of [100, 400, 1600]) {
		try {
			return await page.clock.pauseAt((await page.evaluate(() => Date.now())) + ahead);
		} catch (error) {
			if (!String(error).includes('fast-forward to the past') || ahead === 1600) throw error;
		}
	}
}

/** The visible part of the crop box, or the whole viewport without a crop. */
const clip = (box: Rect4 | null, viewport: Viewport) => {
	if (!box) return undefined;
	const x = Math.max(0, Math.floor(box[0]));
	const y = Math.max(0, Math.floor(box[1]));
	const width = Math.min(viewport.width - x, Math.ceil(box[0] + box[2]) - x);
	const height = Math.min(viewport.height - y, Math.ceil(box[1] + box[3]) - y);
	if (width <= 0 || height <= 0) throw new Error(`the crop element is outside the ${viewport.width}x${viewport.height} viewport`);
	return { x, y, width, height };
};

/** The stage box inside a picture cut at `cut`. */
const stageIn = (found: Probe, cut: { x: number; y: number } | undefined): Box | null =>
	found.stage ? { x: found.stage[0] - (cut?.x ?? 0), y: found.stage[1] - (cut?.y ?? 0), width: found.stage[2], height: found.stage[3] } : null;

/** Collects probes into a track. */
function tracker(withinFallback: () => Rect4 | null) {
	const samples: Sample[] = [];
	const details: Detail[] = [];
	const parents: Record<string, string | null> = {};
	let region: Rect4 | null = null;
	return {
		/** A probe at `t`; a full one belongs to the picture at `picture`. */
		add(t: number, found: Probe, picture = t) {
			const scope: ScopeProbe = found.scopes[0];
			Object.assign(parents, scope.parents);
			samples.push({ t, nodes: scope.nodes });
			region ??= found.within ?? scope.box ?? withinFallback();
			if (scope.full) details.push({ t: picture, nodes: scope.nodes, full: scope.full, region: found.within ?? scope.box ?? region });
		},
		track: (): Track => ({ samples, details, parents, region })
	};
}

export async function frozenPass(browser: Browser, plan: Plan, viewport: Viewport): Promise<Pass> {
	const { context, page } = await open(browser, plan, viewport, false, true);
	try {
		if (!(await page.evaluate(() => typeof (window as unknown as Hooked).frames?.freeze === 'function')))
			throw new Error('the page has no window.frames.freeze; is the preview built from this branch?');
		for (const action of plan.options.actions) await act(page, action);
		await pause(page);
		const pictures = new Set(plan.times);
		const span = Math.max(...plan.times);
		const dense = [...new Set([...plan.times, ...Array.from({ length: Math.floor(span / plan.every) + 1 }, (_, i) => i * plan.every)])].sort((a, b) => a - b);
		const track = tracker(() => [0, 0, viewport.width, viewport.height]);
		const shots: Shot[] = [];
		const ends: number[] = [];
		const running: number[] = [];
		for (const t of dense) {
			const picture = pictures.has(t);
			await page.evaluate((t) => (window as unknown as Hooked).frames.freeze!(t), t);
			const found = await page.evaluate((a) => (window as unknown as Hooked).__framesProbe(a), probeArgs(plan, picture));
			track.add(t, found);
			if (!picture) continue;
			const cut = clip(found.crop, viewport);
			shots.push({ t, png: await page.screenshot({ clip: cut }), stage: stageIn(found, cut), text: found.text, colours: found.colours });
			ends.push(...found.ends);
			running.push(found.running);
		}
		return { viewport, reduced: false, mode: 'frozen', track: track.track(), shots, ends, running, clockOffset: null, video: null };
	} finally {
		await context.close();
	}
}

/**
 * Which screencast frames a picture can still need. The picture probed at `t` shows the last frame
 * painted at or before `t`, so a frame is needed only when a picture probe falls between it and the
 * next frame. Probes are announced in order, so once the next frame is older than the latest probe, a
 * frame no picture landed on can go. The first frame stays, as the fallback before any frame.
 * Without this a real run held every frame (about 70 MB a second at 1440x900) in memory.
 */
export class Reel {
	readonly frames: { at: number; keep: boolean | null }[] = [];
	private pictures: number[] = [];
	private latest = -Infinity;
	private decided = 0;
	private readonly decide: (index: number, keep: boolean) => void;
	/** `decide` is called with the index of each frame once it is known to be needed or not. */
	constructor(decide: (index: number, keep: boolean) => void) {
		this.decide = decide;
	}

	frame(at: number) {
		this.frames.push({ at, keep: null });
		this.settle();
	}

	/** No probe will come before `at` (ms on the frames' clock); `picture` when that probe takes a picture. */
	probe(at: number, picture: boolean) {
		if (picture) this.pictures.push(at);
		this.latest = Math.max(this.latest, at);
		this.settle();
	}

	private settle() {
		while (this.decided + 1 < this.frames.length && this.frames[this.decided + 1].at <= this.latest) {
			const i = this.decided++;
			const [from, to] = [this.frames[i].at, this.frames[i + 1].at];
			const keep = i === 0 || this.pictures.some((p) => p >= from && p < to);
			this.frames[i].keep = keep;
			this.decide(i, keep);
		}
	}
}

/**
 * Records the page with the screencast. Frames wait in memory until the reel decides on them; the ones
 * a picture can need go to `dir` on disk, the rest are dropped.
 */
async function screencast(context: BrowserContext, page: Page, viewport: Viewport, dir: string) {
	const cdp = await context.newCDPSession(page);
	const pending = new Map<number, Buffer>();
	const files = new Map<number, string>();
	const writes: Promise<void>[] = [];
	const reel = new Reel((i, keep) => {
		const png = pending.get(i)!;
		pending.delete(i);
		if (!keep) return;
		const file = join(dir, `${String(i).padStart(6, '0')}.png`);
		files.set(i, file);
		writes.push(writeFile(file, png));
	});
	// Until the run starts, no probe can come earlier than a second ago: the run has not begun.
	let running = false;
	cdp.on('Page.screencastFrame', (frame) => {
		pending.set(reel.frames.length, Buffer.from(frame.data, 'base64'));
		reel.frame((frame.metadata.timestamp ?? Date.now() / 1000) * 1000);
		if (!running) reel.probe(Date.now() - 1000, false);
		cdp.send('Page.screencastFrameAck', { sessionId: frame.sessionId }).catch(() => {});
	});
	await mkdir(dir, { recursive: true });
	await cdp.send('Page.startScreencast', { format: 'png', maxWidth: viewport.width, maxHeight: viewport.height, everyNthFrame: 1 });
	return {
		reel,
		start: () => (running = true),
		async stop() {
			await cdp.send('Page.stopScreencast');
			await Promise.all(writes);
		},
		/** The frame shown at `at`: the last one painted at or before it, or the first. */
		async shown(at: number): Promise<{ at: number; png: Buffer }> {
			let i = 0;
			for (let k = 0; k < reel.frames.length && reel.frames[k].at <= at; k++) i = k;
			const png = pending.get(i) ?? (files.has(i) ? await readFile(files.get(i)!) : null);
			if (!png) throw new Error(`the screencast frame at ${Math.round(at)} was dropped; the reel missed a picture probe`);
			return { at: reel.frames[i].at, png };
		}
	};
}

export async function realPass(browser: Browser, plan: Plan, viewport: Viewport, reduced: boolean, crop: (png: Buffer, box: Box) => Promise<Buffer>): Promise<Pass> {
	const { context, page, opened } = await open(browser, plan, viewport, reduced, false);
	const reelDir = await mkdtemp(join(tmpdir(), 'extras-frames-reel-'));
	let video: Pass['video'] = null;
	try {
		const cast = await screencast(context, page, viewport, reelDir);
		// Each picture probe tells the reel which screencast frame it needs; see `Reel`.
		await page.exposeBinding('__framesTick', (_source, at: number, picture: boolean) => cast.reel.probe(at, picture));
		// A first frame of the page at rest, so every sample has a picture before it.
		await page.mouse.move(viewport.width - 1, viewport.height - 1);
		await page.waitForTimeout(300);
		for (const action of plan.options.actions) await act(page, action);
		const t0 = Date.now();
		cast.start();
		// Probes leave the page as JSON lines while it plays, a batch at a time. Handing the whole run
		// back in one evaluate broke past 10 to 30 s ("Execution context was destroyed"): the result grew
		// to hundreds of MB once serialized, more than the protocol carries.
		const lines: string[] = [];
		const drain = async () => {
			const batch = await page.evaluate(() => {
				const w = window as unknown as { __framesOut: string[] };
				return w.__framesOut.splice(0).join('\n');
			});
			if (batch) lines.push(batch);
		};
		const playing = page.evaluate(
			({ t0, times, light, full }) =>
				new Promise<{ offset: number | null }>((resolve) => {
					const w = window as unknown as Hooked & { __framesOut: string[]; __framesTick: (at: number, picture: boolean) => void };
					w.__framesOut = [];
					let next = 0;
					const span = times.at(-1)!;
					// Each frame is timed by its own timestamp and measured in a task after it, once every frame
					// callback (the page's clocks) and the updates they caused have run, so the probe sees the
					// state that frame painted, not the one before.
					const tick = (now: number) => {
						const t = performance.timeOrigin + now - t0;
						const picture = next < times.length && times[next] <= t;
						while (next < times.length && times[next] <= t) next++;
						setTimeout(() => {
							w.__framesOut.push(JSON.stringify({ t, picture: picture ? times[next - 1] : null, probe: w.__framesProbe(picture ? full : light) }));
							void w.__framesTick(t0 + t, picture);
							if (t < span) requestAnimationFrame(tick);
							else resolve({ offset: w.__framesStarted === undefined ? null : t0 - performance.timeOrigin - w.__framesStarted });
						}, 0);
					};
					requestAnimationFrame(tick);
				}),
			{ t0, times: plan.times, light: probeArgs(plan, false), full: probeArgs(plan, true) }
		);
		let done = false;
		const run = playing.finally(() => (done = true));
		while (!done) {
			await Promise.race([run, new Promise((r) => setTimeout(r, 500))]);
			await drain();
		}
		const { offset } = await run;
		await drain();
		await page.waitForTimeout(200);
		await cast.stop();
		if (!cast.reel.frames.length) throw new Error('the screencast sent no frames');
		const track = tracker(() => [0, 0, viewport.width, viewport.height]);
		const shots: Shot[] = [];
		const ends: number[] = [];
		const running: number[] = [];
		let firstCrop: Box | null = null;
		const cuts: (() => Promise<void>)[] = [];
		for (const line of lines.flatMap((batch) => batch.split('\n'))) {
			const { t, picture, probe: found } = JSON.parse(line) as { t: number; picture: number | null; probe: Probe };
			track.add(t, found, picture ?? t);
			if (picture === null) continue;
			const box = clip(found.crop, viewport);
			firstCrop ??= box ?? null;
			const shot: Shot = { t: picture, png: Buffer.alloc(0), stage: stageIn(found, box), text: found.text, colours: found.colours };
			shots.push(shot);
			cuts.push(async () => {
				const shown = await cast.shown(t0 + t);
				shot.png = box ? await crop(shown.png, box) : shown.png;
				shot.shown = shown.at - t0;
			});
			ends.push(...found.ends);
			running.push(found.running);
		}
		// Crops run a few at a time; each one is a round trip through the darkroom page.
		await Promise.all(Array.from({ length: 6 }, async () => {
			for (let cut = cuts.shift(); cut; cut = cuts.shift()) await cut();
		}));
		const recording = page.video();
		await context.close();
		if (recording) video = { path: await recording.path(), start: t0 - opened, crop: firstCrop };
		return { viewport, reduced, mode: 'real', track: track.track(), shots, ends, running, clockOffset: offset, video };
	} finally {
		await context.close().catch(() => {});
		await rm(reelDir, { recursive: true, force: true });
	}
}

/**
 * Seek equals play: for a few pictures of a real pass, freeze a fresh page at the clock time each was
 * painted at (the screencast frame's own time, and a few frames around it, as the moment a
 * screencast frame shows is only known to a frame or two) and keep the time offset that fits them all. A large difference means a motion the freeze hook does not hold.
 */
export interface SeekShot {
	t: number;
	/** Share of pixels that differ at the best time. */
	diff: number;
	played: Buffer;
	frozen: Buffer;
}

export async function seekCheck(browser: Browser, plan: Plan, viewport: Viewport, real: Pass, count = 5): Promise<SeekShot[]> {
	if (real.clockOffset === null || real.shots.length < 2) return [];
	const picks = Array.from({ length: Math.min(count, real.shots.length) }, (_, k) => real.shots[Math.round(((k + 1) * (real.shots.length - 1)) / (count + 1))]);
	const { context, page } = await open(browser, { ...plan, video: null }, viewport, false, true);
	try {
		for (const action of plan.options.actions) await act(page, action);
		await pause(page);
		// The diff of every pick at every nudge, then the one nudge that fits all picks best: the
		// screencast and the page clock are a few frames apart, by the same amount for every picture.
		const NUDGES = Array.from({ length: 21 }, (_, k) => (k - 10) * 16);
		const played = picks.map((shot) => decode(shot.png));
		const diffs: number[][] = [];
		const frozen: Buffer[][] = [];
		const stages: (Box | null)[][] = [];
		for (const nudge of NUDGES) {
			const row: number[] = [];
			const pngs: Buffer[] = [];
			const boxes: (Box | null)[] = [];
			for (const [k, shot] of picks.entries()) {
				await page.evaluate((t) => (window as unknown as Hooked).frames.freeze!(t), (shot.shown ?? shot.t) + real.clockOffset! + nudge);
				const found = await page.evaluate((a) => (window as unknown as Hooked).__framesProbe(a), probeArgs(plan, false));
				const cut = clip(found.crop, viewport);
				const png = await page.screenshot({ clip: cut });
				const stage = stageIn(found, cut);
				pngs.push(png);
				boxes.push(stage);
				row.push(difference(...onStages(played[k], shot.stage, decode(png), stage)));
			}
			diffs.push(row);
			frozen.push(pngs);
			stages.push(boxes);
		}
		const mean = (row: number[]) => row.reduce((a, b) => a + b, 0) / row.length;
		const best = diffs.reduce((b, row, i) => (mean(row) < mean(diffs[b]) ? i : b), 0);
		// Each picture may be a frame off the shared nudge.
		const out = picks.map((shot, k) => {
			const i = [best - 1, best, best + 1].filter((i) => i >= 0 && i < NUDGES.length).reduce((a, b) => (diffs[b][k] < diffs[a][k] ? b : a));
			// A neighbour of another height can stretch or move the stage; compared stage on stage, centred,
			// and after the best shift of a few px, that is not a difference.
			return { t: shot.t, diff: shiftedDifference(...onStages(played[k], shot.stage, decode(frozen[i][k]), stages[i][k])).diff, played: shot.png, frozen: frozen[i][k] };
		});
		return out;
	} finally {
		await context.close();
	}
}

/** Playwright's own ffmpeg (it reads and writes VP9 WebM only), in the browsers folder. */
export function ffmpeg(): string | null {
	const root = process.env.PLAYWRIGHT_BROWSERS_PATH;
	if (!root) return null;
	try {
		const dir = readdirSync(root).find((d) => d.startsWith('ffmpeg-'));
		const bin = dir && readdirSync(join(root, dir)).find((f) => f.startsWith('ffmpeg-'));
		return dir && bin ? join(root, dir, bin) : null;
	} catch {
		return null;
	}
}

/** Cuts a pass's recording to the run after the actions and to the crop, as a WebM. */
export function cutVideo(pass: Pass, out: string, span: number): string | null {
	const bin = ffmpeg();
	if (!bin || !pass.video) return null;
	const { path, start, crop } = pass.video;
	const filter = crop ? ['-vf', `crop=${crop.width - (crop.width % 2)}:${crop.height - (crop.height % 2)}:${crop.x}:${crop.y}`] : [];
	const result = spawnSync(bin, ['-y', '-loglevel', 'error', '-ss', String(start / 1000), '-i', path, '-t', String(span / 1000 + 0.2), ...filter, '-c:v', 'libvpx-vp9', '-deadline', 'realtime', '-cpu-used', '8', '-b:v', '1M', out], { encoding: 'utf8' });
	if (result.status !== 0) throw new Error(`ffmpeg could not cut the video: ${result.stderr.trim().split('\n').at(-1)}`);
	return out;
}

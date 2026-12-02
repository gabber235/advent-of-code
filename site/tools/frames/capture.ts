/**
 * Captures one pass of the frames tool in one viewport: open the page, run the actions, then take a
 * frame at every time, frozen (through `window.frames.freeze`) or on the real clock (a screencast).
 */
import { createHash } from 'node:crypto';
import type { Browser, BrowserContext, Page } from 'playwright';
import type { Action, Options, Viewport } from './args.ts';
import { probe, type Probe, type ProbeArgs } from './probe.ts';
import type { Box, Sample } from './report.ts';

export interface Frame {
	/** Ms after the last action. */
	t: number;
	png: Buffer;
	probe: Probe;
}

export interface Pass {
	viewport: Viewport;
	reduced: boolean;
	mode: 'frozen' | 'real';
	frames: Frame[];
}

/** The page as the tool sees it: the probe it installs and the freeze hook the root layout adds. */
type Hooked = Window & {
	__framesProbe: (args: ProbeArgs) => Probe;
	frames: { freeze?: (t: number | null) => Promise<void> };
};

export const samplesOf = (pass: Pass): Sample[] => pass.frames.map((f) => ({ t: f.t, looks: f.probe.looks }));
export const digest = (png: Buffer) => createHash('sha1').update(png).digest('hex');

function pageUrl(options: Options): string {
	const url = new URL(options.path, options.base);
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

async function open(browser: Browser, options: Options, viewport: Viewport, reduced: boolean, holdTimers: boolean) {
	const context = await browser.newContext({ viewport, deviceScaleFactor: 1, reducedMotion: reduced ? 'reduce' : 'no-preference' });
	const page = await context.newPage();
	await page.addInitScript({ content: `window.__framesProbe = ${probe.toString()};` });
	// Frozen passes hold the page's timers too, so nothing driven by setTimeout moves between frames.
	if (holdTimers) await page.clock.install();
	const response = await page.goto(pageUrl(options), { waitUntil: 'networkidle' });
	if (!response?.ok()) throw new Error(`${pageUrl(options)} answered ${response?.status() ?? 'nothing'}`);
	await page.evaluate(() => document.fonts.ready.then(() => undefined));
	await page.waitForTimeout(options.settle);
	if (options.crop) {
		const target = page.locator(options.crop).first();
		if ((await target.count()) === 0) throw new Error(`--crop ${options.crop} matches nothing on ${options.path}`);
		await target.scrollIntoViewIfNeeded();
	}
	return { context, page };
}

const args = (options: Options): ProbeArgs => ({ watch: options.watch, within: options.within, crop: options.crop, text: options.text });

/** The visible part of the crop box, or the whole viewport without `--crop`. */
const clip = (box: Box | null, viewport: Viewport) => {
	if (!box) return undefined;
	const x = Math.max(0, Math.floor(box.x));
	const y = Math.max(0, Math.floor(box.y));
	const width = Math.min(viewport.width - x, Math.ceil(box.x + box.width) - x);
	const height = Math.min(viewport.height - y, Math.ceil(box.y + box.height) - y);
	if (width <= 0 || height <= 0) throw new Error(`the --crop element is outside the ${viewport.width}x${viewport.height} viewport`);
	return { x, y, width, height };
};

export async function frozenPass(browser: Browser, options: Options, viewport: Viewport): Promise<Pass> {
	const { context, page } = await open(browser, options, viewport, false, true);
	try {
		if (!(await page.evaluate(() => typeof (window as unknown as Hooked).frames.freeze === 'function')))
			throw new Error('the page has no window.frames.freeze; is the preview built from this branch?');
		for (const action of options.actions) await act(page, action);
		// Pause a little ahead: the clock keeps running while the page time is read, and cannot go back.
		await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 100);
		const frames: Frame[] = [];
		for (const t of options.times) {
			await page.evaluate((t) => (window as unknown as Hooked).frames.freeze!(t), t);
			const found = await page.evaluate((a) => (window as unknown as Hooked).__framesProbe(a), args(options));
			const png = await page.screenshot({ clip: clip(found.crop, viewport) });
			frames.push({ t, png, probe: found });
		}
		return { viewport, reduced: false, mode: 'frozen', frames };
	} finally {
		await context.close();
	}
}

interface Shot {
	at: number;
	png: Buffer;
}

async function screencast(context: BrowserContext, page: Page, viewport: Viewport) {
	const cdp = await context.newCDPSession(page);
	const shots: Shot[] = [];
	cdp.on('Page.screencastFrame', (frame) => {
		shots.push({ at: (frame.metadata.timestamp ?? Date.now() / 1000) * 1000, png: Buffer.from(frame.data, 'base64') });
		cdp.send('Page.screencastFrameAck', { sessionId: frame.sessionId }).catch(() => {});
	});
	await cdp.send('Page.startScreencast', { format: 'png', maxWidth: viewport.width, maxHeight: viewport.height, everyNthFrame: 1 });
	return {
		shots,
		stop: () => cdp.send('Page.stopScreencast')
	};
}

export async function realPass(browser: Browser, options: Options, viewport: Viewport, reduced: boolean, crop: (png: Buffer, box: Box) => Promise<Buffer>): Promise<Pass> {
	const { context, page } = await open(browser, options, viewport, reduced, false);
	try {
		const cast = await screencast(context, page, viewport);
		// A first frame of the page at rest, so every sample has a picture before it.
		await page.mouse.move(viewport.width - 1, viewport.height - 1);
		await page.waitForTimeout(300);
		for (const action of options.actions) await act(page, action);
		const t0 = Date.now();
		const probes = await page.evaluate(
			({ t0, times, a }) =>
				new Promise<{ t: number; probe: Probe }[]>((resolve) => {
					const out: { t: number; probe: Probe }[] = [];
					let next = 0;
					const tick = () => {
						const t = performance.timeOrigin + performance.now() - t0;
						while (next < times.length && times[next] <= t) {
							out.push({ t: times[next], probe: (window as unknown as Hooked).__framesProbe(a) });
							next++;
						}
						if (next < times.length) requestAnimationFrame(tick);
						else resolve(out);
					};
					tick();
				}),
			{ t0, times: options.times, a: args(options) }
		);
		await page.waitForTimeout(200);
		await cast.stop();
		const shots = cast.shots.sort((a, b) => a.at - b.at);
		if (!shots.length) throw new Error('the screencast sent no frames');
		const frames: Frame[] = [];
		for (const { t, probe: found } of probes) {
			const shown = shots.filter((s) => s.at <= t0 + t).at(-1) ?? shots[0];
			const box = clip(found.crop, viewport);
			frames.push({ t, png: box ? await crop(shown.png, box) : shown.png, probe: found });
		}
		return { viewport, reduced, mode: 'real', frames };
	} finally {
		await context.close();
	}
}

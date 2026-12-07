/**
 * `site-cards`: records the animated link preview cards into the built site, after `site-build` and
 * before the deploy. For every built day whose extras have a panel scene it films `/card/<year>/<day>`
 * (`LinkCard.svelte`) from `site/build`, served locally, in two layers of the same page:
 *
 * 1. The motion layer (the scene and the emblem, on nothing): the idle loop then the hover loop, at
 *    frozen times 15 frames a second (the freeze hook, docs/extras/tools.md), counting the colours
 *    the scene draws as it goes. That is slow, so it is kept in `.cache/cards/<key>/` with the colours
 *    the frame takes; the key hashes everything the pictures depend on (`plan.ts`, `inputs`).
 * 2. The static layer (everything else, with the frame in those colours), on every run, as the stats
 *    change with every benchmark run.
 * 3. ffmpeg lays the motion over the static layer, turns the loop to start on the idle loop's `STILL`,
 *    and writes `og/<year>/<day>.gif` (one palette for the whole loop, no dithering) and its first
 *    frame as `og/<year>/<day>.png`, over the Satori still. Days without a scene keep that still.
 *
 * `site-cards [<year>/<day> ...] [--prune]`: only those days; `--prune` deletes cached recordings
 * this run did not use (CI, where the cache is restored whole).
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rename, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, type Browser, type Page } from 'playwright';
import { SITE, serveFolder } from '../extras/serve.ts';
import { addCounts, cacheKey, frameColours, loopTimes, rotate, startFrame, TONE_TOKENS, type Counts } from './plan.ts';

const BUILD = join(SITE, 'build');
const CACHE = join(SITE, '..', '.cache', 'cards');
const VIEWPORT = { width: 1200, height: 630 };

/** What a cached recording holds besides its frames (`0000.png` on, idle loop then hover loop). */
interface Recording {
	frames: number;
	/** The frame the card's loop starts on. */
	start: number;
	top: string;
	bottom: string;
}

/** The page as the recorder sees it: the freeze hook the root layout installs under `?frames`. */
type Hooked = Window & { frames: { freeze: (t: number | null) => Promise<void> } };

/** The days to record: built cards whose day has a scene, `<year>/<day>`. */
function days(only: string[]): { year: number; day: number }[] {
	const cards = join(BUILD, 'card');
	if (!existsSync(cards)) throw new Error(`${cards} is missing; run site-build first`);
	const found: { year: number; day: number }[] = [];
	for (const year of readdirSync(cards))
		for (const file of readdirSync(join(cards, year))) {
			const day = Number(file.match(/^(\d+)\.html$/)?.[1]);
			if (!day || !existsSync(join(SITE, 'src/extras', year, String(day), 'scene.ts'))) continue;
			if (only.length && !only.includes(`${year}/${day}`)) continue;
			found.push({ year: Number(year), day });
		}
	return found.sort((a, b) => a.year - b.year || a.day - b.day);
}

async function open(browser: Browser, url: string): Promise<{ page: Page; close: () => Promise<void> }> {
	const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1 });
	const page = await context.newPage();
	// The page's timers stand still, so only the frozen time moves anything (as `extras frames frozen`).
	await page.clock.install();
	const response = await page.goto(url, { waitUntil: 'networkidle' });
	if (!response?.ok()) throw new Error(`${url} answered ${response?.status() ?? 'nothing'}`);
	await page.locator('[data-card-ready]').waitFor({ state: 'attached' });
	await page.evaluate(() => document.fonts.ready.then(() => undefined));
	return { page, close: () => context.close() };
}

/** The glyphs of each tone in the scene's top and bottom halves, as drawn now. */
function countGlyphs(tokens: Record<string, string>): Counts {
	const counts: Counts = { top: {}, bottom: {} };
	const grid = document.querySelector('.play pre');
	if (!grid) return counts;
	const rows = (grid.textContent ?? '').split('\n').length - 1;
	let y = 0;
	for (const node of grid.childNodes) {
		const text = node.textContent ?? '';
		if (node.nodeType === Node.TEXT_NODE) {
			y += text.split('\n').length - 1;
			continue;
		}
		// Svelte's comment anchors sit between the runs.
		if (!(node instanceof Element)) continue;
		const tone = [...node.classList].find((c) => c.startsWith('t-'))?.slice(2);
		const token = tone ? tokens[tone] : '--text';
		if (!token) continue;
		const n = text.replace(/\s/g, '').length;
		const half = y < rows / 2 ? counts.top : counts.bottom;
		half[token] = (half[token] ?? 0) + n;
	}
	return counts;
}

/** Films the motion layer of a day into a new cache folder. */
async function record(browser: Browser, base: string, year: number, day: number, out: string): Promise<Recording> {
	const work = `${out}.tmp-${process.pid}`;
	await rm(work, { recursive: true, force: true });
	await mkdir(work, { recursive: true });
	const total: Counts = { top: {}, bottom: {} };
	let frame = 0;
	let timing: { period: number; hover: number; still: number } | null = null;
	for (const hovered of [false, true]) {
		const query = new URLSearchParams({ frames: '', layer: 'motion' });
		if (hovered) {
			query.set('hover', '');
			// The emblem keeps counting from where the idle loop left it.
			query.set('shift', String(timing!.period));
		}
		const { page, close } = await open(browser, `${base}/card/${year}/${day}?${query}`);
		try {
			timing ??= await page.locator('[data-card-ready]').evaluate((el) => ({
				period: Number(el.getAttribute('data-period')),
				hover: Number(el.getAttribute('data-hover')),
				still: Number(el.getAttribute('data-still'))
			}));
			await page.locator('.play pre').waitFor();
			for (const t of loopTimes(hovered ? timing.hover : timing.period)) {
				await page.evaluate((t) => (window as unknown as Hooked).frames.freeze(t), t);
				await writeFile(join(work, `${String(frame++).padStart(4, '0')}.png`), await page.screenshot({ omitBackground: true }));
				addCounts(total, await page.evaluate(countGlyphs, TONE_TOKENS));
			}
		} finally {
			await close();
		}
	}
	const recording: Recording = { frames: frame, start: startFrame(timing!.still, loopTimes(timing!.period).length), ...frameColours(total) };
	await writeFile(join(work, 'recording.json'), JSON.stringify({ ...recording, counts: total }, null, '\t') + '\n');
	await rm(out, { recursive: true, force: true });
	await rename(work, out);
	return recording;
}

function ffmpeg(args: string[]) {
	const result = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', ...args], { encoding: 'utf8' });
	if (result.error) throw new Error(`ffmpeg could not run (${result.error.message}); run site-cards in the devenv shell`);
	if (result.status !== 0) throw new Error(`ffmpeg failed: ${result.stderr.trim().split('\n').at(-1)}`);
}

/** Lays the frames over the static layer: the GIF of the whole loop and the PNG of its first frame. */
async function composite(cached: string, recording: Recording, still: string, gif: string, png: string) {
	const work = await mkdtemp(join(tmpdir(), 'site-cards-'));
	try {
		const order = rotate(
			Array.from({ length: recording.frames }, (_, i) => i),
			recording.start
		);
		await Promise.all(order.map((from, i) => symlink(join(cached, `${String(from).padStart(4, '0')}.png`), join(work, `${String(i).padStart(4, '0')}.png`))));
		const frames = join(work, '%04d.png');
		ffmpeg([
			'-loop', '1', '-framerate', '15', '-i', still,
			'-framerate', '15', '-i', frames,
			'-filter_complex', '[0][1]overlay=shortest=1,split[a][b];[a]palettegen=max_colors=256:stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle',
			'-loop', '0', gif
		]);
		ffmpeg(['-i', still, '-i', join(work, '0000.png'), '-filter_complex', '[0][1]overlay', '-frames:v', '1', '-update', '1', png]);
	} finally {
		await rm(work, { recursive: true, force: true });
	}
}

async function main(argv: string[]) {
	const prune = argv.includes('--prune');
	const only = argv.filter((a) => !a.startsWith('--'));
	const todo = days(only);
	const started = Date.now();
	const used = new Set<string>();
	const server = await serveFolder(BUILD);
	const browser = await chromium.launch();
	try {
		await mkdir(CACHE, { recursive: true });
		for (const { year, day } of todo) {
			const began = Date.now();
			const key = cacheKey(SITE, year, day);
			used.add(key);
			const cached = join(CACHE, key);
			const hit = existsSync(join(cached, 'recording.json'));
			const recording: Recording = hit ? JSON.parse(await readFile(join(cached, 'recording.json'), 'utf8')) : await record(browser, server.url, year, day, cached);

			const query = new URLSearchParams({ frames: '', layer: 'static', top: recording.top, bottom: recording.bottom });
			const { page, close } = await open(browser, `${server.url}/card/${year}/${day}?${query}`);
			const still = join(cached, `static-${process.pid}.png`);
			try {
				await page.locator('.edge').waitFor();
				await writeFile(still, await page.screenshot());
			} finally {
				await close();
			}
			const og = join(BUILD, 'og', String(year));
			await mkdir(og, { recursive: true });
			const gif = join(og, `${day}.gif`);
			try {
				await composite(cached, recording, still, gif, join(og, `${day}.png`));
			} finally {
				await rm(still, { force: true });
			}
			const size = (await readFile(gif)).length;
			console.log(`${year}/${day}: ${hit ? 'cached' : `recorded ${recording.frames} frames`}, frame ${recording.top} to ${recording.bottom}, ${(size / 1024 / 1024).toFixed(2)} MB, ${((Date.now() - began) / 1000).toFixed(1)} s`);
		}
		if (prune)
			for (const name of readdirSync(CACHE))
				if (!used.has(name)) {
					await rm(join(CACHE, name), { recursive: true, force: true });
					console.log(`pruned ${name}`);
				}
		console.log(`${todo.length} cards in ${((Date.now() - started) / 1000).toFixed(1)} s`);
	} finally {
		await browser.close();
		await server.close();
	}
}

main(process.argv.slice(2)).catch((error) => {
	console.error(error instanceof Error ? error.message : error);
	process.exit(1);
});

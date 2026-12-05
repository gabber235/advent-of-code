/**
 * `extras-frames`: frame strips, motion reports and lint of pages on this worktree's preview, for the
 * makers and critics in docs/extras; `kit` sweeps every kit demo, `pace` prints a replay's run lengths,
 * `image` diffs and crops pictures, and `serve`, `stop`, `status` manage the preview. Each subcommand
 * lives in its own module with a `main` of its own. Usage and flags: docs/extras/tools.md, or run it
 * without arguments.
 */
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { parseArgs, parseKit, spaced, USAGE, type Options } from './args.ts';
import { runOut, summaryLines, targets, type RunResult } from './batch.ts';
import { frozenPass, realPass, seekCheck, type Pass, type Plan } from './capture.ts';
import { darkroom } from './darkroom.ts';
import { imageMain } from './image.ts';
import { judge, label, passLines, writePass, type Judged } from './judge.ts';
import { sweep } from './kit.ts';
import { dayOf, inputsOf, paceMain, runLength } from './pace.ts';
import { ensureServer, serveMain } from './serve.ts';

/** A selector the reader gave must find something, or every frame would quietly show the wrong thing. */
function checkSelectors(pass: Pass, options: Options) {
	const first = pass.track.details[0];
	if (!first) return;
	if (options.within && !pass.track.region) throw new Error(`--within ${options.within} matches nothing on ${options.path} at ${label(pass)}`);
	if (options.text && pass.shots[0]?.text === null) throw new Error(`--text ${options.text} matches nothing on ${options.path} at ${label(pass)}`);
	if (options.stage && !pass.shots[0]?.stage) throw new Error(`--stage ${options.stage} matches nothing on ${options.path} at ${label(pass)}`);
}

/** One page at every viewport into `options.out`; returns what was judged. */
async function single(options: Options): Promise<Judged[]> {
	const browser = await chromium.launch();
	const videos = join(tmpdir(), `extras-frames-video-${process.pid}`);
	try {
		const room = await darkroom(await browser.newPage(), await browser.newPage());
		const plan: Plan = { options, crop: options.crop, scope: null, stage: options.stage, times: options.times, every: options.probeEvery, video: options.mode === 'real' && options.video ? videos : null };
		const limits = { jump: options.jump, speed: options.speed };
		const scope = options.crop ?? 'the page';
		await rm(options.out, { recursive: true, force: true });
		await mkdir(options.out, { recursive: true });
		const lines = [`extras-frames ${options.mode} ${options.path}${options.actions.length ? ` after ${options.actions.map((a) => a.kind).join(', ')}` : ''}, ${Math.max(...options.times)} ms`];
		const reports: Judged[] = [];
		for (const viewport of options.viewports) {
			const passes: Pass[] = [];
			const main = options.mode === 'frozen' ? await frozenPass(browser, plan, viewport) : await realPass(browser, plan, viewport, false, room.crop);
			checkSelectors(main, options);
			passes.push(main);
			if (options.reduced) passes.push(await realPass(browser, { ...plan, video: null }, viewport, true, room.crop));
			const seek = options.mode === 'real' && options.seek ? await seekCheck(browser, plan, viewport, main) : null;
			for (const pass of passes) {
				const judged = judge(pass, limits, scope, pass === main ? seek : null, false);
				const title = `${options.path} · ${label(pass)} · ${pass.mode}${options.crop ? ` · ${options.crop}` : ''}`;
				const files = await writePass(options.out, pass, judged, room, title, { watched: !!options.watch, text: !!options.text, span: Math.max(...options.times), seek: pass === main ? seek : null });
				lines.push('', ...passLines(judged), `  look at: ${files.join(', ')}`);
				reports.push(judged);
			}
		}
		const text = lines.join('\n') + '\n';
		await writeFile(join(options.out, 'report.json'), JSON.stringify({ options, passes: reports.map(({ stats, ...rest }) => ({ ...rest, pictures: stats })) }, null, '\t'));
		await writeFile(join(options.out, 'report.txt'), text);
		process.stdout.write(text + `\n${options.out}\n`);
		return reports;
	} finally {
		await browser.close();
		await rm(videos, { recursive: true, force: true });
	}
}

/** Every page of the call, one after another (one browser capture at a time), then `summary.txt`. */
async function batch(options: Options) {
	const base = options.base ?? (await ensureServer()).url;
	let inputs = options.inputs;
	if (inputs?.includes('all')) {
		const days = [...new Set(options.paths.map(dayOf))];
		if (days.length !== 1 || !days[0]) throw new Error('--inputs all needs paths of one day, such as /2026/3');
		inputs = await inputsOf(days[0]);
	}
	const pages = targets(options.paths, inputs);
	if (pages.length > 1) {
		await rm(options.out, { recursive: true, force: true });
		await mkdir(options.out, { recursive: true });
	}
	const results: RunResult[] = [];
	for (const page of pages) {
		const started = Date.now();
		const out = runOut(options, page, pages.length);
		try {
			const times = options.forRun ? spaced(options.every, (await runLength(page)) + 1000) : options.times;
			const judged = await single({ ...options, base, path: page, times, out });
			results.push({ target: page, out, ms: Date.now() - started, judged, error: null });
		} catch (error) {
			if (pages.length === 1) throw error;
			const message = error instanceof Error ? error.message : String(error);
			process.stderr.write(`${page}: ${message}\n`);
			results.push({ target: page, out, ms: Date.now() - started, judged: [], error: message });
		}
	}
	const text = summaryLines(options.mode, results).join('\n') + '\n';
	const file = join(options.out, 'summary.txt');
	await mkdir(options.out, { recursive: true });
	await writeFile(file, text);
	if (pages.length > 1) process.stdout.write(`\n${text}\n${file}\n`);
	if (results.some((r) => r.error)) process.exitCode = 1;
}

async function main() {
	const argv = process.argv.slice(2);
	if (argv.length === 0 || argv[0] === '--help' || argv[0] === 'help') {
		console.log(USAGE);
		return;
	}
	switch (argv[0]) {
		case 'kit': {
			const options = parseKit(argv.slice(1));
			await sweep({ ...options, base: options.base ?? (await ensureServer()).url });
			return;
		}
		case 'pace':
			return paceMain(argv.slice(1));
		case 'image':
			return imageMain(argv.slice(1));
		case 'serve':
		case 'stop':
		case 'status':
			return serveMain(argv);
		default:
			return batch(parseArgs(argv));
	}
}

main().catch((error) => {
	console.error(error instanceof Error ? (error.stack ?? error.message) : error);
	process.exit(1);
});

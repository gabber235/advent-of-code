/**
 * `extras`: the one command of the extras tooling, for the makers and critics in docs/extras. `frames`
 * captures frame strips, motion reports and lint of pages on this worktree's preview (`frames kit`
 * sweeps every kit demo), `scene` reads a panel scene as text, `pace` prints a replay's run lengths,
 * `image` diffs and crops pictures, and `serve`, `stop`, `status` manage the preview. Each subcommand
 * lives in its own module with a `main` of its own; `extras help` lists them, docs/extras/tools.md
 * has every flag.
 */
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { parseArgs, parseKit, spaced, USAGE, type Options } from './args.ts';
import { runOut, summaryLines, targets, type RunResult } from './batch.ts';
import { frozenPass, realPass, seekCheck, type Pass, type Plan } from './capture.ts';
import { darkroom } from './darkroom.ts';
import { IMAGE_USAGE, imageMain } from './image.ts';
import { judge, label, passLines, writePass, type Judged } from './judge.ts';
import { sweep } from './kit.ts';
import { dayOf, inputsOf, PACE_USAGE, paceMain, runLength, versionsOf } from './pace.ts';
import { SCENE_USAGE, sceneMain } from './scene.ts';
import { ensureServer, SERVE_USAGE, serveMain } from './serve.ts';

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
		const lines = [`extras frames ${options.mode} ${options.path}${options.actions.length ? ` after ${options.actions.map((a) => a.kind).join(', ')}` : ''}, ${Math.max(...options.times)} ms`];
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
	const oneDay = (flag: string) => {
		const days = [...new Set(options.paths.map(dayOf))];
		if (days.length !== 1 || !days[0]) throw new Error(`${flag} all needs paths of one day, such as /2026/3`);
		return days[0];
	};
	const inputs = options.inputs?.includes('all') ? await inputsOf(oneDay('--inputs')) : options.inputs;
	const versions = options.versions?.includes('all') ? await versionsOf(oneDay('--versions')) : (options.versions?.map(Number) ?? null);
	const pages = targets(options.paths, inputs, versions);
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

/** `extras help`: every command in one line each. */
export const HELP = `extras <command> ...    the extras tooling (docs/extras/tools.md); extras help <command> for its flags

  frames frozen <path> ..   frame strips and a motion report of a page on the frozen clock (?frames)
  frames real <path> ..     the same at real speed, through the replay's whole run with --for run
  frames kit                every demo on /kit, with lint, at every viewport
  scene <year>/<day>        a panel scene's frames as text with the colour grid, and its loop checks; no browser
  pace <year>/<day>         a replay's run length per input, part and version, and its pace problems
  image diff|crop|colours   what changed between two pictures, a crop, the colours with their tokens
  serve [--rebuild]         start or reuse this worktree's preview of the built site; print its URL
  stop [--all]              stop it (--all: every worktree's), and close browsers a dead capture left
  status                    whether the preview runs and whether its build is current
  help [<command>]          this list, or one command's flags`;

const usageOf: Record<string, string> = { frames: USAGE, scene: SCENE_USAGE, pace: PACE_USAGE, image: IMAGE_USAGE, serve: SERVE_USAGE, stop: SERVE_USAGE, status: SERVE_USAGE };

async function frames(argv: string[]) {
	if (argv[0] === 'kit') {
		const options = parseKit(argv.slice(1));
		await sweep({ ...options, base: options.base ?? (await ensureServer()).url });
		return;
	}
	if (!argv.length || argv[0] === '--help') {
		console.log(USAGE);
		return;
	}
	return batch(parseArgs(argv));
}

async function main() {
	const [command, ...rest] = process.argv.slice(2);
	switch (command) {
		case undefined:
		case 'help':
		case '--help':
			console.log(rest[0] && usageOf[rest[0]] ? usageOf[rest[0]] : HELP);
			return;
		case 'frames':
			return frames(rest);
		// The words of the older `extras-frames`, still accepted so its alias and older commands work.
		case 'frozen':
		case 'real':
		case 'kit':
			return frames([command, ...rest]);
		case 'scene':
			return sceneMain(rest);
		case 'pace':
			return paceMain(rest);
		case 'image':
			return imageMain(rest);
		case 'serve':
		case 'stop':
		case 'status':
			return serveMain([command, ...rest]);
		default:
			throw new Error(`unknown command "${command}"\n\n${HELP}`);
	}
}

main().catch((error) => {
	console.error(error instanceof Error ? (error.stack ?? error.message) : error);
	process.exit(1);
});

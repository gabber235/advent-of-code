/**
 * `extras-frames`: frame strips, motion reports and lint of a page on the running preview, for the
 * makers and critics in docs/extras; `extras-frames kit` sweeps every kit demo. Usage and flags:
 * docs/extras/tools.md, or run it without arguments.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { parseArgs, parseKit, USAGE, type Options } from './args.ts';
import { frozenPass, realPass, seekCheck, type Pass, type Plan } from './capture.ts';
import { darkroom } from './darkroom.ts';
import { judge, label, passLines, writePass } from './judge.ts';
import { sweep } from './kit.ts';

const SITE = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

/** Starts `vite preview` on the base URL's port and waits until it answers. */
export async function serve(base: string): Promise<ChildProcess> {
	const port = new URL(base).port || '80';
	const server = spawn(process.execPath, [join(SITE, 'node_modules/vite/bin/vite.js'), 'preview', '--port', port, '--strictPort'], { cwd: SITE, stdio: ['ignore', 'ignore', 'pipe'] });
	let said = '';
	server.stderr!.on('data', (chunk) => (said += chunk));
	for (let i = 0; i < 100; i++) {
		if (server.exitCode !== null) throw new Error(`vite preview exited: ${said.split('\n').slice(0, 2).join(' ').trim()}`);
		if (await fetch(base).then((r) => r.ok, () => false)) return server;
		await new Promise((r) => setTimeout(r, 200));
	}
	server.kill();
	throw new Error(`vite preview did not answer on ${base}`);
}

/** A selector the reader gave must find something, or every frame would quietly show the wrong thing. */
function checkSelectors(pass: Pass, options: Options) {
	const first = pass.track.details[0];
	if (!first) return;
	if (options.within && !pass.track.region) throw new Error(`--within ${options.within} matches nothing on ${options.path} at ${label(pass)}`);
	if (options.text && pass.shots[0]?.text === null) throw new Error(`--text ${options.text} matches nothing on ${options.path} at ${label(pass)}`);
	if (options.stage && !pass.shots[0]?.stage) throw new Error(`--stage ${options.stage} matches nothing on ${options.path} at ${label(pass)}`);
}

async function single(options: Options) {
	const server = options.serve ? await serve(options.base) : null;
	const browser = await chromium.launch();
	const videos = join(tmpdir(), `extras-frames-video-${process.pid}`);
	try {
		const room = await darkroom(await browser.newPage());
		const plan: Plan = { options, crop: options.crop, scope: null, stage: options.stage, times: options.times, every: options.probeEvery, video: options.mode === 'real' && options.video ? videos : null };
		const limits = { jump: options.jump, speed: options.speed };
		const scope = options.crop ?? 'the page';
		await rm(options.out, { recursive: true, force: true });
		await mkdir(options.out, { recursive: true });
		const lines = [`extras-frames ${options.mode} ${options.path}${options.actions.length ? ` after ${options.actions.map((a) => a.kind).join(', ')}` : ''}`];
		const reports = [];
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
	} finally {
		await browser.close();
		server?.kill();
		await rm(videos, { recursive: true, force: true });
	}
}

async function main() {
	const argv = process.argv.slice(2);
	if (argv.length === 0 || argv.includes('--help')) {
		console.log(USAGE);
		return;
	}
	if (argv[0] === 'kit') {
		const options = parseKit(argv.slice(1));
		const server = options.serve ? await serve(options.base) : null;
		try {
			await sweep(options);
		} finally {
			server?.kill();
		}
		return;
	}
	await single(parseArgs(argv));
}

main().catch((error) => {
	console.error(error instanceof Error ? (error.stack ?? error.message) : error);
	process.exit(1);
});

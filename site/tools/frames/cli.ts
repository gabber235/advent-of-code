/**
 * `extras-frames`: frame strips and motion reports of a page on the running preview, for the makers
 * and critics in docs/extras. Usage and flags: docs/extras/tools.md, or run it without arguments.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, type Page } from 'playwright';
import { parseArgs, USAGE, type Options } from './args.ts';
import { digest, frozenPass, realPass, samplesOf, type Pass } from './capture.ts';
import { analyse, findingLine, grouped, motionEnds, stillMoving, timeList, type Box, type Finding } from './report.ts';

const SITE = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

const label = (pass: Pass) => `${pass.viewport.width}x${pass.viewport.height}${pass.reduced ? '-reduced' : ''}`;
const pad = (t: number) => String(Math.round(t)).padStart(5, '0');

/** A blank page that crops screencast frames and lays frames out on contact sheets. */
async function darkroom(page: Page) {
	const dataUrl = (png: Buffer) => `data:image/png;base64,${png.toString('base64')}`;
	return {
		async crop(png: Buffer, box: Box): Promise<Buffer> {
			const out = await page.evaluate(
				async ({ src, box }) => {
					const image = new Image();
					image.src = src;
					await image.decode();
					const canvas = document.createElement('canvas');
					canvas.width = box.width;
					canvas.height = box.height;
					canvas.getContext('2d')!.drawImage(image, box.x, box.y, box.width, box.height, 0, 0, box.width, box.height);
					return canvas.toDataURL('image/png').split(',')[1];
				},
				{ src: dataUrl(png), box }
			);
			return Buffer.from(out, 'base64');
		},
		async sheet(title: string, frames: { t: number; png: Buffer }[]): Promise<Buffer> {
			const figures = frames.map((f) => `<figure><img src="${dataUrl(f.png)}"><figcaption>${Math.round(f.t)} ms</figcaption></figure>`).join('');
			await page.setViewportSize({ width: 1840, height: 400 });
			await page.setContent(`<!doctype html><style>
				body { margin: 0; padding: 12px; background: #020805; color: #9fd8b4; font: 14px ui-monospace, monospace; }
				h1 { font-size: 15px; font-weight: 400; margin: 0 0 10px; }
				main { display: flex; flex-wrap: wrap; gap: 10px; align-items: flex-start; }
				figure { margin: 0; }
				img { display: block; max-width: 440px; max-height: 480px; outline: 1px solid #1d3a2a; }
				figcaption { padding-top: 3px; }
			</style><h1>${title}</h1><main>${figures}</main>`);
			await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
			return page.screenshot({ fullPage: true });
		}
	};
}

/** Starts `vite preview` on the base URL's port and waits until it answers. */
async function serve(base: string): Promise<ChildProcess> {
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

interface PassReport {
	pass: string;
	mode: 'frozen' | 'real';
	frames: number;
	findings: Finding[];
	/** Real passes: the last sampled frame whose picture changed, in ms after the last action. */
	motionEndsAt: number | null;
	/** When the last finite animation on the page ends, in ms after it started. */
	animationsEndAt: number | null;
	/** Reduced passes: frames whose picture still changed. */
	stillMovingAt: number[] | null;
	/** Reduced passes: the most animations seen running in one frame. */
	runningAnimations: number | null;
}

/** The frames whose picture (cropped, when cropping) differs from the frame before. */
const changedAt = (pass: Pass) => stillMoving(pass.frames.map((f) => ({ t: f.t, digest: digest(f.png) })), -Infinity);

/** A selector the reader gave must find something, or every frame would quietly show the wrong thing. */
function checkSelectors(pass: Pass, options: Options) {
	const first = pass.frames[0]?.probe;
	if (!first) return;
	for (const [flag, selector, found] of [
		['--crop', options.crop, first.crop],
		['--within', options.within, first.within],
		['--text', options.text, first.text]
	] as const) {
		if (selector && found === null) throw new Error(`${flag} ${selector} matches nothing on ${options.path} at ${label(pass)}`);
	}
}

function report(pass: Pass, options: Options): PassReport {
	const bounds = (i: number): Box => pass.frames[i]?.probe.within ?? { x: 0, y: 0, ...pass.viewport };
	const findings = pass.reduced ? [] : analyse(samplesOf(pass), { bounds: bounds(0), jump: options.jump, speed: options.speed });
	const ends = pass.frames.flatMap((f) => f.probe.ends).filter(Number.isFinite);
	return {
		pass: label(pass),
		mode: pass.mode,
		frames: pass.frames.length,
		findings,
		motionEndsAt: pass.mode === 'real' ? motionEnds(changedAt(pass)) : null,
		animationsEndAt: ends.length ? Math.max(...ends) : null,
		stillMovingAt: pass.reduced ? stillMoving(pass.frames.map((f) => ({ t: f.t, digest: digest(f.png) }))) : null,
		runningAnimations: pass.reduced ? Math.max(0, ...pass.frames.filter((f) => f.t > 150).map((f) => f.probe.running)) : null
	};
}

function reportText(options: Options, reports: PassReport[]): string {
	const lines = [`extras-frames ${options.mode} ${options.path}${options.actions.length ? ` after ${options.actions.map((a) => a.kind).join(', ')}` : ''}`];
	for (const r of reports) {
		lines.push('', `${r.pass} (${r.mode}, ${r.frames} frames)`);
		if (r.motionEndsAt !== null && !r.stillMovingAt) lines.push(`  picture last changed at ${r.motionEndsAt} ms (sampled frames)`);
		if (r.animationsEndAt !== null) lines.push(`  animations end by ${Math.round(r.animationsEndAt)} ms`);
		if (r.stillMovingAt) {
			lines.push(r.stillMovingAt.length ? `  STILL MOVES under reduced motion: picture changes at ${timeList(r.stillMovingAt)}` : '  still under reduced motion');
			if (r.runningAnimations) lines.push(`  ${r.runningAnimations} animations still running under reduced motion`);
		}
		for (const finding of grouped(r.findings)) lines.push(`  ${findingLine(finding)}`);
		if (r.stillMovingAt === null && r.findings.length === 0) lines.push('  no findings');
	}
	return lines.join('\n') + '\n';
}

async function main() {
	const argv = process.argv.slice(2);
	if (argv.length === 0 || argv.includes('--help')) {
		console.log(USAGE);
		return;
	}
	const options = parseArgs(argv);
	const server = options.serve ? await serve(options.base) : null;
	const browser = await chromium.launch();
	try {
		const room = await darkroom(await browser.newPage());
		const passes: Pass[] = [];
		for (const viewport of options.viewports) {
			passes.push(options.mode === 'frozen' ? await frozenPass(browser, options, viewport) : await realPass(browser, options, viewport, false, room.crop));
			checkSelectors(passes.at(-1)!, options);
			if (options.reduced) passes.push(await realPass(browser, options, viewport, true, room.crop));
		}

		await rm(options.out, { recursive: true, force: true });
		for (const pass of passes) {
			const name = label(pass);
			await mkdir(join(options.out, 'frames', name), { recursive: true });
			for (const frame of pass.frames) await writeFile(join(options.out, 'frames', name, `${pad(frame.t)}.png`), frame.png);
			const title = `${options.path} · ${name} · ${pass.mode}${options.crop ? ` · ${options.crop}` : ''}`;
			await writeFile(join(options.out, `sheet-${name}.png`), await room.sheet(title, pass.frames));
			if (options.text) {
				await mkdir(join(options.out, 'text'), { recursive: true });
				const dump = pass.frames.map((f) => `--- ${Math.round(f.t)} ms ---\n${f.probe.text ?? '(no element)'}\n`).join('\n');
				await writeFile(join(options.out, 'text', `${name}.txt`), dump);
			}
		}
		const reports = passes.map((p) => report(p, options));
		const text = reportText(options, reports);
		await writeFile(join(options.out, 'report.json'), JSON.stringify({ options, passes: reports }, null, '\t'));
		await writeFile(join(options.out, 'report.txt'), text);
		process.stdout.write(text + `\n${options.out}\n`);
	} finally {
		await browser.close();
		server?.kill();
	}
}

main().catch((error) => {
	console.error(error instanceof Error ? error.message : error);
	process.exit(1);
});

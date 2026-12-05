/**
 * `extras frames kit`: every demo on /kit (each panel has the class `demo-<Name>`) at every viewport,
 * on the real clock with lint and the seek check, into one folder per demo and one ranked table.
 */
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, type Browser } from 'playwright';
import { parseArgs, spaced, type KitOptions, type Viewport } from './args.ts';
import { realPass, seekCheck, type Plan } from './capture.ts';
import { darkroom } from './darkroom.ts';
import { judge, label, passLines, writePass, type Judged } from './judge.ts';
import { grouped, SEVERITIES, type Finding } from './report.ts';

export interface Row {
	demo: string;
	rule: Finding['rule'];
	severity: Finding['severity'];
	count: number;
	viewports: string[];
	/** The first finding's line, to say what it is. */
	example: string;
}

/** One row per demo, rule and severity over every viewport, most severe and most frequent first. */
export function rankRows(results: readonly { demo: string; pass: string; findings: Finding[] }[]): Row[] {
	const rows = new Map<string, Row>();
	for (const { demo, pass, findings } of results)
		for (const f of grouped(findings)) {
			const key = `${demo} ${f.rule} ${f.severity}`;
			const row = rows.get(key) ?? { demo, rule: f.rule, severity: f.severity, count: 0, viewports: [], example: `${f.element}: ${f.detail}` };
			row.count += f.count ?? 1;
			if (!row.viewports.includes(pass)) row.viewports.push(pass);
			rows.set(key, row);
		}
	return [...rows.values()].sort((a, b) => SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity) || b.count - a.count || a.demo.localeCompare(b.demo) || a.rule.localeCompare(b.rule));
}

export function rowsTable(rows: readonly Row[]): string {
	const head = ['demo', 'rule', 'severity', 'count', 'viewports', 'example'];
	const cells = rows.map((r) => [r.demo, r.rule, r.severity, String(r.count), r.viewports.join(' '), r.example.length > 90 ? `${r.example.slice(0, 89)}…` : r.example]);
	const widths = head.map((h, i) => Math.max(h.length, ...cells.map((c) => c[i].length)));
	const line = (c: string[]) => c.map((v, i) => (i === c.length - 1 ? v : v.padEnd(widths[i]))).join('  ');
	return [line(head), ...cells.map(line)].join('\n');
}

async function demos(browser: Browser, base: string): Promise<string[]> {
	const page = await browser.newPage();
	try {
		await page.goto(new URL('/kit', base).toString(), { waitUntil: 'networkidle' });
		return await page.evaluate(() => [...document.querySelectorAll('.demo')].flatMap((el) => [...el.classList].filter((c) => c.startsWith('demo-')).map((c) => c.slice(5))));
	} finally {
		await page.close();
	}
}

export async function sweep(kit: KitOptions & { base: string }) {
	const browser = await chromium.launch();
	const videos = join(tmpdir(), `extras-frames-kit-video-${process.pid}`);
	try {
		const room = await darkroom(await browser.newPage(), await browser.newPage());
		const all = await demos(browser, kit.base);
		if (!all.length) throw new Error(`no .demo panels on ${kit.base}/kit; is the preview running?`);
		const names = kit.only ? all.filter((n) => kit.only!.includes(n)) : all;
		const missing = kit.only?.filter((n) => !all.includes(n)) ?? [];
		if (missing.length) throw new Error(`no kit demo named ${missing.join(', ')}; there are ${all.join(', ')}`);
		await rm(kit.out, { recursive: true, force: true });
		await mkdir(kit.out, { recursive: true });

		const jobs = names.flatMap((demo) => kit.viewports.map((viewport) => ({ demo, viewport })));
		const results: { demo: string; pass: string; judged: Judged }[] = [];
		const run = async ({ demo, viewport }: { demo: string; viewport: Viewport }) => {
			const options = parseArgs(['real', '/kit', '--base', kit.base, '--settle', String(kit.settle), '--name', demo, '--out', join(kit.out, demo)]);
			const crop = `.demo-${demo}`;
			const plan: Plan = { options, crop, scope: crop, stage: `${crop} .stage`, times: spaced(kit.every, kit.span), every: 16, video: kit.video ? videos : null };
			const pass = await realPass(browser, plan, viewport, false, room.crop);
			const seek = kit.seek ? await seekCheck(browser, plan, viewport, pass) : null;
			const judged = judge(pass, { jump: 3, speed: 3 }, 'picture', seek);
			const out = join(kit.out, demo);
			await mkdir(out, { recursive: true });
			const files = await writePass(out, pass, judged, room, `${demo} · ${label(pass)}`, { watched: false, text: false, span: kit.span, seek });
			results.push({ demo, pass: label(pass), judged });
			process.stdout.write(`${demo} ${label(pass)}: ${judged.findings.length} findings (${files.length} pictures)\n`);
		};
		const queue = [...jobs];
		const failures: string[] = [];
		await Promise.all(
			Array.from({ length: kit.parallel }, async () => {
				for (let job = queue.shift(); job; job = queue.shift()) {
					await run(job).catch((error) => failures.push(`${job!.demo} ${job!.viewport.width}x${job!.viewport.height}: ${error instanceof Error ? error.message : error}`));
				}
			})
		);

		for (const demo of names) {
			const mine = results.filter((r) => r.demo === demo).sort((a, b) => a.pass.localeCompare(b.pass));
			const text = [`extras frames kit · ${demo}`, ...mine.flatMap((r) => ['', ...passLines(r.judged)])].join('\n') + '\n';
			await writeFile(join(kit.out, demo, 'report.txt'), text);
			await writeFile(join(kit.out, demo, 'report.json'), JSON.stringify(mine.map((r) => r.judged), null, '\t'));
		}
		const rows = rankRows(results.map((r) => ({ demo: r.demo, pass: r.pass, findings: r.judged.findings })));
		const quiet = names.filter((n) => !rows.some((r) => r.demo === n));
		const table = rowsTable(rows);
		const text = [
			`extras frames kit: ${names.length} demos at ${kit.viewports.map((v) => `${v.width}x${v.height}`).join(', ')}, ${kit.span} ms each on the real clock`,
			'',
			table,
			'',
			quiet.length ? `no findings: ${quiet.join(', ')}` : '',
			failures.length ? `\nFAILED\n${failures.join('\n')}` : '',
			`\nper demo: ${kit.out}/<demo>/report.txt, sheet-*.png, diff-*.png, chart-*.png`
		].join('\n');
		await writeFile(join(kit.out, 'report.txt'), text + '\n');
		await writeFile(join(kit.out, 'report.json'), JSON.stringify({ options: kit, rows, failures }, null, '\t'));
		process.stdout.write(`\n${text}\n`);
		if (failures.length) process.exitCode = 1;
	} finally {
		await browser.close();
		await rm(videos, { recursive: true, force: true });
	}
}

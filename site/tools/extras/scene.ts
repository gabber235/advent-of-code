/**
 * `extras scene <year>/<day>`: a day's comic panel scene read as text, without a browser. The scene is a
 * pure `frame(t, grid, hover)` (src/lib/scene.ts), so this calls it straight through Vite (for `#lib`
 * and the site's globs) and writes every distinct frame of the idle and the hover loop, each with how
 * long it holds and its colour grid: a letter per tone, with the palette token and hex the panel paints
 * it in (from `AsciiGrid.svelte` and `aurora.css`). Then the checks a scene can fail without anyone
 * looking: a loop whose end does not meet its start, and a frame drawn past its grid.
 */
import { readFileSync } from 'node:fs';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Swatch, TextColours } from './probe.ts';
import { palette } from './image.ts';
import { SITE } from './serve.ts';
import { textFrame } from './text.ts';
import { withSiteModule } from './vite.ts';

export const SCENE_USAGE = `extras scene <year>/<day> [--grid CxR,CxR] [--every <ms>] [--at <ms,..>] [--hover-at <ms,..>] [--out <dir>]
  every distinct frame of the panel scene's idle and hover loops, as text with the colour grid, at each
  core of the scene and each --grid size; then the seam and grid checks
  --every <ms>       the step the loops are read at (default 10)
  --at, --hover-at   only these idle or hover times (no loop sweep, no checks)
  --out <dir>        default /tmp/extras-scene/<year>-<day>`;

type Tone = string;

export interface Frame {
	lines: readonly string[];
	tones?: readonly (readonly (Tone | undefined)[] | undefined)[];
}

export interface Size {
	cols: number;
	rows: number;
}

/** What `extras scene` needs of a `PanelScene`. */
export interface SceneModule {
	core: Size;
	cores?: readonly Size[];
	PERIOD: number;
	STILL: number;
	HOVER: number;
	HOVER_STILL: number;
	frame(t: number, grid: Size & { core: Size }, hover: number | null): Frame;
}

/** One frame fitted to its grid: its text and the tone of each cell (`undefined` for the default). */
export interface Cells {
	lines: string[];
	tones: (Tone | undefined)[][];
	/** Rows or columns the frame drew past the grid (cut when shown). */
	over: { rows: number; cols: number };
}

export function cells(frame: Frame, size: Size): Cells {
	const lines = Array.from({ length: size.rows }, (_, y) => [...(frame.lines[y] ?? '')].slice(0, size.cols).join('').padEnd(size.cols));
	const tones = Array.from({ length: size.rows }, (_, y) => Array.from({ length: size.cols }, (_, x) => frame.tones?.[y]?.[x]));
	const longest = Math.max(0, ...frame.lines.map((l) => [...l].length));
	return { lines, tones, over: { rows: Math.max(0, frame.lines.length - size.rows), cols: Math.max(0, longest - size.cols) } };
}

const same = (a: Cells, b: Cells) => a.lines.every((l, y) => l === b.lines[y]) && a.tones.every((row, y) => row.every((t, x) => (t ?? 'text') === (b.tones[y][x] ?? 'text')));

/** How many cells differ in character or tone. */
export function difference(a: Cells, b: Cells): number {
	let n = 0;
	a.lines.forEach((line, y) => [...line].forEach((ch, x) => (ch !== [...b.lines[y]][x] || (a.tones[y][x] ?? 'text') !== (b.tones[y][x] ?? 'text') ? n++ : 0)));
	return n;
}

/**
 * The colour a tone paints in: `.t-<tone> { color: var(--token) }` in AsciiGrid.svelte; a cell with no
 * tone takes the grid's own colour, as `text`.
 */
export function toneTokens(svelte: string): Map<Tone, string> {
	const out = new Map<Tone, string>();
	for (const m of svelte.matchAll(/\.t-([\w-]+)\s*\{[^}]*?color:\s*var\((--[\w-]+)\)/g)) out.set(m[1], m[2]);
	return out;
}

export interface Ink {
	key: string;
	tone: Tone;
	token: string | null;
	hex: string;
}

/** A letter per tone, the same in every frame and file: its first letter, else the next free one. */
export function inks(tones: Map<Tone, string>, tokens: ReturnType<typeof palette>): Map<Tone, Ink> {
	const out = new Map<Tone, Ink>();
	const taken = new Set<string>();
	const free = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
	for (const [tone, token] of tones) {
		const key = [...tone, ...free].find((c) => /[a-zA-Z0-9]/.test(c) && !taken.has(c))!;
		taken.add(key);
		const rgb = tokens.find((t) => t.name === token)?.rgb;
		out.set(tone, { key, tone, token, hex: rgb ? `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}` : '?' });
	}
	return out;
}

/** A frame's colours in the shape `textFrame` prints: the tones it uses and its colour grid. */
export function colours(frame: Cells, ink: Map<Tone, Ink>): TextColours {
	const used = new Map<Tone, number>();
	const grid = frame.lines.map((line, y) =>
		[...line]
			.map((ch, x) => {
				if (ch === ' ') return ' ';
				const tone = frame.tones[y][x] ?? 'text';
				used.set(tone, (used.get(tone) ?? 0) + 1);
				return ink.get(tone)?.key ?? '?';
			})
			.join('')
			.trimEnd()
	);
	const swatches: Swatch[] = [...used].map(([tone, chars]) => {
		const i = ink.get(tone);
		// The panel paints a tone in its token itself, so the colour is the token's exactly.
		return { key: i?.key ?? '?', hex: i?.hex ?? '?', alpha: 1, token: i?.token ?? null, exact: !!i && i.hex !== '?', chars, shapes: 0, tone };
	});
	swatches.sort((a, b) => a.key.localeCompare(b.key));
	return { swatches, grid: grid.join('\n'), texts: [], shapes: [] };
}

/** A picture and the times it shows, `from` through `to` (exclusive), read at a step. */
export interface Held {
	from: number;
	to: number;
	cells: Cells;
}

/** A loop read every `every` ms from 0 to `length`, folded into the pictures it shows in turn. */
export function sweep(draw: (t: number) => Cells, length: number, every: number): Held[] {
	if (every <= 0) throw new Error('--every must be above 0');
	const held: Held[] = [];
	for (let t = 0; t < length; t += every) {
		const now = draw(t);
		const last = held.at(-1);
		if (last && same(last.cells, now)) last.to = Math.min(length, t + every);
		else held.push({ from: t, to: Math.min(length, t + every), cells: now });
	}
	return held;
}

export interface LoopCheck {
	/** Cells that differ between the loop's end and its start. */
	seam: number;
	/** The most rows and columns any frame drew past the grid. */
	over: { rows: number; cols: number };
	/** The shortest time a picture holds, and when (the first and last meet across the seam, so are left out). */
	shortest: { at: number; ms: number } | null;
}

export function check(held: readonly Held[], end: Cells, start: Cells): LoopCheck {
	const over = { rows: 0, cols: 0 };
	for (const c of [...held.map((h) => h.cells), end]) {
		over.rows = Math.max(over.rows, c.over.rows);
		over.cols = Math.max(over.cols, c.over.cols);
	}
	const inner = held.slice(1, -1);
	const short = inner.length ? inner.reduce((a, b) => (b.to - b.from < a.to - a.from ? b : a)) : null;
	return { seam: difference(end, start), over, shortest: short && { at: short.from, ms: short.to - short.from } };
}

export function checkLines(name: string, size: Size, c: LoopCheck, every: number, pictures: number): string[] {
	const shortest = c.shortest ? `, the shortest holds ${c.shortest.ms} ms at ${c.shortest.at} ms (read every ${every} ms)` : '';
	const out = [`${name} at ${size.cols}x${size.rows}: ${pictures} pictures${shortest}`];
	out.push(c.seam ? `  SEAM: frame(end) differs from frame(0) in ${c.seam} cells (src/lib/scene.ts wants them equal)` : '  seam: frame(end) meets frame(0)');
	if (c.over.rows || c.over.cols) out.push(`  PAST THE GRID: a frame draws ${c.over.rows} rows and ${c.over.cols} columns past ${size.cols}x${size.rows} (cut on the panel)`);
	return out;
}

interface SceneOptions {
	day: string;
	grids: Size[];
	every: number;
	at: number[] | null;
	hoverAt: number[] | null;
	out: string;
}

const numberList = (value: string, flag: string) => {
	const list = value.split(',').map((v) => Number(v.trim()));
	if (list.some((n) => !Number.isFinite(n))) throw new Error(`${flag} wants numbers, got "${value}"`);
	return list;
};

export function parseScene(argv: string[]): SceneOptions {
	const [day, ...rest] = argv;
	const match = /^(\d{4})\/(\d{1,2})$/.exec(day ?? '');
	if (!match) throw new Error(`the first word is the day, such as 2026/3\n\n${SCENE_USAGE}`);
	const flags = new Map<string, string>();
	for (let i = 0; i < rest.length; i += 2) {
		if (!['--grid', '--every', '--at', '--hover-at', '--out'].includes(rest[i])) throw new Error(`unexpected "${rest[i]}"\n\n${SCENE_USAGE}`);
		if (rest[i + 1] === undefined) throw new Error(`${rest[i]} needs a value`);
		flags.set(rest[i], rest[i + 1]);
	}
	const grids = (flags.get('--grid') ?? '')
		.split(',')
		.filter(Boolean)
		.map((g) => {
			const m = /^(\d+)x(\d+)$/.exec(g.trim());
			if (!m) throw new Error(`--grid wants CxR (columns by rows), got "${g}"`);
			return { cols: Number(m[1]), rows: Number(m[2]) };
		});
	const at = flags.get('--at');
	const hoverAt = flags.get('--hover-at');
	return {
		day: `${match[1]}/${Number(match[2])}`,
		grids,
		every: flags.has('--every') ? numberList(flags.get('--every')!, '--every')[0] : 10,
		at: at ? numberList(at, '--at') : null,
		hoverAt: hoverAt ? numberList(hoverAt, '--hover-at') : null,
		out: flags.get('--out') ?? `/tmp/extras-scene/${match[1]}-${Number(match[2])}`
	};
}

/**
 * The grids to read: each core at its own size, then each `--grid` size drawn with the core the panel
 * would pick for it (the one that fits and covers most of it; `core` on a tie).
 */
function gridsOf(scene: SceneModule, extra: Size[]) {
	const cores = [scene.core, ...(scene.cores ?? [])];
	const fitting = (g: Size) => cores.filter((c) => c.cols <= g.cols && c.rows <= g.rows).sort((a, b) => b.cols * b.rows - a.cols * a.rows)[0];
	return [
		...cores.map((core) => ({ ...core, core })),
		...extra.map((g) => {
			const core = fitting(g);
			if (!core) throw new Error(`--grid ${g.cols}x${g.rows} is smaller than every core of the scene (${cores.map((c) => `${c.cols}x${c.rows}`).join(', ')})`);
			return { ...g, core };
		})
	];
}

const span = (h: Held) => `${h.from} to ${h.to} ms (${h.to - h.from} ms)`;

export async function sceneMain(argv: string[]): Promise<void> {
	if (!argv.length || argv[0] === '--help') {
		console.log(SCENE_USAGE);
		return;
	}
	const options = parseScene(argv);
	const [year, day] = options.day.split('/');
	const path = `src/extras/${year}/${day}/scene.ts`;
	const tokens = palette();
	const ink = inks(toneTokens(readFileSync(join(SITE, 'src/lib/replay/surface/AsciiGrid.svelte'), 'utf8')), tokens);
	const report: string[] = [];
	const files: string[] = [];
	await rm(options.out, { recursive: true, force: true });
	await mkdir(options.out, { recursive: true });

	await withSiteModule<SceneModule, void>(path, async (scene) => {
		if (typeof scene.frame !== 'function') throw new Error(`${path} has no frame(t, grid, hover)`);
		report.push(`extras scene ${options.day}: idle loop ${scene.PERIOD} ms (still at ${scene.STILL}), hover loop ${scene.HOVER} ms (still at ${scene.HOVER_STILL}); the idle clock runs on under the hover loop from 0`);
		const show = (label: string, c: Cells) => textFrame(label, c.lines.join('\n'), colours(c, ink));
		for (const [i, grid] of gridsOf(scene, options.grids).entries()) {
			const size = `${grid.cols}x${grid.rows}`;
			const idle = (t: number) => cells(scene.frame(t, grid, null), grid);
			const hover = (h: number) => cells(scene.frame(h % scene.PERIOD, grid, h), grid);
			const still = [show(`${size} still (idle ${scene.STILL} ms)`, idle(scene.STILL)), show(`${size} hover still (hover ${scene.HOVER_STILL} ms)`, hover(scene.HOVER_STILL))];
			if (i === 0) report.push('', ...still);

			if (options.at || options.hoverAt) {
				const picked = [...(options.at ?? []).map((t) => show(`${size} idle ${t} ms`, idle(t))), ...(options.hoverAt ?? []).map((h) => show(`${size} hover ${h} ms`, hover(h)))];
				const file = join(options.out, `${size}.txt`);
				await writeFile(file, picked.join('\n'));
				files.push(file);
				continue;
			}
			// The hover seam is read on one idle time, so scenery on the idle clock does not count as a jump.
			const loops = [
				{ name: 'idle', draw: idle, length: scene.PERIOD, end: idle(scene.PERIOD), start: idle(0) },
				{ name: 'hover', draw: hover, length: scene.HOVER, end: cells(scene.frame(0, grid, scene.HOVER), grid), start: cells(scene.frame(0, grid, 0), grid) }
			];
			for (const { name, draw, length, end, start } of loops) {
				const held = sweep(draw, length, options.every);
				const result = check(held, end, start);
				report.push('', ...checkLines(name, grid, result, options.every, held.length));
				const file = join(options.out, `${size}-${name}.txt`);
				await writeFile(file, [...still, ...held.map((h) => show(`${size} ${name} ${span(h)}`, h.cells))].join('\n'));
				files.push(file);
			}
		}
	});
	report.push('', 'look at:', ...files.map((f) => `  ${f}`));
	const text = report.join('\n') + '\n';
	await writeFile(join(options.out, 'report.txt'), text);
	process.stdout.write(text + `\n${join(options.out, 'report.txt')}\n`);
}

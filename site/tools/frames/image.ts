/**
 * `extras-frames image`: the picture checks agents otherwise reach for an image library to do, on any
 * PNG (a frame from `frames/<viewport>/`, a sheet, a screenshot): what changed between two pictures,
 * a crop (scaled up to read), and which colours a picture or a pixel holds, named by the site's
 * palette tokens from `src/lib/aurora.css`.
 */
import { readFileSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import { cropPicture, decode, diffPicture, encode, type Picture, type Rect } from './pixels.ts';
import { SITE } from './serve.ts';

export const IMAGE_USAGE = `extras-frames image diff <a.png> <b.png> [--tolerance <n>] [--out <png>]
  the share of pixels that differ (any channel by more than the tolerance, default 24), the box
  around them, and a picture of b in grey with every changed pixel in magenta
extras-frames image crop <in.png> <x,y,w,h> [--scale <n>] [--out <png>]
  a part of a picture, scaled up n times (nearest pixel, default 1)
extras-frames image colours <in.png> [--box x,y,w,h] [--at x,y] [--top <n>]
  the most used colours (default 12) with their share and nearest palette token; --at prints one pixel`;

/** The site's colour tokens: every `--name: <hex or rgb>` in aurora.css. */
export function palette(css = readFileSync(join(SITE, 'src/lib/aurora.css'), 'utf8')): { name: string; rgb: [number, number, number] }[] {
	const out: { name: string; rgb: [number, number, number] }[] = [];
	for (const match of css.matchAll(/(--[\w-]+)\s*:\s*(#[0-9a-fA-F]{3,8}|rgba?\([^)]*\))\s*;/g)) {
		const [, name, value] = match;
		let rgb: number[];
		if (value.startsWith('#')) {
			const hex = value.length <= 5 ? [...value.slice(1, 4)].map((c) => c + c).join('') : value.slice(1, 7);
			rgb = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
		} else rgb = value.replace(/rgba?\(|\)/g, '').split(/[\s,/]+/).slice(0, 3).map(Number);
		if (!out.some((t) => t.name === name)) out.push({ name, rgb: rgb as [number, number, number] });
	}
	return out;
}

const hex = (c: readonly number[]) => `#${c.slice(0, 3).map((v) => v.toString(16).padStart(2, '0')).join('')}`;

/** The nearest token to a colour: exact (`--spark`), near (`~--spark`), or none past 48 apart. */
export function nearest(rgb: readonly number[], tokens: ReturnType<typeof palette>): string {
	let best: { name: string; d: number } | null = null;
	for (const t of tokens) {
		const d = Math.hypot(t.rgb[0] - rgb[0], t.rgb[1] - rgb[1], t.rgb[2] - rgb[2]);
		if (!best || d < best.d) best = { name: t.name, d };
	}
	if (!best || best.d > 48) return '-';
	return best.d < 1 ? best.name : `~${best.name}`;
}

function rect(value: string, flag: string): Rect {
	const n = value.split(',').map(Number);
	if (n.length !== 4 || n.some((v) => !Number.isFinite(v))) throw new Error(`${flag} wants x,y,w,h, got "${value}"`);
	return { x: n[0], y: n[1], width: n[2], height: n[3] };
}

/** How many pixels differ over the shared size, and the box around them (null when none do). */
export function changes(a: Picture, b: Picture, tolerance: number): { changed: number; box: Rect | null } {
	const width = Math.min(a.width, b.width);
	const height = Math.min(a.height, b.height);
	let [x0, y0, x1, y1, changed] = [Infinity, Infinity, -1, -1, 0];
	for (let y = 0; y < height; y++)
		for (let x = 0; x < width; x++) {
			const i = (y * a.width + x) * 4;
			const j = (y * b.width + x) * 4;
			if (Math.abs(a.data[i] - b.data[j]) > tolerance || Math.abs(a.data[i + 1] - b.data[j + 1]) > tolerance || Math.abs(a.data[i + 2] - b.data[j + 2]) > tolerance) {
				changed++;
				x0 = Math.min(x0, x);
				y0 = Math.min(y0, y);
				x1 = Math.max(x1, x);
				y1 = Math.max(y1, y);
			}
		}
	return { changed, box: x1 < 0 ? null : { x: x0, y: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 } };
}

/** Nearest pixel scaling, so a crop of a few pixels can be read. */
export function scaleUp(picture: Picture, n: number): Picture {
	if (n === 1) return picture;
	const out = new Uint8Array(picture.width * n * picture.height * n * 4);
	for (let y = 0; y < picture.height * n; y++)
		for (let x = 0; x < picture.width * n; x++) {
			const from = (Math.floor(y / n) * picture.width + Math.floor(x / n)) * 4;
			out.set(picture.data.subarray(from, from + 4), (y * picture.width * n + x) * 4);
		}
	return { width: picture.width * n, height: picture.height * n, data: out };
}

/** The colours of a box, most used first, with their share of the box. */
export function colourCounts(picture: Picture, box: Rect): { rgb: [number, number, number]; share: number }[] {
	const counts = new Map<number, number>();
	const [x0, y0] = [Math.max(0, box.x), Math.max(0, box.y)];
	const [x1, y1] = [Math.min(picture.width, box.x + box.width), Math.min(picture.height, box.y + box.height)];
	for (let y = y0; y < y1; y++)
		for (let x = x0; x < x1; x++) {
			const i = (y * picture.width + x) * 4;
			const key = (picture.data[i] << 16) | (picture.data[i + 1] << 8) | picture.data[i + 2];
			counts.set(key, (counts.get(key) ?? 0) + 1);
		}
	const total = Math.max(1, (x1 - x0) * (y1 - y0));
	return [...counts].sort((a, b) => b[1] - a[1]).map(([k, n]) => ({ rgb: [(k >> 16) & 255, (k >> 8) & 255, k & 255], share: n / total }));
}

function flags(argv: string[], known: string[]): { words: string[]; opts: Map<string, string> } {
	const words: string[] = [];
	const opts = new Map<string, string>();
	for (let i = 0; i < argv.length; i++) {
		if (!argv[i].startsWith('--')) words.push(argv[i]);
		else if (!known.includes(argv[i])) throw new Error(`unknown flag ${argv[i]}\n\n${IMAGE_USAGE}`);
		else opts.set(argv[i], argv[++i] ?? '');
	}
	return { words, opts };
}

const defaultOut = (name: string) => join('/tmp/extras-frames/image', name);

export async function imageMain(argv: string[]): Promise<void> {
	const [command, ...rest] = argv;
	if (command === 'diff') {
		const { words, opts } = flags(rest, ['--tolerance', '--out']);
		if (words.length !== 2) throw new Error(IMAGE_USAGE);
		const tolerance = Number(opts.get('--tolerance') ?? 24);
		const [a, b] = await Promise.all(words.map(async (f) => decode(await readFile(f))));
		const picture = diffPicture(a, b, tolerance);
		const { changed, box } = changes(a, b, tolerance);
		const out = opts.get('--out') ?? defaultOut(`diff-${basename(words[0], '.png')}-${basename(words[1], '.png')}.png`);
		await mkdir(dirname(out), { recursive: true });
		await writeFile(out, encode(picture));
		const sizes = a.width === b.width && a.height === b.height ? `${a.width}x${a.height}` : `${a.width}x${a.height} and ${b.width}x${b.height} (compared over the shared ${picture.width}x${picture.height})`;
		console.log(`${sizes}: ${((changed / (picture.width * picture.height)) * 100).toFixed(2)}% of pixels differ (${changed})${box ? `, inside x ${box.x} y ${box.y} w ${box.width} h ${box.height}` : ''}`);
		console.log(out);
		return;
	}
	if (command === 'crop') {
		const { words, opts } = flags(rest, ['--scale', '--out']);
		if (words.length !== 2) throw new Error(IMAGE_USAGE);
		const picture = decode(await readFile(words[0]));
		const box = rect(words[1], 'the box');
		const scale = Math.max(1, Math.round(Number(opts.get('--scale') ?? 1)));
		const out = opts.get('--out') ?? defaultOut(`crop-${basename(words[0], '.png')}-${words[1].replace(/,/g, '_')}.png`);
		await mkdir(dirname(out), { recursive: true });
		await writeFile(out, encode(scaleUp(cropPicture(picture, box), scale)));
		console.log(out);
		return;
	}
	if (command === 'colours' || command === 'colors') {
		const { words, opts } = flags(rest, ['--box', '--at', '--top']);
		if (words.length !== 1) throw new Error(IMAGE_USAGE);
		const picture = decode(await readFile(words[0]));
		const tokens = palette();
		if (opts.has('--at')) {
			const [x, y] = opts.get('--at')!.split(',').map(Number);
			if (!(x >= 0 && y >= 0 && x < picture.width && y < picture.height)) throw new Error(`--at ${x},${y} is outside the ${picture.width}x${picture.height} picture`);
			const i = (y * picture.width + x) * 4;
			const c = [...picture.data.subarray(i, i + 4)];
			console.log(`${x},${y}: ${hex(c)}${c[3] < 255 ? ` alpha ${c[3]}` : ''}  ${nearest(c, tokens)}`);
			return;
		}
		const box = opts.has('--box') ? rect(opts.get('--box')!, '--box') : { x: 0, y: 0, width: picture.width, height: picture.height };
		const top = Number(opts.get('--top') ?? 12);
		const counts = colourCounts(picture, box);
		console.log(`${counts.length} colours in ${box.width}x${box.height} at ${box.x},${box.y}`);
		for (const c of counts.slice(0, top)) console.log(`  ${hex(c.rgb)}  ${(c.share * 100).toFixed(1).padStart(5)}%  ${nearest(c.rgb, tokens)}`);
		return;
	}
	throw new Error(IMAGE_USAGE);
}

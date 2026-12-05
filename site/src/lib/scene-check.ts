import type { PanelSize } from './comic.js';
import { TONES, type Tone } from './replay/surface/ascii.js';
import type { AsciiFrame } from './replay/surface/beat.js';
import type { GlowStep } from './replay/surface/glow.js';
import { coresOf, fitCore, NARROW, type Core, type Grid, type PanelScene } from './scene.js';

/**
 * The checks every panel scene passes, taken from what critics kept catching by hand
 * (docs/extras/postmortems/2026-01-scene.md, 2026-02-scene.md, 2026-04-scene.md). Each is a pure
 * function of the scene's exports and its `frame`, so it runs in a unit test with no browser;
 * `src/extras/scene.test.ts` runs them all on every day's scene, so a new day gets them with no extra
 * work. Each returns a list of problems, empty when the scene passes.
 */

export interface Problem {
	/** The rule broken, a short name (`seam`, `vanish`, `pop`, ...). */
	rule: string;
	message: string;
}

/** VT323's advance per px of font size: its glyphs are 400 of its 1000 units per em wide. */
export const ADVANCE = 0.4;
/**
 * The width in px of a panel's scene box on a 390 px phone: half the page for a small or tall panel,
 * the whole of it for a wide or splash one (the comic page; /kit/scene's phone box).
 */
export const PHONE_WIDTH: Record<PanelSize, number> = { small: 145, tall: 145, wide: 332, splash: 332 };
/** The biggest core each panel size holds at 22 px on a desktop (docs/extras/roles/scene.md, size table). */
export const DESKTOP_CORE: Record<PanelSize, Core> = {
	small: { cols: 21, rows: 4 },
	wide: { cols: 48, rows: 4 },
	tall: { cols: 21, rows: 14 },
	splash: { cols: 48, rows: 14 }
};
/** A tall panel's scene box on a desktop, as /kit/scene draws it. */
export const DESKTOP_BOX = { width: 460, height: 320 };
/**
 * The bottom caption on a 390 px phone (Comic.svelte): the room its title has per line, in
 * characters (VT323 at 1.05rem, beside two 14 px stars), and how many lines the scene box leaves it.
 * A half width panel's title wraps under the stars to two lines; a full width one has one.
 */
export const CAPTION: Record<'half' | 'full', { chars: number; lines: number }> = {
	half: { chars: 11, lines: 2 },
	full: { chars: 39, lines: 1 }
};

/** Time between two sampled frames: one frame at 60 fps, rounded down. */
export const STEP = 16;
/** A thing must stay at least this many frames before it may go and come back (about 70 ms). */
export const MIN_FRAMES = 4;
/** A glow's brightness must not drop and rise again within this many ms. */
export const DIP_MS = 200;
/** A glowing glyph must not leave its colour for another and come back within this many ms. */
export const HUE_MS = 1000;

const TONE_SET = new Set<string>(TONES);

/** A loop of the scene, sampled: idle on its own, hover with the idle clock running underneath. */
export interface Loop {
	name: 'idle' | 'hover';
	length: number;
	/** The frame `ms` into the loop; past its length it wraps, as the panel plays it. */
	at(ms: number, grid: Grid): AsciiFrame;
}

export function loopsOf(scene: PanelScene): Loop[] {
	return [
		{ name: 'idle', length: scene.PERIOD, at: (ms, g) => scene.frame(ms % scene.PERIOD, g, null) },
		{ name: 'hover', length: scene.HOVER, at: (ms, g) => scene.frame(ms % scene.PERIOD, g, ms % scene.HOVER) }
	];
}

/** The grids a scene is checked on: each core exactly, each core one row taller, and the panel's boxes. */
export function gridsOf(scene: PanelScene, size: PanelSize): Grid[] {
	const grids: Grid[] = [];
	for (const core of coresOf(scene)) grids.push({ ...core, core }, { cols: core.cols, rows: core.rows + 1, core });
	const box = (width: number, height: number) => {
		const fit = fitCore(scene, width, height, ADVANCE, height === Infinity ? NARROW.max : 44);
		const cols = Math.max(fit.core.cols, Math.floor(width / (fit.size * ADVANCE)));
		const rows = height === Infinity ? fit.core.rows : Math.max(fit.core.rows, Math.floor(height / fit.size));
		return { cols, rows, core: fit.core };
	};
	grids.push(box(PHONE_WIDTH[size], Infinity), box(DESKTOP_BOX.width, DESKTOP_BOX.height));
	return grids;
}

export const gridName = (g: Grid) => `${g.cols}x${g.rows} (core ${g.core.cols}x${g.core.rows})`;

/** Frames every `STEP` ms from 0 to a little past the loop's end, so the wrap is seen as a viewer sees it. */
export function sweep(loop: Loop, grid: Grid): AsciiFrame[] {
	const frames: AsciiFrame[] = [];
	for (let ms = 0; ms <= loop.length + STEP * (MIN_FRAMES + 1); ms += STEP) frames.push(loop.at(ms, grid));
	return frames;
}

const toneAt = (f: AsciiFrame, x: number, y: number): Tone | undefined => f.tones?.[y]?.[x] ?? undefined;
const glyphAt = (f: AsciiFrame, x: number, y: number) => f.lines[y]?.[x] ?? ' ';
const glowAt = (f: AsciiFrame, x: number, y: number): GlowStep | undefined => f.glows?.[y]?.[x] ?? undefined;
const sameCell = (a: AsciiFrame, b: AsciiFrame, x: number, y: number) =>
	glyphAt(a, x, y) === glyphAt(b, x, y) && toneAt(a, x, y) === toneAt(b, x, y) && glowAt(a, x, y) === glowAt(b, x, y);

export function sameFrame(a: AsciiFrame, b: AsciiFrame): boolean {
	if (a.lines.length !== b.lines.length) return false;
	return a.lines.every((line, y) => line === b.lines[y] && [...line].every((_, x) => sameCell(a, b, x, y)));
}

/** Where two frames first differ, for a message. */
function firstDiff(a: AsciiFrame, b: AsciiFrame): string {
	for (let y = 0; y < Math.max(a.lines.length, b.lines.length); y++)
		for (let x = 0; x < Math.max(a.lines[y]?.length ?? 0, b.lines[y]?.length ?? 0); x++)
			if (!sameCell(a, b, x, y))
				return `(${x}, ${y}) '${glyphAt(a, x, y)}' ${toneAt(a, x, y) ?? 'text'} vs '${glyphAt(b, x, y)}' ${toneAt(b, x, y) ?? 'text'}`;
	return 'nowhere';
}

/** The exported lengths and moments: positive loops, each still inside its loop. */
export function momentProblems(scene: PanelScene): Problem[] {
	const out: Problem[] = [];
	const ok = (n: unknown) => typeof n === 'number' && Number.isFinite(n);
	for (const [name, len] of [
		['PERIOD', scene.PERIOD],
		['HOVER', scene.HOVER]
	] as const)
		if (!ok(len) || len <= 0) out.push({ rule: 'moments', message: `${name} is ${len}, not a positive length in ms` });
	for (const [name, at, len, of] of [
		['STILL', scene.STILL, scene.PERIOD, 'PERIOD'],
		['HOVER_STILL', scene.HOVER_STILL, scene.HOVER, 'HOVER']
	] as const)
		if (!ok(at) || at < 0 || at >= len) out.push({ rule: 'moments', message: `${name} is ${at}, outside 0 to ${of} (${len})` });
	if (scene.PERIOD > 10_500) out.push({ rule: 'moments', message: `the idle loop runs ${scene.PERIOD} ms, past about 10 s` });
	return out;
}

/** Every frame fills its grid exactly, and every tone is an Aurora tone name. */
export function shapeProblems(frame: AsciiFrame, grid: Grid): Problem[] {
	const out: Problem[] = [];
	if (frame.lines.length !== grid.rows) out.push({ rule: 'shape', message: `${frame.lines.length} rows, not ${grid.rows}` });
	frame.lines.forEach((line, y) => {
		if ([...line].length !== grid.cols) out.push({ rule: 'shape', message: `row ${y} is ${[...line].length} cells, not ${grid.cols}` });
		frame.tones?.[y]?.forEach((t, x) => {
			if (t !== undefined && !TONE_SET.has(t)) out.push({ rule: 'palette', message: `(${x}, ${y}) has tone '${t}', not an Aurora tone` });
		});
		frame.glows?.[y]?.forEach((g, x) => {
			if (g !== undefined && !(Number.isInteger(g) && g >= 0 && g <= 4)) out.push({ rule: 'palette', message: `(${x}, ${y}) has glow step ${g}, not 0 to 4` });
		});
	});
	return out;
}

/** The loops have no seam: idle ends where it starts, and hover ends where it starts at any idle time. */
export function seamProblems(scene: PanelScene, grid: Grid): Problem[] {
	const out: Problem[] = [];
	const a = scene.frame(scene.PERIOD, grid, null);
	const b = scene.frame(0, grid, null);
	if (!sameFrame(a, b)) out.push({ rule: 'seam', message: `idle: frame(PERIOD) is not frame(0), at ${firstDiff(a, b)}` });
	for (const t of [0, scene.STILL, scene.PERIOD / 2]) {
		const c = scene.frame(t, grid, scene.HOVER);
		const d = scene.frame(t, grid, 0);
		if (!sameFrame(c, d)) {
			out.push({ rule: 'seam', message: `hover: frame(${t}, HOVER) is not frame(${t}, 0), at ${firstDiff(c, d)}` });
			break;
		}
	}
	return out;
}

/** The scene lands big enough: at least 16 px on a phone, and a core that fits its size on a desktop. */
export function fitProblems(scene: PanelScene, size: PanelSize): Problem[] {
	const out: Problem[] = [];
	const phone = fitCore(scene, PHONE_WIDTH[size], Infinity, ADVANCE, NARROW.max);
	if (phone.size < NARROW.min)
		out.push({ rule: 'fit', message: `on a 390 px phone the core ${phone.core.cols}x${phone.core.rows} lands at ${phone.size} px, under ${NARROW.min} px` });
	const most = DESKTOP_CORE[size];
	if (!coresOf(scene).some((c) => c.cols <= most.cols && c.rows <= most.rows))
		out.push({ rule: 'fit', message: `no core fits a ${size} panel on a desktop at 22 px (at most ${most.cols}x${most.rows})` });
	return out;
}

/** The panel's title fits its caption on a phone: whole words, in the lines the scene box leaves it. */
export function captionProblems(title: string, size: PanelSize): Problem[] {
	const room = CAPTION[size === 'wide' || size === 'splash' ? 'full' : 'half'];
	const lines: string[] = [];
	for (const word of title.trim().split(/\s+/)) {
		if (word.length > room.chars) return [{ rule: 'caption', message: `"${word}" is wider than a caption line on a phone (${room.chars} characters), so it breaks mid word` }];
		const last = lines.at(-1);
		if (last !== undefined && last.length + 1 + word.length <= room.chars) lines[lines.length - 1] = `${last} ${word}`;
		else lines.push(word);
	}
	if (!title.trim()) return [{ rule: 'caption', message: 'the panel has no title' }];
	if (lines.length > room.lines)
		return [{ rule: 'caption', message: `"${title}" takes ${lines.length} caption lines on a phone, more than the ${room.lines} the panel leaves` }];
	return [];
}

/**
 * How bright a cell reads, in the steps a glow climbs: the quiet base tones (`line`, `dim`), then `mid`
 * (the step a light passes on its way up) or a faint light, then every colour, a bright light half a
 * step above, then `spark` or a flare.
 */
export function brightness(tone: Tone | undefined, glow?: GlowStep): number {
	if (glow !== undefined) return glow === 0 ? 0 : glow === 3 ? 2.5 : glow;
	if (tone === 'line' || tone === 'dim') return 0;
	if (tone === 'mid') return 1;
	if (tone === 'spark') return 3;
	return 2;
}
const bright = (f: AsciiFrame, x: number, y: number) => brightness(toneAt(f, x, y), glowAt(f, x, y));
/** A tone with a hue of its own (not a quiet base tone, the default text, or the white highlight). */
const hued = (tone: Tone | undefined) => tone !== undefined && brightness(tone) === 2 && tone !== 'text';

/** At most this many messages per rule, so one broken beat does not bury the rest. */
const MAX_MESSAGES = 4;
function collect(out: Problem[], rule: string, message: string, counts: Map<string, number>) {
	const n = (counts.get(rule) ?? 0) + 1;
	counts.set(rule, n);
	if (n <= MAX_MESSAGES) out.push({ rule, message });
}

/**
 * Nothing switches off and on: a glyph that goes blank and comes back within `MIN_FRAMES` frames is a
 * blink (2026 day 1's crates at the loop seam). A glyph that keeps its letter (in either case) must not
 * drop in brightness and rise again within `DIP_MS` (2026 day 2's arrival dip), nor leave its colour
 * for another and come back within `HUE_MS` (a glow that changes hue; craft.md, Light).
 */
export function flickerProblems(frames: readonly AsciiFrame[], label: string): Problem[] {
	const out: Problem[] = [];
	const counts = new Map<string, number>();
	const rows = frames[0]?.lines.length ?? 0;
	const dipFrames = Math.ceil(DIP_MS / STEP);
	const hueFrames = Math.ceil(HUE_MS / STEP);
	for (let y = 0; y < rows; y++) {
		const cols = frames[0].lines[y].length;
		for (let x = 0; x < cols; x++) {
			for (let i = 1; i < frames.length; i++) {
				const before = glyphAt(frames[i - 1], x, y);
				const now = glyphAt(frames[i], x, y);
				// Vanish: blank for fewer than MIN_FRAMES frames, then the same glyph again.
				if (before !== ' ' && now === ' ') {
					let j = i;
					while (j < frames.length && glyphAt(frames[j], x, y) === ' ') j++;
					if (j < frames.length && j - i < MIN_FRAMES && glyphAt(frames[j], x, y) === before && !shifted(frames.slice(i, j), before, x, y))
						collect(out, 'vanish', `${label}: '${before}' at (${x}, ${y}) is gone for ${(j - i) * STEP} ms at ${i * STEP} ms and comes back`, counts);
				}
				const letter = before.toLowerCase();
				if (before === ' ' || now.toLowerCase() !== letter) continue;
				const from = toneAt(frames[i - 1], x, y);
				const to = toneAt(frames[i], x, y);
				const was = bright(frames[i - 1], x, y);
				if (from === to && was === bright(frames[i], x, y)) continue;
				// Dip: darker for a moment, then back up, all on the same letter.
				if (bright(frames[i], x, y) < was) {
					for (let j = i + 1; j < Math.min(frames.length, i + dipFrames); j++) {
						if (glyphAt(frames[j], x, y).toLowerCase() !== letter) break;
						if (bright(frames[j], x, y) >= was) {
							collect(out, 'dip', `${label}: '${before}' at (${x}, ${y}) dims ${from ?? 'text'} to ${to ?? 'text'} (brightness ${was} to ${bright(frames[i], x, y)}) at ${i * STEP} ms and is back up ${(j - i) * STEP} ms later`, counts);
							break;
						}
					}
				}
				// Hue: one colour to another and back to the first, all on the same letter.
				if (from !== to && hued(from) && hued(to)) {
					for (let j = i + 1; j < Math.min(frames.length, i + hueFrames); j++) {
						if (glyphAt(frames[j], x, y).toLowerCase() !== letter) break;
						if (toneAt(frames[j], x, y) === from) {
							collect(out, 'hue', `${label}: '${before}' at (${x}, ${y}) turns ${from} to ${to} at ${i * STEP} ms and back ${(j - i) * STEP} ms later`, counts);
							break;
						}
					}
				}
			}
		}
	}
	return out;
}

/** Whether `glyph` stands within two columns or one row of (x, y) in every one of `frames`: it moved, it did not go. */
function shifted(frames: readonly AsciiFrame[], glyph: string, x: number, y: number): boolean {
	return frames.every((f) => {
		for (let dy = -1; dy <= 1; dy++) for (let dx = -2; dx <= 2; dx++) if ((dx || dy) && glyphAt(f, x + dx, y + dy) === glyph) return true;
		return false;
	});
}

/** The smallest thing that counts as an element appearing: three cells, a crate `[3]` or a word. */
const POP_CELLS = 3;

/**
 * Nothing pops in. Two ways a thing arrives with no transition: a glyph that keeps its letter jumps two
 * or more steps of brightness in one frame (`dim` straight to a colour, 2026 day 2's trail; craft.md,
 * Tone changes fade like glows), or a whole element (`POP_CELLS` or more bright cells, touching) appears
 * in one frame where it and every cell around it were blank, so it did not move, grow or get typed
 * there. A thing enters by moving in, typing, drawing in, or stepping up from `line` or `dim`.
 */
export function popProblems(frames: readonly AsciiFrame[], label: string): Problem[] {
	const out: Problem[] = [];
	const counts = new Map<string, number>();
	for (let i = 1; i < frames.length; i++) {
		const a = frames[i - 1];
		const b = frames[i];
		b.lines.forEach((line, y) =>
			[...line].forEach((ch, x) => {
				const was = glyphAt(a, x, y);
				const up = bright(b, x, y) - bright(a, x, y);
				if (ch !== ' ' && was.toLowerCase() === ch.toLowerCase() && up >= 2)
					collect(out, 'jump', `${label}: '${ch}' at (${x}, ${y}) jumps ${toneAt(a, x, y) ?? 'text'} to ${toneAt(b, x, y) ?? 'text'} at ${i * STEP} ms`, counts);
			})
		);
		// In: an element on blank cells; out, the same backwards in time.
		for (const [from, to, then, verb] of [
			[a, b, frames[i + 1], 'in'],
			[b, a, frames[i - 2], 'out']
		] as const)
			for (const group of elements(from, to, then))
				collect(out, 'pop', `${label}: "${group.text}" pops ${verb} at (${group.x}, ${group.y}) at ${i * STEP} ms`, counts);
	}
	return out;
}

/**
 * Elements of `POP_CELLS` or more fresh cells in `b` with nothing at or around them in `a`, which do
 * not go on growing in `then` (the frame after `b`): a beam drawing in or a word typing grows.
 */
function elements(a: AsciiFrame, b: AsciiFrame, then: AsciiFrame | undefined): { text: string; x: number; y: number }[] {
	const seen = new Set<string>();
	const found: { text: string; x: number; y: number }[] = [];
	const grows = (group: [number, number][]) =>
		then !== undefined && group.some(([gx, gy]) => [-1, 0, 1].some((dy) => [-1, 0, 1].some((dx) => fresh(b, then, gx + dx, gy + dy))));
	b.lines.forEach((line, y) =>
		[...line].forEach((_, x) => {
			if (seen.has(`${x},${y}`) || !fresh(a, b, x, y)) return;
			const group = element(a, b, x, y, seen);
			if (group && group.length >= POP_CELLS && !grows(group)) found.push({ text: group.map(([gx, gy]) => glyphAt(b, gx, gy)).join(''), x: group[0][0], y: group[0][1] });
		})
	);
	return found;
}

/** A bright glyph (above the quiet base tones) on a cell that was blank. */
const fresh = (a: AsciiFrame, b: AsciiFrame, x: number, y: number) => glyphAt(b, x, y) !== ' ' && glyphAt(a, x, y) === ' ' && bright(b, x, y) >= 1;

/**
 * The fresh cells touching (x, y), if none of them had anything around it in the frame before; null when
 * the group grew out of something already there.
 */
function element(a: AsciiFrame, b: AsciiFrame, x: number, y: number, seen: Set<string>): [number, number][] | null {
	const group: [number, number][] = [];
	const todo: [number, number][] = [[x, y]];
	let alone = true;
	seen.add(`${x},${y}`);
	while (todo.length) {
		const [cx, cy] = todo.pop()!;
		group.push([cx, cy]);
		for (let dy = -1; dy <= 1; dy++)
			for (let dx = -1; dx <= 1; dx++) {
				if (glyphAt(a, cx + dx, cy + dy) !== ' ') alone = false;
				const key = `${cx + dx},${cy + dy}`;
				if (!seen.has(key) && fresh(a, b, cx + dx, cy + dy)) {
					seen.add(key);
					todo.push([cx + dx, cy + dy]);
				}
			}
	}
	return alone ? group.sort((p, q) => p[1] - q[1] || p[0] - q[0]) : null;
}

/**
 * A still stands for its loop at rest: the frames a moment before and after it show the same picture
 * (2026 day 4's `STILL` fell into a move after a timing change). Scenery that never stops (fog, water)
 * may drift, so only cells that change in both directions count, and a few may.
 */
export function stillProblems(scene: PanelScene, grid: Grid): Problem[] {
	const out: Problem[] = [];
	const moments = [
		{ name: 'STILL', loop: loopsOf(scene)[0], at: scene.STILL },
		{ name: 'HOVER_STILL', loop: loopsOf(scene)[1], at: scene.HOVER_STILL }
	];
	for (const { name, loop, at } of moments) {
		const frame = loop.at(at, grid);
		const around = [loop.at(Math.max(0, at - 60), grid), loop.at(at + 60, grid)];
		let moving = 0;
		frame.lines.forEach((line, y) =>
			[...line].forEach((ch, x) => {
				if (around.every((f) => glyphAt(f, x, y) !== ch)) moving++;
			})
		);
		const cells = grid.cols * grid.rows;
		if (moving > Math.max(2, cells * 0.02)) out.push({ rule: 'still', message: `${name} (${at} ms) is mid move: ${moving} cells differ 60 ms before and after` });
	}
	return out;
}

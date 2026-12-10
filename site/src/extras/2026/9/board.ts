import { easeInOut } from '#lib/replay/index.js';
import type { ActorView, StageStep } from '#lib/replay/stage/index.js';

/**
 * The mainboard as the trace gives it, and what each step does to it. On an example every step that
 * touches the board carries it whole (`board`): one character per cell, row by row, a bit per shape the
 * cell may still take (`'0' + mask`), `#` for a pad. The fold below turns those into one snapshot per
 * step (each cell's shapes, where its trace came from and the step it last changed on), so seeking
 * shows the same board as playing. On the developer's input the trace keeps no board, only `trays`.
 */

/** The six trace shapes, in the code's order (`Tile.entries` without the pad): bit `i` is `SHAPES[i]`. */
export const SHAPES = ['|', '-', 'F', '7', 'L', 'J'] as const;
export type Shape = (typeof SHAPES)[number];

/** Where each shape's copper runs from the cell's centre: the two sides it joins. */
export const LINKS: Record<Shape, readonly (readonly [number, number])[]> = {
	'|': [
		[0, -1],
		[0, 1]
	],
	'-': [
		[-1, 0],
		[1, 0]
	],
	F: [
		[1, 0],
		[0, 1]
	],
	'7': [
		[-1, 0],
		[0, 1]
	],
	L: [
		[0, -1],
		[1, 0]
	],
	J: [
		[0, -1],
		[-1, 0]
	]
};

/** The printer's time per shape (`Tile.time`). */
export const TIME: Record<Shape, number> = { '|': 2, '-': 3, F: 5, '7': 7, L: 11, J: 13 };

/** A cell's state: `PAD`, `NONE` (not parsed yet) or a mask of the shapes it may still take. */
export const PAD = -1;
export const NONE = 0;
export const ALL = 63;

/** Where a cell's trace came from: none yet, the sketch, the deduction, or a guess of part 2. */
export const From = { None: 0, Given: 1, Deduced: 2, Guess: 3 } as const;

export function decode(ch: string): number {
	if (ch === '#') return PAD;
	if (ch === ' ' || ch === undefined) return NONE;
	return ch.charCodeAt(0) - 48;
}

export const shapesOf = (mask: number): Shape[] => (mask <= 0 ? [] : SHAPES.filter((_, i) => mask & (1 << i)));

/** The one shape a cell holds, or null while it may still take several (or is a pad). */
export function single(mask: number): Shape | null {
	if (mask <= 0 || mask & (mask - 1)) return null;
	return SHAPES[Math.log2(mask)];
}

/** `time × positionFactor` of a cell (`1 + y + x * 1000`), what the printer charges for it. */
export const price = (mask: number, x: number, y: number) => {
	const s = single(mask);
	return s ? TIME[s] * (1 + y + x * 1000) : 0;
};

export interface Snap {
	w: number;
	h: number;
	masks: Int8Array;
	from: Uint8Array;
	/** The step each cell last changed on (-1 before any). */
	since: Int32Array;
}

export type Pt = readonly [number, number];

const isPts = (v: unknown): v is Pt[] => Array.isArray(v) && v.every((p) => Array.isArray(p) && p.length === 2);
export const pts = (v: unknown): Pt[] => (isPts(v) ? v : []);

const cache = new WeakMap<readonly StageStep[], (Snap | null)[]>();

/**
 * One snapshot per step (null before the board is first parsed, and always on the developer's input).
 * Part 2's parse reprints the board row by row over what part 1 left; a cell placed after part 2's
 * count is a guess, and every guess settles to deduced once the final check has run.
 */
export function snapshots(steps: readonly StageStep[]): (Snap | null)[] {
	const hit = cache.get(steps);
	if (hit) return hit;
	const out: (Snap | null)[] = [];
	let cur: Snap | null = null;
	let counted = false;
	let finalAt = -1;
	let part = -1;
	steps.forEach((step, i) => {
		const d = step.data ?? {};
		if (step.part !== part) {
			part = step.part;
			counted = false;
		}
		if (step.line === 235) counted = true;
		const board = typeof d.board === 'string' ? d.board : null;
		const w = Number(d.w ?? cur?.w ?? 0);
		const h = Number(d.h ?? cur?.h ?? 0);
		const settle = finalAt >= 0 && i > finalAt && cur;
		if (board !== null || settle) {
			const prev: Snap = cur && cur.w === w && cur.h === h ? cur : { w, h, masks: new Int8Array(w * h), from: new Uint8Array(w * h), since: new Int32Array(w * h).fill(-1) };
			const next: Snap = { w, h, masks: prev.masks.slice(), from: prev.from.slice(), since: prev.since.slice() };
			if (settle) {
				for (let c = 0; c < next.from.length; c++) if (next.from[c] === From.Guess) next.from[c] = From.Deduced;
				finalAt = -1;
			}
			if (board !== null) {
				for (let c = 0; c < board.length && c < w * h; c++) {
					const m = decode(board[c]);
					const reprint = step.line === 105;
					if (m === next.masks[c] && !(reprint && next.from[c] !== (single(m) ? From.Given : From.None))) continue;
					next.masks[c] = m;
					next.since[c] = i;
					next.from[c] = !single(m) ? From.None : reprint ? From.Given : counted ? From.Guess : From.Deduced;
				}
			}
			cur = next;
		}
		if (step.line === 209 && d.final === true && Array.isArray(d.ring)) finalAt = i;
		out.push(cur);
	});
	cache.set(steps, out);
	return out;
}

/**
 * The cells a step changed, in the order they change on screen: the trace's own order (`changed`) for a
 * pop, the reverse of the order they were placed in for a rollback (the transaction undoes its log from
 * the end), and reading order for the rest.
 */
export function changes(steps: readonly StageStep[], i: number): number[] {
	const snaps = snapshots(steps);
	const a = i > 0 ? snaps[i - 1] : null;
	const b = snaps[i];
	if (!b) return [];
	const diff: number[] = [];
	for (let c = 0; c < b.masks.length; c++) if (!a || a.w !== b.w || a.masks[c] !== b.masks[c] || a.from[c] !== b.from[c]) diff.push(c);
	const d = steps[i]?.data ?? {};
	if (d.rollback === true && a) return diff.sort((x, y) => a.since[y] - a.since[x]);
	const order = pts(d.changed).map(([x, y]) => y * b.w + x);
	const first = order.filter((c, k) => diff.includes(c) && order.indexOf(c) === k);
	return [...first, ...diff.filter((c) => !first.includes(c))];
}

/** The latest value of a data key at or before step `i`, within its part. */
export function latest(steps: readonly StageStep[], i: number, key: string): unknown {
	const part = steps[i]?.part;
	for (let k = i; k >= 0 && steps[k].part === part; k--) {
		const d = steps[k].data ?? {};
		if (key in d) return d[key];
	}
	return undefined;
}

/** A small seeded random, for the sealed board's burn texture (nothing of the input in it). */
export function seeded(seed: number) {
	let s = seed >>> 0 || 1;
	return () => {
		s ^= s << 13;
		s ^= s >>> 17;
		s ^= s << 5;
		return ((s >>> 0) % 10_000) / 10_000;
	};
}

/**
 * The share of the sum's own entrance by which it has landed (`Finish`'s `land`), when it opens on the
 * printer's first step: the printer waits for it.
 */
export const SUM_LANDS = 0.3;
/** The share of the printer's time by which a tag lands in the sum and the sum takes its value. */
export const TAG_LANDS = 0.85;

/**
 * The printer's own time in a step, 0 to 1, from the step's time `t` (the whole move). On the step the
 * sum opens (the queue leaves, the board glides, the sum enters last), the printer holds until the sum
 * stands on screen at its starting value, then runs in the rest of the move, so the first tag has a sum
 * to land on and the bar never moves while the layout does. On any other step it is `t`.
 */
export function printerTime(beats: Readonly<Record<string, { start: number; end: number }>>, entering: boolean, t: number): number {
	const b = beats.result;
	if (!entering || !b) return t;
	const from = b.start + (b.end - b.start) * SUM_LANDS;
	return Math.max(0, Math.min(1, (t - from) / Math.max(1e-6, 1 - from)));
}

/**
 * How far the queue has folded away on the developer's input, 0 to 1. There `todo` is empty when
 * `solve` opens and holds at most the one tile each of the first few tries pushes (popped on the next
 * step), so the queue's strip folds shut on solve's first step (the count, line 235), as the stack of
 * guesses enters, and the sealed board takes its band for the whole search: one layout for the phase,
 * not a band opening and shutting round a single chip. The examples fill and empty the queue in every
 * try, so it stays open there. (A chapter of its own would fold it on the stage, but a tenth chapter
 * does not fit the chapter line on a phone.)
 */
export function queueFold(view: Pick<ActorView, 'mine' | 'steps' | 'now' | 'prev' | 't'>): number {
	if (!view.mine) return 0;
	const at = view.steps.findIndex((s) => s.part === 2 && s.line === 235);
	if (at < 0 || view.now.index < at) return 0;
	// The move onto the count (or a beat that merges it with the next ones) folds it; `t` is 1 after a jump.
	return view.prev.index < at ? easeInOut(view.t) : 1;
}

/** The tray kinds on the developer's input, as the trace keys them, and their names. */
export const TRAYS = ['.', '#', ...SHAPES] as const;

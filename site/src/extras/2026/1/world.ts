/**
 * The shed's shared pieces: what the code holds at a step (its variables as traced in the current
 * part only), where cells sit in a box, and small timing helpers. Every renderer of day 1 reads the
 * trace through these, so the versions agree on what a step means.
 */
import type { ActorView, StageStep } from '#lib/replay/stage/index.js';

export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
/** The local time of a part of a move that runs from `start` to `start + span` of the whole. */
export const within = (t: number, start: number, span: number) => clamp01((t - start) / span);
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** Height of an actor's name line. */
export const LABEL = 18;

type Vars = Readonly<Record<string, unknown>>;
const cache = new WeakMap<readonly StageStep[], Vars[]>();

/**
 * The variables as last traced at step `i`, within that step's part only: part 2 starts from nothing,
 * so a list part 1 left behind never shows in part 2 before part 2 builds its own.
 */
export function varsAt(steps: readonly StageStep[], i: number): Vars {
	let all = cache.get(steps);
	if (!all) {
		all = [];
		let current: Record<string, unknown> = {};
		let part = -1;
		for (const s of steps) {
			if (s.part !== part) {
				current = {};
				part = s.part;
			}
			current = { ...current, ...(s.data as Record<string, unknown>) };
			all.push(current);
		}
		cache.set(steps, all);
	}
	return all[i] ?? {};
}

/** The step now and the one before it, their lines and variables, for a renderer. */
export function moment(view: ActorView) {
	const i = view.now.index;
	const step = view.steps[i];
	const before = view.steps[i - 1];
	return {
		i,
		line: step?.line ?? 0,
		part: step?.part ?? 0,
		/** The line before, in the same part (0 at a part's first step). */
		was: before && before.part === step?.part ? before.line : 0,
		vars: varsAt(view.steps, i),
		prev: before && before.part === step?.part ? varsAt(view.steps, i - 1) : {}
	};
}

/** The last step of the current part on one of `lines`, at or before `i`, or -1. */
export function lastOn(steps: readonly StageStep[], i: number, lines: readonly number[]): number {
	const part = steps[i]?.part;
	for (let k = i; k >= 0 && steps[k].part === part; k--) if (lines.includes(steps[k].line)) return k;
	return -1;
}

/** The data of the last step of the current part that recorded `name`, looking from the end of the part. */
export function finalOf(steps: readonly StageStep[], part: number, name: string): unknown {
	for (let k = steps.length - 1; k >= 0; k--) {
		const s = steps[k];
		if (s.part === part && s.data && name in s.data) return (s.data as Record<string, unknown>)[name];
	}
	return undefined;
}

export interface Point {
	x: number;
	y: number;
}

/** `n` cells of the largest size (at most `max`) that fit `w` by `h`, in as few rows as that allows, centred. */
export function grid(n: number, w: number, h: number, max: number, gap = 0.18) {
	let best = { cols: Math.max(1, n), rows: 1, size: 0 };
	for (let rows = 1; rows <= Math.max(1, n); rows++) {
		const cols = Math.ceil(n / rows);
		if (rows > 1 && Math.ceil(n / (rows - 1)) === cols) continue;
		const size = Math.min(w / (cols + gap * (cols - 1)), h / (rows + gap * (rows - 1)), max);
		if (size > best.size + 0.01) best = { cols, rows, size };
	}
	const { cols, rows, size } = best;
	const pitch = size * (1 + gap);
	const x0 = (w - (cols * pitch - size * gap)) / 2;
	const y0 = (h - (rows * pitch - size * gap)) / 2;
	return {
		cols,
		rows,
		size,
		pitch,
		/** The centre of cell `i`. */
		at: (i: number): Point => ({ x: x0 + (i % cols) * pitch + size / 2, y: y0 + Math.floor(i / cols) * pitch + size / 2 })
	};
}

/** The point `f` (0 to 1) of the way along a path of straight legs, by length. */
export function along(points: readonly Point[], f: number): Point {
	const legs = points.slice(1).map((p, i) => Math.hypot(p.x - points[i].x, p.y - points[i].y));
	const total = legs.reduce((a, b) => a + b, 0);
	if (total === 0) return points[0];
	let left = clamp01(f) * total;
	for (let i = 0; i < legs.length; i++) {
		if (left <= legs[i] || i === legs.length - 1) {
			const k = legs[i] === 0 ? 1 : Math.min(1, left / legs[i]);
			return { x: points[i].x + (points[i + 1].x - points[i].x) * k, y: points[i].y + (points[i + 1].y - points[i].y) * k };
		}
		left -= legs[i];
	}
	return points.at(-1)!;
}

export const isList = (v: unknown): v is unknown[] => Array.isArray(v);
export const numbers = (v: unknown): number[] => (Array.isArray(v) ? v.map((x) => (typeof x === 'number' ? x : NaN)) : []);
export const num = (v: unknown): number | null => (typeof v === 'number' ? v : null);

/** Map entries `{ "57": 6 }` as pairs in map order. */
export const entriesOf = (v: unknown): [string, number][] => (v && typeof v === 'object' && !Array.isArray(v) ? Object.entries(v as Record<string, number>) : []);

/** `targetCounts` on the developer's input: runs of equal counts, `[count, cars]`, spread out into one count per car. */
export function spread(v: unknown): number[] {
	if (!Array.isArray(v)) return [];
	if (v.every((x) => typeof x === 'number')) return v as number[];
	return (v as [number, number][]).flatMap(([count, n]) => Array.from({ length: n }, () => count));
}

/**
 * Where the input's slips sit, in stage px, for an input standing in `rect` with `n` codes. The list
 * hangs like slips on a spike, its first line in the bottom row, nearest the machine below: the code
 * reads the bottom row first, so a torn slip never drops past one still hanging.
 */
export function inputCells(n: number, rect: { x: number; y: number; w: number; h: number }) {
	const g = grid(n, Math.max(1, rect.w - 16), Math.max(1, rect.h - LABEL - 6), 34, 0.24);
	return {
		size: g.size,
		at: (i: number): Point => {
			const row = Math.floor(i / g.cols);
			const p = g.at((g.rows - 1 - row) * g.cols + (i % g.cols));
			return { x: rect.x + 8 + p.x, y: rect.y + LABEL + 2 + p.y };
		}
	};
}

/** The codes of the input text, one per line. */
export const codesOf = (input: unknown): string[] => (typeof input === 'string' ? input.split('\n') : []);

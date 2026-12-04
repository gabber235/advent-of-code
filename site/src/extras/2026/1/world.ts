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

/**
 * The step now and the one before it, their lines and variables, for a renderer. An actor leaving on
 * this step plays its exit over the last step it was part of, so it never shows the next part's state.
 */
export function moment(view: ActorView) {
	const i = view.leaving ? view.prev.index : view.now.index;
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

/**
 * A map's entries as pairs in the code's map order. The trace records a map as its entries
 * (`[[57, 6], [55, 1]]`), because a JSON object would put its number keys in numeric order. A list of
 * plain counts (the developer's input) has no keys and gives none.
 */
export const entriesOf = (v: unknown): [string, number][] =>
	Array.isArray(v) ? v.filter((e): e is [number, number] => Array.isArray(e) && e.length === 2).map(([k, c]) => [String(k), Number(c)]) : [];

/** `targetCounts` on the developer's input: runs of equal counts, `[count, cars]`, spread out into one count per car. */
export function spread(v: unknown): number[] {
	if (!Array.isArray(v)) return [];
	if (v.every((x) => typeof x === 'number')) return v as number[];
	return (v as [number, number][]).flatMap(([count, n]) => Array.from({ length: n }, () => count));
}

/**
 * The id of an actor that a part enters afresh on the same step the last part's one leaves (the
 * chain, the counts floor, the long train): part 2's has its own id, so the stage plays the old one's
 * exit before the new one enters instead of timing both by one beat.
 */
export const partId = (name: 'chain' | 'counts' | 'cars', part: number) => (part === 2 ? `${name} 2` : name);

/**
 * A step that reads the next line of the input: one on a reading line that records more than the
 * input itself (each part's first step only takes the input, so it is on screen before a line is read).
 */
export const reads = (s: StageStep, takes: readonly number[]) =>
	takes.includes(s.line) && Object.keys((s.data as Record<string, unknown>) ?? {}).some((k) => k !== 'input');

/**
 * Where the input's slips sit, in stage px, for an input standing in `rect` with `n` codes. The list
 * reads like the file: its first line at the top left, then along the row and down. A torn slip
 * leaves through the rows below it (see `behind`).
 */
export function inputCells(n: number, rect: { x: number; y: number; w: number; h: number }) {
	const g = grid(n, Math.max(1, rect.w - 16), Math.max(1, rect.h - LABEL - 6), 34, 0.24);
	const top = rect.y + LABEL + 2 + g.at(0).y - g.size / 2;
	return {
		size: g.size,
		/** The foot of the input's lowest row of slips. */
		bottom: rect.y + LABEL + 2 + g.at((g.rows - 1) * g.cols).y + g.size * 0.45,
		top,
		at: (i: number): Point => {
			const p = g.at(i);
			return { x: rect.x + 8 + p.x, y: rect.y + LABEL + 2 + p.y };
		}
	};
}

/**
 * Where a slip torn from the input is `f` (0 to 1) of the way down to `to`: it starts and lands slowly
 * across, and its fall starts a beat later, so it peels away in a curve and never darts (neither leg
 * ever moves faster than about one and a half times its average).
 */
export function drift(from: Point, to: Point, f: number): Point {
	const s = (v: number) => 0.5 - 0.5 * Math.cos(Math.PI * clamp01(v));
	return { x: mix(from.x, to.x, s(f)), y: mix(from.y, to.y, s(within(f, 0.12, 0.88))) };
}

/**
 * How visible a slip torn from the input is at height `y` (its centre) on its way down: it passes
 * behind the slips still hanging in the rows below its own, so it is drawn dimmed until it is below
 * the list, never over them at full strength. `from` is the slip's own place, `cells` the input's.
 */
export function behind(p: Point, from: Point & { s?: number; bottom?: number }): number {
	if (from.bottom === undefined || from.s === undefined) return 1;
	// Dimmer as it leaves its own place among the others, full again once its top clears the list's foot.
	const into = clamp01(Math.hypot(p.x - from.x, p.y - from.y) / Math.max(4, from.s * 0.35));
	const out = clamp01((p.y - from.s * 0.45 - from.bottom) / Math.max(4, from.s * 0.3));
	return 1 - 0.62 * into * (1 - out);
}

/** The codes of the input text, one per line. */
export const codesOf = (input: unknown): string[] => (typeof input === 'string' ? input.split('\n') : []);

/**
 * Where a crane's hook is `f` (0 to 1) of the way along a route of straight legs (lift, travel,
 * lower, and any turn into a shaft): each leg leaves at rest and brakes to rest, the way a crane moves
 * a load it must not swing, and takes time growing with the square root of its length, as `hoist`
 * does for its three legs. So a route never snaps at a corner. Legs of no length are skipped.
 */
export function route(path: readonly Point[], f: number): Point {
	const points = path.filter((p, i) => i === 0 || Math.hypot(p.x - path[i - 1].x, p.y - path[i - 1].y) > 0.5);
	const legs = points.slice(1).map((p, i) => Math.sqrt(Math.hypot(p.x - points[i].x, p.y - points[i].y)));
	const total = legs.reduce((a, b) => a + b, 0);
	if (total === 0 || f <= 0) return { ...points[0] };
	if (f >= 1) return { ...points.at(-1)! };
	let left = f * total;
	for (let i = 0; i < legs.length; i++) {
		if (left <= legs[i] || i === legs.length - 1) {
			const k = 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, left / legs[i]));
			return { x: points[i].x + (points[i + 1].x - points[i].x) * k, y: points[i].y + (points[i + 1].y - points[i].y) * k };
		}
		left -= legs[i];
	}
	return { ...points.at(-1)! };
}

/**
 * An empty hook going over to its next load: the trolley runs across the whole time while the hook
 * winds up to `top` and lets down again, as a crane operator moves both at once when nothing hangs
 * from it. Gentler than three legs one after another, so a long reach never rushes.
 */
export function swing(from: Point, to: Point, top: number, f: number): Point {
	const k = clamp01(f);
	const s = (v: number) => 0.5 - 0.5 * Math.cos(Math.PI * clamp01(v));
	const high = Math.min(top, from.y, to.y);
	const y = k < 0.5 ? from.y + (high - from.y) * s(k / 0.5) : high + (to.y - high) * s((k - 0.5) / 0.5);
	return { x: from.x + (to.x - from.x) * s(k), y };
}

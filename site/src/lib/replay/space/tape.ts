/** A 1D list of cells: which part of it is in view, and how cells move when it is rewritten. */
import { hoist, hoistLegs } from '../motion/hoist';
import { easeInOut } from '../motion/motion';

/** A half open run of cells, `from` included and `to` not: a sliding window. */
export interface Window {
	from: number;
	to: number;
}

export interface TapeView {
	/** Cells in view. */
	width: number;
	/** Cells on the tape. */
	length: number;
	/** Cells kept between the cursor and the edge of the view. */
	margin: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** The share of the view, around its centre, where a followed cursor may sit without the tape scrolling: the middle 60%. */
export const TAPE_FOCUS = 0.6;

/**
 * The first cell in view after following `target` from `scroll`. While the cursor (or all of a window)
 * stays in the middle 60% of the view (`TAPE_FOCUS`), and at least `margin` cells from either edge,
 * the tape holds still; once it leaves, the tape scrolls so it sits in the centre, not just back
 * inside, so the eye has room on both sides. Never past either end. A window wider than the view
 * shows its start.
 */
export function follow(scroll: number, target: number | Window, { width, length, margin }: TapeView): number {
	const from = typeof target === 'number' ? target : target.from;
	const last = typeof target === 'number' ? target : target.to - 1;
	const size = last - from + 1;
	let next = scroll;
	if (size + 2 * margin > width) {
		const room = Math.max(0, Math.min(margin, width - size));
		next = from - room;
	} else {
		// The cells kept clear on each side: the outer fifth of the view, and at least `margin`.
		const edge = Math.max(margin, Math.floor((width * (1 - TAPE_FOCUS)) / 2));
		const inside = from - edge >= scroll && last + edge <= scroll + width - 1;
		if (!inside) next = Math.floor((from + last + 1) / 2 - width / 2);
	}
	return clamp(next, 0, Math.max(0, length - width));
}

export interface TapeMoves<K> {
	/** Cells whose key now sits elsewhere, in the order of where they land. */
	moved: { key: K; from: number; to: number }[];
	entered: { key: K; at: number }[];
	left: { key: K; at: number }[];
}

/**
 * How a tape changed, by key: which cells moved where, which are new, which are gone. Empty cells
 * (`null` or `undefined`) have no key. Keys are unique on each tape.
 */
export function moves<K>(before: readonly (K | null | undefined)[], after: readonly (K | null | undefined)[]): TapeMoves<K> {
	const was = new Map<K, number>();
	before.forEach((key, i) => key != null && was.set(key, i));
	const now = new Map<K, number>();
	after.forEach((key, i) => key != null && now.set(key, i));
	const result: TapeMoves<K> = { moved: [], entered: [], left: [] };
	for (const [key, to] of now) {
		const from = was.get(key);
		if (from === undefined) result.entered.push({ key, at: to });
		else if (from !== to) result.moved.push({ key, from, to });
	}
	for (const [key, at] of was) if (!now.has(key)) result.left.push({ key, at });
	result.moved.sort((a, b) => a.to - b.to);
	result.entered.sort((a, b) => a.at - b.at);
	result.left.sort((a, b) => a.at - b.at);
	return result;
}

/**
 * The cells a rewrite lands on, as a window from the first to the last of them, or `null` when nothing
 * lands: with `keyOf`, cells that moved or entered; without it, cells whose value changed to a filled
 * one. A tape with no cursor follows this, so the eye sees where the work happens.
 */
export function landing<V>(
	before: readonly (V | null | undefined)[],
	after: readonly (V | null | undefined)[],
	keyOf?: (value: V) => unknown
): Window | null {
	let at: number[];
	if (keyOf) {
		const k = (c: V | null | undefined) => (c == null ? null : keyOf(c));
		const m = moves(before.map(k), after.map(k));
		at = [...m.moved.map((c) => c.to), ...m.entered.map((c) => c.at)];
	} else {
		at = [];
		after.forEach((c, i) => c != null && c !== before[i] && at.push(i));
	}
	return at.length ? { from: Math.min(...at), to: Math.max(...at) + 1 } : null;
}

/** How a moved cell travels when cells are carried rather than thrown: in its lane, or lifted over the rest. */
export interface Carry<K> {
	key: K;
	from: number;
	to: number;
	kind: 'slide' | 'hoist';
	/** Which height a hoisted cell travels at: lane 1 passes over lane 0 when two carried cells cross. */
	lane: number;
}

/**
 * Which moved cells slide and which are lifted, for a tape rewritten like cards on a table (an
 * insertion, a swap). A cell moving one place slides along the strip: the place it moves into is
 * always being vacated. Every other cell is lifted clear of the strip and carried; when two neighbours
 * exchange places, the one moving left is lifted over the other. Carried cells moving left travel one
 * lane higher than those moving right whenever both directions are carried at once, so they never meet.
 */
export function carryPlan<K>(moved: readonly { key: K; from: number; to: number }[]): Carry<K>[] {
	const byFrom = new Map(moved.map((m) => [m.from, m]));
	const plan = moved.map((m): Carry<K> => {
		const d = m.to - m.from;
		const other = byFrom.get(m.to);
		const swap = Math.abs(d) === 1 && other !== undefined && other.to === m.from;
		return { ...m, kind: Math.abs(d) === 1 && !(swap && d < 0) ? 'slide' : 'hoist', lane: 0 };
	});
	const carried = plan.filter((c) => c.kind === 'hoist');
	const both = carried.some((c) => c.to > c.from) && carried.some((c) => c.to < c.from);
	if (both) for (const c of carried) if (c.to < c.from) c.lane = 1;
	return plan;
}

/** How high (in cells) a hoisted cell travels in lane 0; lane 1 travels twice as high. */
export const CARRY_LIFT = 1.15;

/**
 * Where a carried cell is `t` (0 to 1) through its move, in cells (y up is negative). A hoisted cell
 * lifts straight up, travels and lowers (`hoist`); sliders move while every hoisted cell is up, so a
 * place is empty before anything lands on it. `plan` is the whole move's plan.
 */
export function carryPose<K>(c: Carry<K>, plan: readonly Carry<K>[], t: number, reduced = false): { x: number; y: number } {
	const rest = { x: c.to, y: 0 };
	if (reduced || t >= 1) return rest;
	if (c.kind === 'hoist') return hoist({ x: c.from, y: 0 }, rest, t, { clear: -CARRY_LIFT * (c.lane + 1) });
	let start = 0;
	let end = 1;
	for (const h of plan) {
		if (h.kind !== 'hoist') continue;
		const legs = hoistLegs({ x: h.from, y: 0 }, { x: h.to, y: 0 }, { clear: -CARRY_LIFT * (h.lane + 1) });
		start = Math.max(start, legs.lift);
		end = Math.min(end, 1 - legs.lower);
	}
	const k = easeInOut(Math.max(0, Math.min(1, (t - start) / Math.max(1e-9, end - start))));
	return { x: c.from + (c.to - c.from) * k, y: 0 };
}

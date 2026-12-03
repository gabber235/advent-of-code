/**
 * Carrying things the way a crane or a hand would: lift straight up clear of everything in between,
 * travel across, lower onto the rest. Surface agnostic: positions are cells or pixels, whatever the
 * caller draws in. By default y grows downward (screen and character grids); pass `yUp` for spaces
 * that count rows from the floor up.
 */
import { easeInOut as smooth, type Point } from './motion';

/**
 * An axis aligned box from its low corner (`x`, `y`) spanning `w` by `h`: the top left on a screen,
 * the bottom left when `yUp`. `group` marks boxes that belong together (a carried thing and its own
 * stack), so `sweepOverlaps` lets them touch.
 */
export interface Box {
	x: number;
	y: number;
	w: number;
	h: number;
	group?: string;
}

export interface ClearanceOptions {
	/** Size of the carried thing, so its whole footprint clears; its anchor is its low corner. */
	width?: number;
	height?: number;
	/** Extra room above the tallest thing. */
	margin?: number;
	/** Rows count upward (row 0 is the floor). */
	yUp?: boolean;
}

/**
 * The anchor y at which a carried thing (`width` by `height`) travelling between `fromX` and `toX`
 * passes above every box in between, plus `margin`. Boxes that only touch the travel band's edge do
 * not count. With nothing in between it is `Infinity` on a screen (`-Infinity` when `yUp`), so `hoist` then
 * lifts no higher than the higher rest.
 */
export function clearance(boxes: readonly Box[], fromX: number, toX: number, { width = 1, height = 1, margin = 0, yUp = false }: ClearanceOptions = {}): number {
	const lo = Math.min(fromX, toX);
	const hi = Math.max(fromX, toX) + width;
	const between = boxes.filter((b) => b.x < hi - 1e-9 && b.x + b.w > lo + 1e-9);
	if (yUp) return Math.max(-Infinity, ...between.map((b) => b.y + b.h)) + margin;
	return Math.min(Infinity, ...between.map((b) => b.y)) - margin - height;
}

export interface HoistOptions {
	/** The anchor y to travel at, usually from `clearance`; the higher rest wins if it is higher still. */
	clear: number;
	yUp?: boolean;
	/** Share of the move spent lifting and lowering; travel takes the rest. By default from the legs' lengths (see `hoistLegs`). */
	lift?: number;
	lower?: number;
	/** Gives the end of the move. */
	reduced?: boolean;
}

/**
 * The shares of a hoist spent lifting and lowering, the way a crane with a top speed and a firm grip
 * would split it: each leg speeds up and brakes, so its time grows with the square root of its length.
 * A short lift before a long travel is quick; a deep lower takes its time.
 */
export function hoistLegs(from: Point, to: Point, { clear, yUp = false, lift, lower }: Omit<HoistOptions, 'reduced'>): { lift: number; lower: number; top: number } {
	const top = yUp ? Math.max(clear, from.y, to.y) : Math.min(clear, from.y, to.y);
	const up = Math.sqrt(Math.abs(top - from.y));
	const across = Math.sqrt(Math.abs(to.x - from.x));
	const down = Math.sqrt(Math.abs(to.y - top));
	const total = up + across + down || 1;
	return { lift: lift ?? up / total, lower: lower ?? down / total, top };
}

/**
 * Where a carried thing is `t` (0 to 1) of the way through a hoist: it lifts straight up to `clear`,
 * travels across, and lowers straight onto `to`. Each leg leaves at rest, speeds up, and brakes to rest
 * (a sine ease in and out), the way a crane moves a load it must not swing, so no corner snaps and the
 * set down is soft. A thing that falls belongs to a drop, not a hoist.
 */
export function hoist(from: Point, to: Point, t: number, options: HoistOptions): Point {
	if (options.reduced || t >= 1) return { ...to };
	if (t <= 0) return { ...from };
	const { lift, lower, top } = hoistLegs(from, to, options);
	const travel = 1 - lift - lower;
	if (t < lift) return { x: from.x, y: from.y + (top - from.y) * smooth(t / lift) };
	if (t < lift + travel) return { x: from.x + (to.x - from.x) * smooth((t - lift) / travel), y: top };
	return { x: to.x, y: top + (to.y - top) * smooth((t - lift - travel) / lower) };
}

/**
 * The slice of a whole move that trip `index` of `count` takes, when one carrier makes them one after
 * another: trips never overlap, and `gap` (a share of each slot) leaves the carrier a moment between.
 */
export function tripWindow(index: number, count: number, gap = 0): readonly [number, number] {
	const slot = 1 / Math.max(1, count);
	const start = index * slot;
	return [start, start + slot * (1 - Math.max(0, Math.min(0.9, gap)))];
}

/** How far through its own trip a carried thing is at `t` of the whole move: 0 before, 1 after. */
export function trip(t: number, index: number, count: number, gap = 0): number {
	const [a, b] = tripWindow(index, count, gap);
	if (t <= a) return 0;
	if (t >= b) return 1;
	return (t - a) / (b - a);
}

/** Which trip is under way at `t`, or the last one finished; the carrier is busy with one at a time. */
export function tripAt(t: number, count: number): number {
	return Math.max(0, Math.min(count - 1, Math.floor(t * count)));
}

/** A moment in a move when a moving box overlaps a resting box it does not belong to. */
export interface Overlap {
	t: number;
	moving: Box;
	resting: Box;
}

/**
 * Samples a move at `samples + 1` evenly spaced `t` from 0 to 1 and returns every moment a moving box
 * overlaps a resting box of another group. Touching edges is not overlapping. For tests: the craft
 * guide's "no moving thing crosses a resting thing it does not belong to, at any moment of any move".
 */
export function sweepOverlaps(poseAt: (t: number) => readonly Box[], resting: readonly Box[], samples = 100): Overlap[] {
	const out: Overlap[] = [];
	for (let i = 0; i <= samples; i++) {
		const t = i / samples;
		for (const moving of poseAt(t))
			for (const r of resting) if ((moving.group === undefined || moving.group !== r.group) && overlaps(moving, r)) out.push({ t, moving, resting: r });
	}
	return out;
}

const EPS = 1e-9;

/** Whether two boxes share some area; touching edges do not. */
export function overlaps(a: Box, b: Box): boolean {
	return a.x < b.x + b.w - EPS && b.x < a.x + a.w - EPS && a.y < b.y + b.h - EPS && b.y < a.y + a.h - EPS;
}

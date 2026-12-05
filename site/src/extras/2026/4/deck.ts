/**
 * What day 4's printer, yard and input hold at every step of a run: a pure fold over the joined
 * steps, worked out once per run and cached, so every actor reads the same state for step `i` (and
 * for the step before, to draw the change between the two).
 */
import type { StageStep } from '#lib/replay/stage/index.js';
import { barOf, barsOf, type Bar } from './colors';

/** What the step did, by the line it lights. */
export type Event =
	| 'none'
	| 'roll' // 48: the next line becomes a container on the quay
	| 'parse' // 48: one character becomes a bar
	| 'feed' // 26 with size 1: the barcode feeds into the printer
	| 'refold' // 26: the paper creases one bar wider
	| 'cartridges' // 27: a fresh row of empty cartridges
	| 'feedline' // 28: the carriage steps down to the next fold
	| 'sweep' // 28 on a size already seen: the carriage walks the whole fold in one step
	| 'carriage' // 29: the carriage moves over bar `index`
	| 'skip' // 30: a scoured bar, hopped over
	| 'bright' // 30: a coloured bar
	| 'look' // 31: the cartridge above the column
	| 'empty' // 32: it is empty
	| 'full' // 32: it holds ink
	| 'fill' // 33: the bar's ink rises into it
	| 'match' // 36: same ink, the bar clicks
	| 'clash' // 36: different ink
	| 'jam' // 37: the paper jams, the cartridges drain
	| 'reach' // 37 on the developer's part 2: an attempt jammed this far along the strip
	| 'snip' // 41: the blade snips the strip
	| 'tag' // 49: the size tag clicks onto the container
	| 'progress' // 49 on the developer's input: how far the reading got
	| 'sum' // 47: part 1 returns
	| 'drop' // 53: a line break drops out
	| 'map' // 53: a character becomes a bar of the ribbon
	| 'join' // 53 on the developer's input: how far the joining got
	| 'return'; // 53: part 2 returns

export interface Deck {
	part: number;
	ev: Event;
	/** Containers on the quay (part 1), and the one the printer works on. */
	containers: number;
	current: number;
	/** Each container's bars as parsed so far. */
	barcodes: readonly Bar[][];
	/** Each container's size tag, once clicked on (null on the developer's input when it was not traced). */
	tags: readonly (number | null)[];
	/** The bars in the printer: the barcode fed in (part 1) or the ribbon mapped so far (part 2). */
	strip: readonly Bar[];
	/** The pattern length being tried; 0 before the first. */
	size: number;
	/** The cartridges: null before the row for this size clicks in. */
	pattern: readonly Bar[] | null;
	/** The cartridges have drained after a jam. */
	drained: boolean;
	fold: number;
	index: number;
	/** The bar under the carriage now. */
	color: Bar;
	/** A sweep that ends on a clash: the jam (37) follows. */
	jams: boolean;
	/** The blade snipped the strip (41), and the printer cleared after the tag (49). */
	snipped: boolean;
	cleared: boolean;
	/** Part 2: line breaks dropped so far. */
	dropped: number;
	/** Shares in percent on the developer's input: lines read, strip joined, and the jam reached. */
	read: number;
	joined: number;
	reach: number | null;
	best: number;
	/** The first step of this run's current barcode in the printer, so a feed knows where it comes from. */
	since: number;
}

const START: Deck = {
	part: 0,
	ev: 'none',
	containers: 0,
	current: -1,
	barcodes: [],
	tags: [],
	strip: [],
	size: 0,
	pattern: null,
	drained: false,
	fold: -1,
	index: -1,
	color: null,
	jams: false,
	snipped: false,
	cleared: true,
	dropped: 0,
	read: 0,
	joined: 0,
	reach: null,
	best: -1,
	since: -1
};

const num = (v: unknown, or = 0) => (typeof v === 'number' ? v : or);

/** The deck after one more step. */
export function next(d: Deck, step: StageStep, i: number): Deck {
	const data = step.data ?? {};
	const has = (k: string) => k in data;
	const base: Deck = step.part !== d.part ? { ...START, part: step.part } : { ...d };
	const at = { ...base, ev: 'none' as Event };
	switch (step.line) {
		case 48:
			if (has('line')) {
				const k = at.containers;
				return { ...at, ev: 'roll', containers: k + 1, current: k, barcodes: [...at.barcodes, []], strip: [], size: 0, pattern: null, drained: false, fold: -1, index: -1, snipped: false, cleared: true };
			}
			return { ...at, ev: 'parse', barcodes: at.barcodes.map((b, k) => (k === at.current ? barsOf(data['line.map']) : b)) };
		case 26: {
			const size = num(data.size);
			const strip = step.part === 1 ? (at.barcodes[at.current] ?? []) : at.strip;
			return { ...at, ev: size === 1 ? 'feed' : 'refold', size, strip, pattern: null, drained: false, fold: -1, index: -1, snipped: false, cleared: false, jams: false, since: size === 1 ? i : at.since };
		}
		case 27:
			return { ...at, ev: 'cartridges', pattern: barsOf(data.pattern) };
		case 28:
			if (has('swept')) return { ...at, ev: 'sweep', fold: num(data.fold), index: num(data.index), color: barOf(data.color), pattern: barsOf(data.pattern), jams: data.jams === true };
			return { ...at, ev: 'feedline', fold: num(data.fold), index: -1, jams: false };
		case 29:
			return { ...at, ev: 'carriage', index: num(data.index), color: barOf(data.color) };
		case 30:
			return { ...at, ev: data['color == null'] ? 'skip' : 'bright' };
		case 31:
			return { ...at, ev: 'look' };
		case 32:
			return { ...at, ev: data['patternColor == null'] ? 'empty' : 'full' };
		case 33:
			return { ...at, ev: 'fill', pattern: barsOf(data.pattern) };
		case 36:
			return { ...at, ev: data['patternColor != color'] ? 'clash' : 'match' };
		case 37:
			if (has('reach')) {
				const reach = num(data.reach);
				return { ...at, ev: 'reach', reach, best: Math.max(at.best, reach), cleared: false };
			}
			return { ...at, ev: 'jam', drained: true };
		case 41:
			return { ...at, ev: 'snip', snipped: true, cleared: false, ...(has('reach') ? { reach: 100, best: 100 } : {}) };
		case 49:
			if (!has('sumOf')) return { ...at, ev: 'progress', read: num(data.read) };
			return {
				...at,
				ev: 'tag',
				read: num(data.read),
				tags: Array.from({ length: at.containers }, (_, k) => (k === at.current ? at.size : (at.tags[k] ?? null))),
				cleared: true
			};
		case 47:
			return { ...at, ev: 'sum' };
		case 53:
			if (has('dropped')) return { ...at, ev: 'drop', dropped: num(data.dropped) };
			if (has('map')) return { ...at, ev: 'map', strip: barsOf(data.map), cleared: false };
			if (has('joined')) return { ...at, ev: 'join', joined: num(data.joined), cleared: false };
			if (has('minPatternLength()')) return { ...at, ev: 'return' };
			return at;
	}
	return at;
}

/** What a step does, from its own line and data, for the pace (the same split as `next`). */
export function eventOf(step: StageStep): Event {
	const data = step.data ?? {};
	const has = (k: string) => k in data;
	switch (step.line) {
		case 48:
			return has('line') ? 'roll' : 'parse';
		case 26:
			return data.size === 1 ? 'feed' : 'refold';
		case 28:
			return has('swept') ? 'sweep' : 'feedline';
		case 30:
			return data['color == null'] ? 'skip' : 'bright';
		case 32:
			return data['patternColor == null'] ? 'empty' : 'full';
		case 36:
			return data['patternColor != color'] ? 'clash' : 'match';
		case 37:
			return has('reach') ? 'reach' : 'jam';
		case 49:
			return has('sumOf') ? 'tag' : 'progress';
		case 53:
			return has('dropped') ? 'drop' : has('map') ? 'map' : has('joined') ? 'join' : 'return';
		default:
			return next(START, step, 0).ev;
	}
}

/**
 * The pace hints for `StageReplay`: familiarity keyed by what a step does (a fill and a clash on line
 * 36 are different things to learn), and runs of sameness by the same.
 */
export const pace = {
	kind: (step: StageStep) => `${step.line}:${eventOf(step)}`,
	same: (a: StageStep, b: StageStep) => a.part === b.part && a.line === b.line && eventOf(a) === eventOf(b)
};

const cache = new WeakMap<readonly StageStep[], Deck[]>();

/** The deck at every step of a run, from the cache. */
export function decks(steps: readonly StageStep[]): Deck[] {
	let all = cache.get(steps);
	if (!all) {
		all = [];
		let d = START;
		steps.forEach((s, i) => all!.push((d = next(d, s, i))));
		cache.set(steps, all);
	}
	return all;
}

/** The deck at step `i` (`START` before the first). */
export const deckAt = (steps: readonly StageStep[], i: number): Deck => (i < 0 ? START : (decks(steps)[i] ?? START));

/** How many containers part 1 rolls up in this run, so the quay is laid out for all of them from the start. */
export const containerCount = (steps: readonly StageStep[]): number => steps.filter((s) => s.part === 1 && s.line === 48 && s.data && 'line' in s.data).length;

/** The bars each container ends with, so a container is sized for its whole barcode as it fills. */
export const barcodeLengths = (steps: readonly StageStep[]): number[] =>
	steps.filter((s) => s.part === 1 && s.line === 48 && s.data && 'line' in s.data).map((s) => num(s.data.bars));

/** The length of part 2's strip in this run. */
export const ribbonLength = (steps: readonly StageStep[]): number => {
	const last = steps.findLast((s) => s.part === 2 && s.line === 53 && s.data && 'map' in s.data);
	return last ? barsOf(last.data.map).length : 0;
};

export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
/**
 * A brightness flash over `f` from 0 to 1: it rises from the ink's own level, peaks at `peak` and
 * settles back, so a bar or a cartridge never dips below its ink (no black first frame).
 */
export const flash = (f: number, peak = 1.45) => 1 + (peak - 1) * Math.sin(Math.PI * clamp01(f));
/** The local time of a part of a move that runs from `start` to `start + span` of the whole. */
export const within = (t: number, start: number, span: number) => clamp01((t - start) / span);
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

export interface Point {
	x: number;
	y: number;
}

/** The input text laid out in an actor's box: each character's centre and the cell size. */
export interface TextLayout {
	cell: number;
	/** Centre of character `j`, counted without line breaks. */
	at(j: number): Point;
	/** Where line break `k` stands (just after its line's last character). */
	breakAt(k: number): Point;
	/** The line each character belongs to. */
	lineOf(j: number): number;
}

/** Height of an actor's label row. */
export const LABEL = 22;

/**
 * The input as rows: its lines, the first `dropped` line breaks taken out (each joined line slides up
 * to the end of the one before), every row wrapped at a fixed width so the layout keeps its columns.
 * The cell size is fixed by the layout with no breaks dropped, the tallest, so nothing grows as the
 * lines join.
 */
export function textLayout(text: string, dropped: number, w: number, h: number): TextLayout {
	const lines = text.split('\n');
	const longest = Math.max(1, ...lines.map((l) => l.length));
	const bodyH = Math.max(1, h - LABEL - 6);
	// Rows as wide as the longest line: part 1 shows each line on its own row, and part 2's joined
	// ribbon wraps at the same width.
	const cols = longest;
	const rowsOf = (drop: number) => {
		let rows = 0;
		let run = 0;
		lines.forEach((l, k) => {
			run += l.length;
			if (k >= drop || k === lines.length - 1) {
				rows += Math.max(1, Math.ceil(run / cols));
				run = 0;
			}
		});
		return rows;
	};
	const rows = rowsOf(0);
	// A box too short for every row (a band on a phone) sets the rows in blocks side by side, as many
	// as give the largest cells; the blocks are fixed by the tallest layout too.
	let blocks = 1;
	let cell = 0;
	for (let b = 1; b <= Math.max(1, rows); b++) {
		const size = Math.min(26, (w - 16) / (b * cols + (b - 1)), bodyH / Math.ceil(rows / b));
		if (size > cell + 0.01) [blocks, cell] = [b, size];
	}
	cell = Math.max(6, cell);
	const perBlock = Math.ceil(rows / blocks);
	const width = blocks * cols + (blocks - 1);
	const x0 = 8 + Math.max(0, (w - 16 - width * cell) / 2);
	const y0 = LABEL + 2 + Math.max(0, (bodyH - perBlock * cell) / 2);
	const place = (row: number, col: number): Point => ({
		x: x0 + (Math.floor(row / perBlock) * (cols + 1) + col + 0.5) * cell,
		y: y0 + ((row % perBlock) + 0.5) * cell
	});
	const pos: Point[] = [];
	const line: number[] = [];
	const breaks: Point[] = [];
	let row = 0;
	let col = 0;
	lines.forEach((l, k) => {
		for (const _ of l) {
			if (col === cols) {
				row++;
				col = 0;
			}
			pos.push(place(row, col));
			line.push(k);
			col++;
		}
		if (k < lines.length - 1) {
			breaks.push(place(row, col));
			if (k >= dropped) {
				row++;
				col = 0;
			}
		}
	});
	return { cell, at: (j) => pos[j] ?? { x: x0, y: y0 }, breakAt: (k) => breaks[k] ?? { x: x0, y: y0 }, lineOf: (j) => line[j] ?? 0 };
}

/** Where container `k` of `n` stands on the quay, and where its barcode's bars sit. */
export interface Container {
	x: number;
	y: number;
	w: number;
	h: number;
	/** The barcode band: bar `b` of `m` and its size. */
	bar(b: number, m: number): { x: number; y: number; w: number; h: number };
	/** The tag's place on the container's roof, its centre. */
	tag: Point;
}

/** Room above the containers for their tags. */
export const TAG_H = 16;

/**
 * Part 1's finish, as shares of the move into `return` (47). The input switches off first (the stage
 * gives it the first 40% of the move); the tags hop up off their roofs left to right as it goes dark,
 * each reaching the top of its hop just as its flight starts, so no tag ever hovers still.
 * The first tag sets off while the frame is still drawing (`fly`, of the result's beat), and the tags
 * fly to it one after another, each a 200 to 400 ms trip, and post into it beside the number, never
 * over it. `hop` and `hopSpan` are shares of the whole move; the rest of the result's beat.
 */
export const FINISH = { hopSpan: 0.14, frame: 0.15, fly: 0.08, flight: 0.3, gap: 0.075, end: 0.94 } as const;
/** How high a tag hops off its roof before it flies. */
export const TAG_HOP = 18;

/** When tag `k` of `n` sets off for the result, as a share of the result's own beat. */
const flightStart = (k: number, n: number) => FINISH.fly + k * (n > 1 ? Math.min(FINISH.gap, (FINISH.end - FINISH.fly - FINISH.flight) / (n - 1)) : 0);

/**
 * Tag `k` of `n` hopping off its roof, 0 to 1, by the time of the whole move: the hop ends the moment
 * its flight starts. `beat` is when the result's own beat starts in the whole move.
 */
export function hopOf(t: number, k: number, n: number, beat: number): number {
	const end = beat + (1 - beat) * flightStart(k, n);
	return clamp01((t - (end - FINISH.hopSpan)) / FINISH.hopSpan);
}

/** Tag `k` of `n` on its way to the result, 0 (still on its hop) to 1 (posted), by the result's own beat. */
export const flightOf = (t: number, k: number, n: number): number => clamp01((t - flightStart(k, n)) / FINISH.flight);

/**
 * `return size` (41) as shares of its move: the carriage runs off and the blank paper feeds out, the
 * blade cuts it, the cut piece drops, the cartridges gather and stamp the tag, then the tag sets off
 * (to its container in part 1, to the result in part 2).
 */
export const SNIP = { off: 0.2, blade: [0.16, 0.24], drop: [0.4, 0.14], gather: [0.38, 0.1], stamp: 0.48, flight: 0.55 } as const;

export function containerAt(k: number, n: number, w: number, h: number): Container {
	const gap = Math.max(4, Math.min(12, w / Math.max(1, n) / 8));
	const cw = Math.max(18, Math.min(160, (w - gap * (n + 1)) / Math.max(1, n)));
	const ch = Math.max(16, Math.min(h - TAG_H - 8, cw * 0.62));
	const row = n * cw + (n - 1) * gap;
	const x = (w - row) / 2 + k * (cw + gap);
	const y = h - 4 - ch;
	const band = { x: x + cw * 0.12, y: y + ch * 0.3, w: cw * 0.76, h: ch * 0.44 };
	return {
		x,
		y,
		w: cw,
		h: ch,
		bar: (b, m) => ({ x: band.x + (band.w / Math.max(1, m)) * b, y: band.y, w: band.w / Math.max(1, m), h: band.h }),
		tag: { x: x + cw / 2, y: y - TAG_H / 2 - 1 }
	};
}

/**
 * The printer in its box: the rail and the cartridge row on top, the fold stack under it, `size` bars a
 * row. A bar is `ch` tall and `cw` wide: a short fold widens its bars (up to a broad sheet) so the
 * stack suits a wide stage instead of standing as a thin column. A stack taller than the box scrolls
 * so the carriage's row stays in view.
 */
export interface Folds {
	cw: number;
	ch: number;
	size: number;
	rows: number;
	/** Rows of the stack in view. */
	view: number;
	x0: number;
	/** The rail the cartridges hang from, the top of the cartridge row, and of the stack. */
	railY: number;
	cartY: number;
	stackY: number;
	stackH: number;
	/** Top left of bar `i`'s cell with the stack scrolled `scroll` rows. */
	at(i: number, scroll: number): Point;
}

export function folds(n: number, size: number, w: number, h: number): Folds {
	const s = Math.max(1, size);
	const rows = Math.max(1, Math.ceil(n / s));
	const railY = LABEL + 4;
	// The cartridges hang well clear of the rail, so no box sits tight against its line.
	const cartY = railY + 13;
	const room = Math.max(20, h - cartY - 8);
	// Up to four rows set the bar height (a deeper stack scrolls), so even a long strip folded one bar
	// wide stands at a size that suits the stage.
	const ch = Math.max(6, Math.min(64, (w - 24) / Math.max(s, 5), room / (1.7 + Math.min(rows, 4))));
	// A short fold widens its bars up to five times their height (at most 60% of the box), a broad sheet
	// rather than a thin column.
	const cw = Math.max(6, Math.min(ch * 5, (w - 24) * 0.6, (w - 24) / s));
	const stackY = cartY + ch * 1.5;
	const stackH = Math.max(ch, h - stackY - 6);
	const view = Math.max(1, Math.floor(stackH / ch));
	const x0 = (w - s * cw) / 2;
	return {
		cw,
		ch,
		size: s,
		rows,
		view,
		x0,
		railY,
		cartY,
		stackY,
		stackH,
		at: (i, scroll) => ({ x: x0 + (i % s) * cw, y: stackY + (Math.floor(i / s) - scroll) * ch })
	};
}

/** Whether a bar whose top is at `y` stands inside the stack's window (a quarter row of slack). */
export const inView = (f: Folds, y: number) => y >= f.stackY - f.ch * 0.25 && y + f.ch <= f.stackY + f.stackH + f.ch * 0.25;

/**
 * Where the stamped tag stands when the cartridges have gathered into it, in the printer's box: under
 * the middle of the cartridge row, or under the reel's pattern band on the developer's part 2.
 */
export function stampAt(steps: readonly StageStep[], d: Deck, mine: boolean, w: number, h: number): Point {
	// Just under the reel's pattern band (26 px tall), so the tag never covers the hidden pattern.
	if (mine && d.part === 2) return { x: w / 2, y: LABEL + 10 + 26 + 14 };
	const total = d.part === 2 ? ribbonLength(steps) : d.strip.length;
	const f = folds(total, Math.max(1, d.size), w, h);
	return { x: f.x0 + (f.size * f.cw) / 2, y: f.cartY + f.ch * 0.55 - 4 };
}

/**
 * Where a share of the strip (0 to 100) stands on the reel, 0 to 1 of its length. The scale is
 * logarithmic (1% at a sixth, 10% at half), so jams in the first hundredth of a long strip still move
 * the head a visible way; the reel is marked 1%, 10% and 100% so the scale reads.
 */
export const reelAt = (share: number) => Math.log10(1 + 99 * clamp01(share / 100)) / 2;

/** The first row in view so the carriage's row `fold` stays in view with a row to spare below it. */
export function scrollFor(f: Folds, fold: number): number {
	if (f.rows <= f.view) return 0;
	return Math.max(0, Math.min(f.rows - f.view, fold - f.view + 2));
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
	return points[points.length - 1];
}

/**
 * A carried thing's place `f` (0 to 1) of the way from `a` to `b` on an arc `height` px high: it
 * leaves at rest and arrives at rest (both axes on one half cosine), so no frame of the trip kicks.
 */
export function carry(a: Point, b: Point, f: number, height: number): Point {
	const k = 0.5 - 0.5 * Math.cos(Math.PI * clamp01(f));
	return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) - height * 4 * k * (1 - k) };
}

/**
 * How many columns part 2's ribbon is laid in before the printer folds it: the count that gives the
 * largest bars with every row in view.
 */
export function ribbonCols(n: number, w: number, h: number): number {
	let best = Math.min(n, 5);
	let size = 0;
	for (let cols = Math.min(n, 5); cols <= Math.max(5, n); cols++) {
		const f = folds(n, cols, w, h);
		if (f.rows <= f.view && f.ch > size + 0.01) [best, size] = [cols, f.ch];
	}
	return best;
}

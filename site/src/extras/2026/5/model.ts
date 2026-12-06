import { TITLE, type ActorView, type StageStep } from '#lib/replay/stage/index.js';

/**
 * Day 5's shared reading of the trace and the layouts every actor agrees on, so a chip flying from one
 * actor lands exactly where the other draws it: the microwave (its screen, keypad and door), the input
 * text's `[...]` groups, the chip grids and the belt.
 */

export interface Box {
	x: number;
	y: number;
	w: number;
	h: number;
}

export const mid = (b: Box) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });

/** A list of numbers the trace recorded (an example), or null (the developer's input records sizes). */
export const numbers = (v: unknown): number[] | null => (Array.isArray(v) ? v.filter((x): x is number => typeof x === 'number') : null);
/** How many a recorded set holds: its length on an example, the recorded size on the developer's input. */
export const sizeOf = (v: unknown): number => (Array.isArray(v) ? v.length : typeof v === 'number' ? v : 0);
export const num = (v: unknown): number | null => (typeof v === 'number' ? v : null);

/** The last step at or before `i` (and at or after `from`) that matches, or -1. */
export function lastWhere(steps: readonly StageStep[], i: number, test: (s: StageStep) => boolean, from = 0): number {
	for (let k = Math.min(i, steps.length - 1); k >= from; k--) if (test(steps[k])) return k;
	return -1;
}

/** Where the part of step `i` starts in the joined run. */
export function partStart(steps: readonly StageStep[], i: number): number {
	const part = steps[i]?.part;
	let k = Math.max(0, i);
	while (k > 0 && steps[k - 1].part === part) k--;
	return k;
}

// ---------------------------------------------------------------------------------------------------
// Keys

export interface Key {
	/** Its face (`9`, `*9`, `1->9`, `oct`), or null on the developer's input. */
	label: string | null;
	/** What it does (`append`, `multiply`, ...), or null on the developer's input. */
	kind: string | null;
}

/** The keypad, in the order `Ops.parseOrThrow` built it (part 1's parse records each key). */
export function keysOf(steps: readonly StageStep[]): Key[] {
	return steps
		.filter((s) => s.part === 1 && s.line === 89)
		.map((s) => ({ label: typeof s.data.key === 'string' ? s.data.key : null, kind: typeof s.data.kind === 'string' ? s.data.kind : null }));
}

/** How many keys stand on the keypad at step `i`: during part 1's parse, the ones parsed so far. */
export function keysShown(steps: readonly StageStep[], i: number, total: number): number {
	const s = steps[i];
	if (!s || (s.part === 1 && s.line === 89)) return steps.slice(0, i + 1).filter((x) => x.part === 1 && x.line === 89).length;
	return total;
}

/** The key last pressed in this part (lit until the next press), and the step that pressed it. */
export function pressedAt(steps: readonly StageStep[], i: number): { key: number; since: number } | null {
	if (i < 0) return null;
	const from = partStart(steps, i);
	const k = lastWhere(steps, i, (s) => (s.part === 1 ? s.line === 95 : s.line === 116), from);
	if (k < 0) return null;
	// A new round of part 1, or a new value in part 2, puts the keypad back to rest.
	const reset = lastWhere(steps, i, (s) => (s.part === 1 ? s.line === 103 || s.line === 106 : s.line === 114 || s.line === 115 || s.line === 125), from);
	if (reset > k) return null;
	return { key: num(steps[k].data.key) ?? 0, since: k };
}

/** The kind of the key that runs on step `i`: the last press before it in its part. */
export function kindAt(steps: readonly StageStep[], keys: readonly Key[], i: number): string | null {
	const p = pressedAt(steps, i);
	if (!p) return null;
	const d = steps[p.since].data;
	return typeof d.kind === 'string' ? d.kind : (keys[p.key]?.kind ?? null);
}

// ---------------------------------------------------------------------------------------------------
// The screen

export interface Screen {
	/** The digits shown, on an example; null on the developer's input. */
	text: string | null;
	/** How many digit cells are lit. */
	digits: number;
	/** No value on the screen. */
	blank: boolean;
	/** Busy with a chunk of values: the cells run a scan. */
	busy?: boolean;
}

export const BLANK: Screen = { text: null, digits: 0, blank: true };

export function shown(v: unknown, digits: unknown): Screen {
	if (typeof v === 'number') return { text: String(v), digits: String(v).length, blank: false };
	return { text: null, digits: num(digits) ?? 1, blank: false };
}

/** What the screen shows once step `i` has played. */
export function screenAt(steps: readonly StageStep[], i: number): Screen {
	if (i < 0) return BLANK;
	const from = partStart(steps, i);
	for (let k = i; k >= from; k--) {
		const s = steps[k];
		const d = s.data;
		if (s.part === 1) {
			if (s.line === 92) return { text: '0', digits: 1, blank: false };
			if (s.line === 96) return shown(d.value, d.digits);
			if (s.line === 97) return shown(d.newValue, d.digits);
			if (s.line === 95 && Array.isArray(d.sweep)) return shown(d.newValue, 1);
			if (s.line === 89 || s.line === 106) return BLANK;
		} else {
			if (s.line === 114 && 'checked' in d) return { ...BLANK, busy: true };
			if (s.line === 115) return shown(d.value, d.digits);
			if (s.line === 117) return shown(d.newValue, d.digits);
			if (s.line === 118 && d['newValue.digitCount() > 4'] === true) {
				// The spill snaps the screen back to the value it was checking.
				const v = lastWhere(steps, k, (x) => x.line === 115, from);
				return v >= 0 ? shown(steps[v].data.value, steps[v].data.digits) : BLANK;
			}
			if (s.line === 110 || s.line === 125) return BLANK;
		}
	}
	return BLANK;
}

/** The screen has this many digit cells; a fifth digit spills past its left edge. */
export const CELLS = 4;

// ---------------------------------------------------------------------------------------------------
// The microwave's layout

export interface Oven {
	portrait: boolean;
	/** The microwave's body. */
	body: Box;
	/** The door's window, with the turntable inside. */
	door: Box;
	screen: Box;
	/** Digit cell `k`, counted from the right: cell 0 holds the last digit, cell 4 is past the left edge. */
	cell: (k: number) => Box;
	/** The round lights under the screen. */
	leds: Box;
	keys: Box[];
	font: number;
}

/** Fits a box of aspect `a` (w / h) centred in `room`. */
function fit(room: Box, a: number): Box {
	const w = Math.min(room.w, room.h * a);
	const h = w / a;
	return { x: room.x + (room.w - w) / 2, y: room.y + (room.h - h) / 2, w, h };
}

/** A key's height to its width: tall enough that its face reads at 10 px on a phone. */
const KEY_ASPECT = 0.78;

/** Keys in a grid of `cols`, filling `room`. */
function keyGrid(room: Box, n: number, cols: number): Box[] {
	const rows = Math.max(1, Math.ceil(n / cols));
	const gap = Math.max(3, Math.min(8, room.w * 0.04));
	const w = (room.w - gap * (cols - 1)) / cols;
	const h = Math.max(4, Math.min(w * KEY_ASPECT, (room.h - gap * (rows - 1)) / rows));
	const top = room.y + (room.h - (h * rows + gap * (rows - 1))) / 2;
	return Array.from({ length: n }, (_, i) => ({ x: room.x + (i % cols) * (w + gap), y: top + Math.floor(i / cols) * (h + gap), w, h }));
}

/** Whether the microwave stands upright in a box this shape: in a tall column the screen and keys sit above the door. */
export const isPortrait = (w: number, h: number) => w / Math.max(1, h - TITLE) < 1.05;

export const keyCols = (n: number) => (n <= 6 ? 2 : 3);

/** The microwave laid out in an actor box `w` by `h` (title band on top), for `n` keys. */
export function ovenLayout(w: number, h: number, n: number, portrait = isPortrait(w, h)): Oven {
	const room = { x: 6, y: TITLE + 4, w: Math.max(10, w - 12), h: Math.max(10, h - TITLE - 10) };
	const cols = keyCols(n);
	const rows = Math.max(1, Math.ceil(n / cols));
	if (!portrait) {
		const body = fit(room, 1.75);
		const pad = Math.max(5, body.h * 0.07);
		const panelW = body.w * 0.36;
		const door = { x: body.x + pad, y: body.y + pad, w: body.w - panelW - pad * 2, h: body.h - pad * 2 };
		const panel = { x: body.x + body.w - panelW, y: body.y + pad, w: panelW - pad, h: body.h - pad * 2 };
		const screen = { x: panel.x, y: panel.y, w: panel.w, h: Math.min(panel.h * 0.24, panel.w * 0.36) };
		const leds = { x: panel.x, y: screen.y + screen.h + 4, w: panel.w, h: Math.max(4, panel.h * 0.05) };
		const top = leds.y + leds.h + 6;
		const keypad = { x: panel.x, y: top, w: panel.w, h: panel.y + panel.h - top };
		return finish(false, body, door, screen, leds, keyGrid(keypad, n, cols));
	}
	const body = fit(room, 0.62 + 0.05 * Math.max(0, 3 - rows));
	const pad = Math.max(5, body.w * 0.07);
	const inner = { x: body.x + pad, y: body.y + pad, w: body.w - pad * 2, h: body.h - pad * 2 };
	const screen = { x: inner.x, y: inner.y, w: inner.w, h: Math.min(inner.h * 0.15, inner.w * 0.36) };
	const leds = { x: inner.x, y: screen.y + screen.h + 4, w: inner.w, h: Math.max(4, inner.h * 0.03) };
	const keyW = (inner.w - 6 * (cols - 1)) / cols;
	const keyH = Math.min(inner.h * 0.42, keyW * KEY_ASPECT * rows + 6 * (rows - 1));
	const keypad = { x: inner.x, y: leds.y + leds.h + 6, w: inner.w, h: keyH };
	const top = keypad.y + keypad.h + pad;
	const door = { x: inner.x, y: top, w: inner.w, h: Math.max(10, inner.y + inner.h - top) };
	return finish(true, body, door, screen, leds, keyGrid(keypad, n, cols));
}

function finish(portrait: boolean, body: Box, door: Box, screen: Box, leds: Box, keys: Box[]): Oven {
	const cw = Math.max(3, Math.min((screen.w - 10) / (CELLS + 0.3), screen.h * 0.5));
	const font = cw * 1.7;
	const cell = (k: number) => ({ x: screen.x + screen.w - 5 - (k + 1) * cw, y: screen.y + (screen.h - font) / 2, w: cw, h: font });
	return { portrait, body, door, screen, cell, leds, keys, font };
}

// ---------------------------------------------------------------------------------------------------
// The input text

export interface InputLayout {
	size: number;
	at: (i: number) => { x: number; y: number };
	/** Each `[...]` group: its first and last character. */
	groups: { from: number; to: number }[];
}

/** The input on one line in an actor box `w` by `h`, its `[...]` groups found. */
export function inputLayout(text: string, w: number, h: number): InputLayout {
	const n = Math.max(1, text.length);
	const body = { x: 10, y: TITLE, w: Math.max(10, w - 20), h: Math.max(10, h - TITLE - 4) };
	const size = Math.max(8, Math.min(body.h * 0.72, 34, body.w / (n * 0.52)));
	const adv = size * 0.5;
	const x0 = body.x + (body.w - adv * n) / 2 + adv / 2;
	const groups: { from: number; to: number }[] = [];
	for (const m of text.matchAll(/\[[^\]]*\]/g)) groups.push({ from: m.index ?? 0, to: (m.index ?? 0) + m[0].length - 1 });
	return { size, at: (i) => ({ x: x0 + i * adv, y: body.y + body.h / 2 }), groups };
}

// ---------------------------------------------------------------------------------------------------
// Chips

export interface Grid {
	cols: number;
	rows: number;
	w: number;
	h: number;
	/** The centre of chip `i`. */
	at: (i: number) => { x: number; y: number };
}

/** `n` chips of aspect `aspect` (w / h) in rows filling `room`, as large as fit, at most `max` px tall. */
export function chipGrid(n: number, room: Box, aspect = 1.9, max = 26): Grid {
	const gap = 3;
	const count = Math.max(1, n);
	let best = { cols: 1, size: 0 };
	for (let cols = 1; cols <= count; cols++) {
		const rows = Math.ceil(count / cols);
		const cw = (room.w - gap * (cols - 1)) / cols;
		const ch = (room.h - gap * (rows - 1)) / rows;
		const size = Math.min(cw / aspect, ch);
		if (size > best.size) best = { cols, size };
	}
	const h = Math.max(2, Math.min(max, best.size));
	const w = h * aspect;
	const cols = best.cols;
	const rows = Math.ceil(count / cols);
	const x0 = room.x + (room.w - (cols * w + (cols - 1) * gap)) / 2 + w / 2;
	const y0 = room.y + (room.h - (rows * h + (rows - 1) * gap)) / 2 + h / 2;
	return { cols, rows, w, h, at: (i) => ({ x: x0 + (i % cols) * (w + gap), y: y0 + Math.floor(i / cols) * (h + gap) }) };
}

/** A chip grid drawn while its actor glides: how opaque its chips are, and the grid it leaves, fading out, when the two differ in columns. */
export interface GlidingGrid extends Grid {
	alpha: number;
	ghost: (Grid & { alpha: number }) | null;
}

/**
 * A chip grid in an actor that glides to a new size. With the same columns at both ends every chip
 * and the chip size blend by how far the glide has come: the grid scales as one, so no chip passes
 * another. When the columns change, chips would slide through each other to their new rows, so the
 * old grid fades out over the glide's first half and the new one in over its second, as the
 * microwave's crossover does; the two never show at once.
 */
export function glidingGrid(view: ActorView, n: number, room: (w: number, h: number) => Box, aspect?: number, max?: number): GlidingGrid {
	const to = chipGrid(n, room(view.rect.w, view.rect.h), aspect, max);
	const g = view.glide;
	if (!g || g.k >= 1) return { ...to, alpha: 1, ghost: null };
	const from = chipGrid(n, room(g.from.w, g.from.h), aspect, max);
	const k = g.k;
	if (from.cols !== to.cols) {
		const half = (a: number) => Math.max(0, Math.min(1, a));
		return { ...to, alpha: half((k - 0.5) / 0.5), ghost: { ...from, alpha: 1 - half(k / 0.5) } };
	}
	const mix = (a: number, b: number) => a + (b - a) * k;
	return {
		...to,
		w: mix(from.w, to.w),
		h: mix(from.h, to.h),
		at: (i) => {
			const a = from.at(i);
			const b = to.at(i);
			return { x: mix(a.x, b.x), y: mix(a.y, b.y) };
		},
		alpha: 1,
		ghost: null
	};
}

/** The most any of the named sets ever holds in this part of the run, so its grid keeps one size throughout. */
export function maxSize(steps: readonly StageStep[], part: number, names: readonly string[]): number {
	let most = 1;
	for (const s of steps) if (s.part === part) for (const n of names) if (n in s.data) most = Math.max(most, sizeOf(s.data[n]));
	return most;
}

/** The sets' two grids, `values` over `newValues`, in an actor box `w` by `h`; each title sits over its grid. */
export function setsLayout(w: number, h: number) {
	const half = (h - 10) / 2;
	const top = { x: 4, y: TITLE, w: Math.max(10, w - 8), h: Math.max(10, half - TITLE) };
	// 4 px short of the box, so the frame drawn 2 px around the grid stays inside it.
	const bottom = { x: 4, y: half + 10 + TITLE, w: Math.max(10, w - 8), h: Math.max(10, half - TITLE - 4) };
	return { top, bottom, lower: half + 10 };
}

/** `foundValues`' tray body in an actor box `w` by `h`. */
export const trayBody = (w: number, h: number): Box => ({ x: 6, y: TITLE, w: Math.max(10, w - 12), h: Math.max(10, h - TITLE - 4) });

/** A chip's digits fit its box: the font for `len` characters in a chip `w` by `h`. */
/** A hidden chip's glyphs stand taller than digits (the redaction's own line box), so they get this share of the height. */
export const HIDDEN_FIT = 0.8;
/** The smallest chip, in px tall, that still holds a hidden value's noise glyphs; a smaller one is a blank block. */
export const MIN_NOISE = 10;
export const chipFont =(w: number, h: number, len: number) => Math.max(6, Math.min(h * 0.98, (w - 4) / (Math.max(1, len) * 0.5)));

// ---------------------------------------------------------------------------------------------------
// The belt

/** The most slots the belt shows; the trace records the queue's first 16 values. */
export const BELT_SLOTS = 16;

/** The belt in an actor box `w` by `h`: slot 0 (the front) is at the right end, by the microwave. */
export function beltLayout(w: number, h: number) {
	const body = { x: 6, y: TITLE, w: Math.max(10, w - 12), h: Math.max(10, h - TITLE - 4) };
	const size = Math.max(10, Math.min(body.h * 0.5, 26));
	const chipW = size * 1.9;
	const slots = Math.max(3, Math.min(BELT_SLOTS, Math.floor((body.w - 8) / (chipW + 5))));
	const pitch = (body.w - 8) / slots;
	const y = body.y + body.h * 0.4;
	/** The centre of slot `k` (0 is the front); slot -1 is past the front, at the microwave's door. */
	const at = (k: number) => ({ x: body.x + body.w - 4 - pitch * (k + 0.5), y });
	const rail = { x: body.x, y: y + size / 2 + 3, w: body.w, h: Math.max(4, Math.min(8, body.h * 0.14)) };
	return { body, size, chipW, slots, pitch, at, rail };
}

// ---------------------------------------------------------------------------------------------------
// The map

/** A number's cell on the screen map: the row is its first two digits, the column its last two. */
export const cellOf = (v: number) => ({ x: v % 100, y: Math.floor(v / 100) });

const foundCache = new WeakMap<readonly StageStep[], Map<number, number>>();

/** Every number part 2 found, with the step that found it, from the trace's `lit` lists (an example). */
export function foundSteps(steps: readonly StageStep[]): Map<number, number> {
	const cached = foundCache.get(steps);
	if (cached) return cached;
	const out = new Map<number, number>();
	steps.forEach((s, i) => {
		if (s.part !== 2) return;
		const lit = numbers(s.data.lit);
		if (lit) for (const v of lit) if (!out.has(v)) out.set(v, i);
	});
	foundCache.set(steps, out);
	return out;
}

/** The running sum of the numbers in the rows above `row`, as the scan passes. */
export function sumAbove(found: Map<number, number>, row: number): number {
	let s = 0;
	for (const v of found.keys()) if (Math.floor(v / 100) < row) s += v;
	return s;
}

/** The scan's row at its beat `t` of the finish: it sweeps the 100 rows over the first 80%. */
export const scanRow = (t: number) => Math.min(100, Math.max(0, (t / 0.8) * 100));

/** The font of the returned sum in a result box `size`, and the point on its wheels where chips land (right of `part 1 =`). */
export const sumFont = (size: { w: number; h: number }) => Math.max(14, Math.min(32, (size.w - 24) / 6, (size.h - 24) * 0.66));
export const sumTarget = (size: { w: number; h: number }) => ({ x: size.w / 2 + sumFont(size) * 1.4, y: TITLE + (size.h - TITLE) / 2 });

interface Leg {
	length: number;
	at: (d: number) => { x: number; y: number };
}

/** A path through `points` with each corner rounded by a curve of radius up to `r`, measured by length, so a chip turning a corner never snaps its direction. */
function roundedPath(points: readonly { x: number; y: number }[], r: number): Leg {
	const legs: Leg[] = [];
	const line = (a: { x: number; y: number }, b: { x: number; y: number }): Leg => {
		const length = Math.hypot(b.x - a.x, b.y - a.y);
		return { length, at: (d) => (length ? { x: a.x + ((b.x - a.x) * d) / length, y: a.y + ((b.y - a.y) * d) / length } : a) };
	};
	const curve = (a: { x: number; y: number }, c: { x: number; y: number }, b: { x: number; y: number }): Leg => {
		const q = (k: number) => ({ x: (1 - k) ** 2 * a.x + 2 * k * (1 - k) * c.x + k * k * b.x, y: (1 - k) ** 2 * a.y + 2 * k * (1 - k) * c.y + k * k * b.y });
		let length = 0;
		for (let s = 1; s <= 8; s++) length += Math.hypot(q(s / 8).x - q((s - 1) / 8).x, q(s / 8).y - q((s - 1) / 8).y);
		return { length, at: (d) => q(length ? d / length : 1) };
	};
	let from = points[0];
	for (let k = 1; k < points.length; k++) {
		const c = points[k];
		const next = points[k + 1];
		const inLen = Math.hypot(c.x - from.x, c.y - from.y);
		if (!next) {
			legs.push(line(from, c));
			break;
		}
		const outLen = Math.hypot(next.x - c.x, next.y - c.y);
		const rr = Math.min(r, inLen / 2, outLen / 2);
		const a = inLen ? { x: c.x - ((c.x - from.x) * rr) / inLen, y: c.y - ((c.y - from.y) * rr) / inLen } : c;
		const b = outLen ? { x: c.x + ((next.x - c.x) * rr) / outLen, y: c.y + ((next.y - c.y) * rr) / outLen } : c;
		legs.push(line(from, a), curve(a, c, b));
		from = b;
	}
	const length = legs.reduce((s, l) => s + l.length, 0);
	return {
		length,
		at: (d) => {
			let left = Math.max(0, Math.min(length, d));
			for (const l of legs) {
				if (left <= l.length) return l.at(left);
				left -= l.length;
			}
			return points[points.length - 1];
		}
	};
}

/**
 * A flight along `points` (any frame of px), corners rounded: where it is `f` (0 to 1) of the way by
 * length. The caller eases `f`, so it starts and stops softly and keeps one speed between.
 */
export function lane(points: readonly { x: number; y: number }[], r = 6): (f: number) => { x: number; y: number } {
	const p = roundedPath(points, r);
	return (f) => p.at(p.length * Math.max(0, Math.min(1, f)));
}

/**
 * The lanes part 1's flights keep to, in stage px, so none crosses a key, a light, a chip or a title:
 * `x` runs down the gap right of the microwave's box (between it and the sets, or the stage's edge),
 * `top` along the gap under the input. A chip leaves the screen to the right, straight into that gap.
 */
export function lanes(view: ActorView): { x: number; top: number; screen: Box } | null {
	const o = view.place('oven');
	if (!o) return null;
	const s = ovenLayout(o.w, o.h, Math.max(1, keysOf(view.steps).length)).screen;
	return { x: o.x + o.w + LANE, top: o.y - LANE, screen: { x: o.x + s.x, y: o.y + s.y, w: s.w, h: s.h } };
}
/** Half the stage's gap between slots (and its padding): a lane runs down its middle. */
export const LANE = 7;

/** A chip of part 1's finish: where it rests in the tray, when it sets off and lands, and where it is at beat `t` (null while it rests or once it landed). */
export interface Homer {
	rest: { x: number; y: number };
	leaves: number;
	lands: number;
	at: (t: number) => { x: number; y: number; s: number; o: number } | null;
}

/** The beat schedule of the finish: chips land between `FIRST` and `LAST` of the result's entrance, each flight at most `FLIGHT` long, starting and stopping softly. */
const HOME = { start: 0.06, flight: 0.22, last: 0.82, ease: 0.03, land: 0.04 };

/**
 * Part 1's finish, the chips flying out of the tray into the sum in their own lane, so no flight
 * crosses the microwave, the sets or a title: each chip slides left along its row (the chips before it
 * in reading order have gone), out of the tray into the stage's left margin, up the margin to the gap
 * under the result, along that gap to under the sum, and up into it. They travel at one speed and land
 * evenly spaced, so on the lane they share they keep one distance apart and never overlap; in flight a
 * chip shrinks to fit the margin. `chips` are the tray's chips in stage px; every box is in stage px.
 */
export function homers(chips: readonly { x: number; y: number }[], chip: { w: number; h: number }, found: Box, oven: Box | null, result: Box, target: { x: number; y: number }): Homer[] {
	const n = chips.length;
	if (!n) return [];
	const lane = { x: Math.min(found.x, oven?.x ?? found.x) / 2, y: (result.y + result.h + Math.min(oven?.y ?? found.y, found.y)) / 2 };
	const room = Math.max(6, Math.min(found.x, oven?.x ?? found.x) - 4);
	const shrink = Math.min(0.7, room / chip.w, room / chip.h);
	const paths = chips.map((c) => roundedPath([c, { x: lane.x, y: c.y }, lane, { x: target.x, y: lane.y }, target], 6));
	const longest = Math.max(...paths.map((p) => p.length));
	const v = longest / HOME.flight;
	const first = HOME.start + HOME.flight + HOME.ease / 2 + HOME.land / 2;
	const gap = n > 1 ? Math.max(0, HOME.last - first) / (n - 1) : 0;
	return chips.map((rest, k) => {
		const path = paths[k];
		const lands = first + k * gap;
		const leaves = lands - path.length / v - HOME.ease / 2 - HOME.land / 2;
		const at = (t: number) => {
			if (t < leaves || t >= lands) return null;
			const e = t - leaves;
			const x = lands - t;
			const d = e < HOME.ease ? (v * e * e) / (2 * HOME.ease) : x < HOME.land ? path.length - (v * x * x) / (2 * HOME.land) : v * (e - HOME.ease / 2);
			const p = path.at(d);
			const left = path.length - d;
			return { ...p, s: 1 - (1 - shrink) * Math.min(1, d / 14), o: Math.min(1, left / 16) };
		};
		return { rest, leaves, lands, at };
	});
}

/** The finish's chips for the tray at `found`, the microwave at `oven` and the result at `result` (stage px), as the tray and the result both draw them. */
export function finishHomers(steps: readonly StageStep[], foundValues: unknown, found: Box, oven: Box | null, result: Box): Homer[] {
	const n = numbers(foundValues)?.length ?? sizeOf(foundValues);
	const grid = chipGrid(maxSize(steps, 1, ['foundValues']), trayBody(found.w, found.h), 1.9, 24);
	const chips = Array.from({ length: n }, (_, j) => {
		const p = grid.at(j);
		return { x: found.x + p.x, y: found.y + p.y };
	});
	const t = sumTarget(result);
	return homers(chips, grid, found, oven, result, { x: result.x + t.x, y: result.y + t.y });
}

/** The view's own step. */
export const stepOf = (view: ActorView) => view.steps[view.now.index];

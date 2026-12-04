/**
 * What the surveyor has on the map at a step: the pin on the tree the code is at, the frame (the
 * square it tries), the pegs on the corners it checks and how each fared, the tapes it measured, and
 * the squares that closed. A pure fold over the trace from the tree's first step, so seeking always
 * shows the same map. Lines are the developer's code lines of each version and part.
 */
import type { StageStep } from '#lib/replay/stage/index.js';

export interface Pos {
	x: number;
	y: number;
}

/**
 * A square on the map pinned at one corner: its first side runs `main` across and `cross` down, the
 * next turns a right angle. Upright when `cross` is 0; part 1's squares are all upright.
 */
export interface Frame {
	main: number;
	cross: number;
}

export type PegState = 'hollow' | 'held' | 'dropped' | 'pulled';

export interface Peg {
	at: Pos;
	state: PegState;
}

/** The lines of one version and part (see the traced copies in `extras/2026/day03/`). */
export interface Lines {
	parse: number;
	find: number;
	tree: number;
	bound: number;
	zero?: number;
	size: number;
	tilt?: number;
	cross?: number;
	tray?: number;
	adds?: readonly number[];
	points?: readonly number[];
	drive: readonly number[];
	clamp?: readonly [number, number];
	inc?: number;
	ret: number;
}

export const LINES: Record<number, Record<number, Lines>> = {
	1: {
		1: { parse: 37, find: 38, tree: 31, bound: 32, size: 33, tray: 22, adds: [23, 24, 25, 26], drive: [28], ret: 33 },
		2: { parse: 42, find: 43, tree: 60, bound: 61, zero: 62, size: 63, tilt: 64, cross: 65, tray: 47, adds: [48, 50, 52, 54], points: [49, 51, 53], drive: [56], inc: 66, ret: 70 }
	},
	2: {
		1: { parse: 34, find: 35, tree: 28, bound: 29, size: 30, drive: [23, 24, 25], ret: 30 },
		2: { parse: 39, find: 40, tree: 50, bound: 51, zero: 52, size: 53, clamp: [54, 55], tilt: 56, drive: [44, 45, 46], inc: 58, ret: 62 }
	}
};

export const corners = (pin: Pos, f: Frame): Pos[] => [
	pin,
	{ x: pin.x + f.main, y: pin.y + f.cross },
	{ x: pin.x + f.main - f.cross, y: pin.y + f.cross + f.main },
	{ x: pin.x - f.cross, y: pin.y + f.main }
];

/** The fan of tilts v2 tries for one size: every tilt from upright (0) to `size - 1`, clamped to `lo..hi`. */
export interface Fan {
	size: number;
	lo: number | null;
	hi: number | null;
}

export interface Survey {
	/** The step of the tree's first line; -1 before the first tree of the part. */
	tree: number;
	pin: Pos | null;
	bound: number | null;
	size: number | null;
	frame: Frame | null;
	/** The cross step mark at the pin (v1 part 2, line 65), shown from that line until the next tilt. */
	crossMark: boolean;
	tray: boolean;
	pegs: Peg[];
	/** Tapes measured for this square: v1 part 2 one chained tape (pin, 2, 3, 4), v2 part 2 one per corner from the pin. */
	tapes: Pos[][];
	fan: Fan | null;
	/** The square closed on this very step. */
	hit: boolean;
	/** The squares closed on this tree so far. */
	closed: Frame[];
	count: number;
	/** The tree's count was returned: the frame folds into the pin. */
	done: boolean;
	/**
	 * A sweep in one step: the squares it closes (an example), or only their number (the developer's
	 * input). It tries all of a tree's squares, the middle of the tree's three steps.
	 */
	sweep: Frame[] | number | null;
	/** Every square that sweep tries, in the code's order (examples only). */
	order: Frame[] | null;
	/** The peg being driven on this step. */
	driving: Pos | null;
	tries: number;
}

const EMPTY_SURVEY: Survey = {
	tree: -1,
	pin: null,
	bound: null,
	size: null,
	frame: null,
	crossMark: false,
	tray: false,
	pegs: [],
	tapes: [],
	fan: null,
	hit: false,
	closed: [],
	count: 0,
	done: false,
	sweep: null,
	order: null,
	driving: null,
	tries: 0
};

/** A tree's first step: its signature line, the pin going in. */
const opensTree = (step: StageStep, lines: Lines) => isPos(step.data.startPoint) && step.line === lines.tree && !isCount(step);
/** A tree's count coming back (its return line). Steps that are not one statement set the values they leave behind to null, a count among them. */
const isCount = (step: StageStep) => typeof step.data.count === 'number' && isPos(step.data.startPoint);

const isPos = (v: unknown): v is Pos => !!v && typeof v === 'object' && typeof (v as Pos).x === 'number' && typeof (v as Pos).y === 'number';
const num = (v: unknown): number | null => (typeof v === 'number' ? v : null);

/** A square from a sweep's list: a size (part 1), or `[size, main]` (v1 part 2) or `[size, rotation]` (v2 part 2). */
export function sweepFrame(v: unknown, version: number, part: number): Frame | null {
	if (typeof v === 'number') return { main: v, cross: 0 };
	if (!Array.isArray(v) || v.length !== 2) return null;
	const [size, k] = v as number[];
	if (part === 1) return { main: size, cross: 0 };
	return version === 1 ? { main: k, cross: size - k } : { main: size - k, cross: k };
}

const frames = (v: unknown, version: number, part: number): Frame[] =>
	Array.isArray(v) ? v.map((f) => sweepFrame(f, version, part)).filter((f): f is Frame => !!f) : [];

/** The survey at step `index` of a joined run of one version. */
export function survey(steps: readonly StageStep[], index: number, version: number): Survey {
	const step = steps[index];
	if (!step) return EMPTY_SURVEY;
	const lines = LINES[version]?.[step.part];
	if (!lines) return EMPTY_SURVEY;
	const part = step.part;
	let start = -1;
	for (let i = index; i >= 0 && steps[i].part === part; i--) {
		if (opensTree(steps[i], lines)) {
			start = i;
			break;
		}
	}
	if (start < 0) return EMPTY_SURVEY;

	const s: Survey = { ...EMPTY_SURVEY, tree: start, pegs: [], tapes: [], closed: [] };
	for (let i = start; i <= index; i++) {
		const { line, data } = steps[i];
		const last = i === index;
		s.hit = false;
		s.driving = null;
		s.sweep = null;
		if (typeof data.tries === 'number') s.tries = data.tries;
		if (i === start) {
			s.pin = data.startPoint as Pos;
			continue;
		}
		if (isCount(steps[i])) {
			s.count = num(data.count) ?? s.count;
			s.done = true;
			continue;
		}
		if ('sweep' in data) {
			const v = data.sweep;
			s.sweep = Array.isArray(v) ? frames(v, version, part) : (num(v) ?? 0);
			s.order = Array.isArray(data.order) ? frames(data.order, version, part) : null;
			if (Array.isArray(s.sweep)) s.closed = [...s.closed, ...s.sweep];
			s.count += Array.isArray(s.sweep) ? s.sweep.length : s.sweep;
			// The sweep ends on the last square it tried; the count that follows folds the frame from there.
			s.frame = s.order?.at(-1) ?? null;
			s.size = s.frame ? s.frame.main + s.frame.cross : s.size;
			s.pegs = [];
			s.tapes = [];
			s.tray = false;
			s.crossMark = false;
			s.fan = null;
			continue;
		}
		if (line === lines.bound) s.bound = num(data.maxSize);
		else if (line === lines.zero) s.count = 0;
		else if (line === lines.size && lines.tilt === undefined && num(data.it) !== null) {
			s.size = num(data.it);
			s.frame = { main: s.size!, cross: 0 };
			s.pegs = [];
			s.tapes = [];
			s.tray = false;
		} else if (line === lines.size && num(data.size) !== null) {
			s.size = num(data.size);
			// v2 clamps its fan before it tries a tilt, so upright may be a square it never tries: the
			// frame folds away here and comes back on the first tilt the loop tries. v1 tries upright too.
			s.frame = lines.clamp ? null : { main: s.size!, cross: 0 };
			s.pegs = [];
			s.tapes = [];
			s.tray = false;
			s.crossMark = false;
			s.fan = lines.clamp ? { size: s.size!, lo: null, hi: null } : null;
		} else if (lines.clamp && line === lines.clamp[0] && s.fan) s.fan = { ...s.fan, lo: num(data.startRotation) };
		else if (lines.clamp && line === lines.clamp[1] && s.fan) s.fan = { ...s.fan, hi: num(data.endRotation) };
		else if (line === lines.tilt && s.size !== null) {
			const k = num(data.main) ?? num(data.rotation) ?? 0;
			s.frame = version === 1 ? { main: k, cross: s.size - k } : { main: s.size - k, cross: k };
			s.pegs = [];
			s.tapes = [];
			s.tray = false;
			s.crossMark = false;
		} else if (line === lines.cross) s.crossMark = true;
		else if (line === lines.tray) {
			s.tray = true;
			s.pegs = [];
		} else if (lines.adds?.includes(line) && Array.isArray(data.places)) {
			s.pegs = (data.places as unknown[]).filter(isPos).map((at) => ({ at, state: 'hollow' }));
		} else if (lines.points?.includes(line)) {
			const p = [data.point2, data.point3, data.point4].find(isPos);
			if (p && s.pin) s.tapes = [[...(s.tapes[0] ?? [s.pin]), p]];
		} else if (lines.drive.includes(line)) {
			const at = isPos(data.it) ? data.it : isPos(data.peg) ? data.peg : null;
			const held = data['isTree(it)'] === true || data.isTree === true;
			const k = num(data.driven) ?? 0;
			if (at) {
				s.driving = at;
				if (lines.adds) {
					s.pegs = s.pegs.map((p, j) => (j === k ? { ...p, state: held ? 'held' : 'dropped' } : j > k && !held ? { ...p, state: 'pulled' } : p));
				} else {
					s.pegs = [...s.pegs, { at, state: held ? 'held' : 'dropped' }];
					if (part === 2 && s.pin) s.tapes = [...s.tapes, [s.pin, at]];
				}
				if (data.hit === true && s.frame) {
					s.closed = [...s.closed, s.frame];
					if (part === 1) s.count += 1;
					if (last) s.hit = true;
				}
			}
		} else if (line === lines.inc) s.count = num(data.count) ?? s.count;
	}
	return s;
}

/** Each tree's returned count in the part of step `index`, by `x,y`, as far as the run has come. */
export function countsAt(steps: readonly StageStep[], index: number): Map<string, number> {
	const counts = new Map<string, number>();
	const part = steps[index]?.part;
	for (let i = 0; i <= index && i < steps.length; i++) {
		const { data } = steps[i];
		if (steps[i].part === part && isCount(steps[i])) counts.set(key(data.startPoint as Pos), data.count as number);
	}
	return counts;
}

export const key = (p: Pos) => `${p.x},${p.y}`;

/** The map as traced at its parse: an example's rows, or the developer's map as tones of 8 by 8 blocks. */
export interface MapData {
	w: number;
	h: number;
	rows?: string[];
	n?: number;
	block?: number;
	blocks?: number[][];
	parsedRows?: number;
}

export function mapOf(v: unknown): MapData | null {
	if (!v || typeof v !== 'object') return null;
	const m = v as Record<string, unknown>;
	if (typeof m.w !== 'number' || typeof m.h !== 'number') return null;
	return {
		w: m.w,
		h: m.h,
		rows: Array.isArray(m.rows) ? (m.rows as string[]) : undefined,
		n: num(m.n) ?? undefined,
		block: num(m.block) ?? undefined,
		blocks: Array.isArray(m.blocks) ? (m.blocks as number[][]) : undefined,
		parsedRows: num(m.rows) ?? undefined
	};
}

/** One pose of a sweep as drawn: the frame and how strongly it shows (dimmed while it travels). */
export interface SweepPose {
	frame: Frame;
	opacity: number;
}

/** The share of each square's turn a sweep spends travelling to it; the rest it rests there. */
export const SWEEP_TRAVEL = 0.35;

const side = (f: Frame) => f.main + f.cross;
const smooth = (k: number) => k * k * (3 - 2 * k);

/** The frame between two poses: its angle and side turn together, so it swings rather than morphs. */
export function swing(a: Frame | null, b: Frame, k: number): Frame {
	const angle = Math.atan2(b.cross, b.main);
	const length = Math.hypot(b.main, b.cross);
	if (!a) return { main: Math.cos(angle) * length * k, cross: Math.sin(angle) * length * k };
	const a0 = Math.atan2(a.cross, a.main);
	const l0 = Math.hypot(a.main, a.cross);
	const an = a0 + (angle - a0) * k;
	const ln = l0 + (length - l0) * k;
	return { main: Math.cos(an) * ln, cross: Math.sin(an) * ln };
}

/**
 * An example's sweep at `u` (0 to 1): the frame takes each square the code tries, in its order, one
 * turn each. It rests on each try at full strength; between two tries of one size (or two upright
 * squares) it swings across, dimmed; between sizes it fades out at the last try and in at the next,
 * so it never passes a tilt the code does not try (v2's clamped fan). `flash` is the glow of a square
 * that closed, only while the frame rests on it; `passed` counts the tries reached so far.
 */
export function sweepPose(from: Frame | null, order: readonly Frame[], closed: ReadonlySet<string>, u: number): { poses: SweepPose[]; flash: number; passed: number } {
	const n = order.length;
	if (!n) return { poses: [], flash: 0, passed: 0 };
	const pos = Math.max(0, Math.min(1, u)) * n;
	const j = Math.min(n - 1, Math.floor(pos));
	const q = pos - j;
	const to = order[j];
	const prior = j === 0 ? from : order[j - 1];
	if (q >= SWEEP_TRAVEL || (prior && prior.main === to.main && prior.cross === to.cross)) {
		const rest = Math.max(0, (q - SWEEP_TRAVEL) / (1 - SWEEP_TRAVEL));
		const shut = closed.has(`${to.main},${to.cross}`);
		return { poses: [{ frame: to, opacity: 1 }], flash: shut ? Math.sin(Math.PI * Math.min(1, rest)) : 0, passed: j + 1 };
	}
	const k = smooth(q / SWEEP_TRAVEL);
	if (!prior || side(prior) === side(to) || (prior.cross === 0 && to.cross === 0)) {
		return { poses: [{ frame: swing(prior, to, k), opacity: 0.45 + 0.55 * k ** 3 }], flash: 0, passed: j };
	}
	const out = 1 - Math.min(1, 2 * k);
	const inn = Math.max(0, 2 * k - 1);
	return { poses: [...(out > 0 ? [{ frame: prior, opacity: out }] : []), ...(inn > 0 ? [{ frame: to, opacity: inn }] : [])], flash: 0, passed: j };
}

/**
 * The developer's sweep at block scale, at `u` (0 to 1): only how many squares closed is known, so the
 * frame grows to `reach` blocks and swings, and never turns solid. v1 swings from most tilted back to
 * upright, off the map too, as its loop does. v2 stays inside its clamped fan, as its loop does: no
 * corner further right than one past the map's last column (`w`) or left of column 0, so it swings
 * only between the two stops, which it returns as tilts (`rotation` at `size`, the size it grows to) for drawing.
 */
export function blockSweep(version: number, part: number, pin: Pos, w: number, h: number, reach: number, u: number): { frame: Frame; stops: [number, number] | null; size: number } {
	const grow = smooth(Math.min(1, u / 0.3));
	if (part === 1) {
		const size = Math.max(1, Math.min(reach, w - 1 - pin.x, h - 1 - pin.y));
		return { frame: { main: Math.max(0.2, size * grow), cross: 0 }, stops: null, size };
	}
	const swingK = u <= 0.3 ? 0 : 0.5 - 0.5 * Math.cos(((u - 0.3) / 0.7) * Math.PI * 3);
	if (version === 1) {
		const size = Math.max(0.2, reach * grow);
		const tilt = 0.85 * (1 - swingK) * (Math.PI / 2) * grow;
		return { frame: { main: size * Math.cos(tilt), cross: size * Math.sin(tilt) }, stops: null, size: reach };
	}
	const size = Math.max(1, Math.min(reach, h - 1 - pin.y));
	// The clamps of v2's loop (`startRotation`, `endRotation`), at block scale.
	const lo = Math.max(0, size - (w - pin.x));
	const hi = Math.max(lo, Math.min(size - 1, pin.x));
	const r = lo + (hi - lo) * swingK;
	return { frame: { main: (size - r) * grow, cross: r * grow }, stops: [lo, hi], size };
}

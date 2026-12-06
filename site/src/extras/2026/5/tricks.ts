import { easeIn, easeInOut, easeOut, glowLevel, within } from '#lib/replay/index.js';
import { CELLS, type Screen } from './model';

/**
 * The microwave's screen as a calculator display: what each digit cell shows at a moment of a move,
 * from the screen before (`a`) to the screen after (`b`). Each key has its own trick, the way a real
 * display would show it: a digit typed in on the right (`append`), the digits rolling up (`multiply`)
 * or down (`divide`), the matching digits flipping over (`replacedigits`), the digits scrambling and
 * locking left to right (`octal`), and the last digit wiped with the rest stepping right (`backspace`).
 * A fifth digit stands past the screen's left edge, in red.
 */

export interface Cell {
	/** Its place counted from the right (0 is the last digit); fractional while it steps along. */
	k: number;
	/** Its glyph, or `?` for a hidden digit (the developer's input). */
	ch: string;
	/** Rolled up (negative) or down by this share of its height. */
	dy: number;
	/** Squashed for a flip (`sy`) or a wipe (`sx`). */
	sy: number;
	sx: number;
	alpha: number;
	/** Its light: 1 lit, above 1 flaring past full. */
	glow: number;
	/** Past the screen's edge: a digit the screen cannot hold. */
	spill: boolean;
}

const cell = (k: number, ch: string, o: Partial<Cell> = {}): Cell => ({ k, ch, dy: 0, sy: 1, sx: 1, alpha: 1, glow: 1, spill: k >= CELLS, ...o });

/** The screen's glyphs, right aligned; a hidden value is `?` per lit digit. */
export const glyphs = (s: Screen) => (s.blank ? '' : (s.text ?? '?'.repeat(Math.max(1, s.digits))));

/** A still screen. */
export function still(s: Screen, glow = 1): Cell[] {
	const g = glyphs(s);
	return [...g].map((ch, j) => cell(g.length - 1 - j, ch, { glow }));
}

/** A deterministic digit for a scrambling cell. */
const noise = (k: number, frame: number) => String((Math.imul(k + 7, 2654435761) ^ Math.imul(frame + 3, 40503)) >>> 0).slice(-1);

/** Each cell rolls from its old glyph to its new one, right to left, up (`dir` -1) or down (+1). */
function roll(a: string, b: string, u: number, dir: -1 | 1): Cell[] {
	const n = Math.max(a.length, b.length);
	const out: Cell[] = [];
	for (let k = 0; k < n; k++) {
		const ca = a[a.length - 1 - k];
		const cb = b[b.length - 1 - k];
		if (ca === cb && ca !== undefined) {
			out.push(cell(k, ca));
			continue;
		}
		const uk = easeInOut(within(u, k * 0.08, 0.62));
		if (ca !== undefined && uk < 1) out.push(cell(k, ca, { dy: dir * uk, alpha: 1 - uk * 0.6 }));
		if (cb !== undefined && uk > 0) out.push(cell(k, cb, { dy: -dir * (1 - uk), glow: 1 + 0.25 * glowLevel(within(u, k * 0.08 + 0.5, 0.4)) - 0.25 }));
	}
	return out;
}

/** The new digits typed in on the right, one at a time, everything stepping left as each lands. */
function type(a: string, b: string, u: number): Cell[] | null {
	const base = a === '0' ? '' : a;
	if (!b.startsWith(base) || b.length <= base.length) return null;
	const suffix = b.slice(base.length);
	const typed = Math.min(suffix.length, Math.floor(within(u, 0.1, 0.7) * suffix.length + (u >= 0.8 ? 1 : 0)));
	if (typed === 0) return still({ text: a, digits: a.length, blank: false });
	const now = base + suffix.slice(0, typed);
	// The digit just typed flares and settles over its own share of the move.
	const share = 0.7 / suffix.length;
	const since = within(u, 0.1 + (typed - 1) * share, share + 0.15);
	return [...now].map((ch, j) => cell(now.length - 1 - j, ch, j === now.length - 1 ? { glow: 1 + 0.4 * (1 - since) } : {}));
}

/** The digits that change flip over like a split-flap card; the rest hold. */
function flip(a: string, b: string, u: number): Cell[] | null {
	if (a.length !== b.length) return null;
	return [...b].map((cb, j) => {
		const ca = a[j];
		const k = b.length - 1 - j;
		if (ca === cb) return cell(k, cb);
		const uk = within(u, 0.15 + j * 0.06, 0.5);
		return cell(k, uk < 0.5 ? ca : cb, { sy: Math.abs(Math.cos(Math.PI * uk)), glow: uk >= 0.5 ? 1 + 0.3 * (1 - uk) : 1 });
	});
}

/** Every digit scrambles, then locks left to right on the octal digits. */
function scramble(a: string, b: string, u: number): Cell[] {
	const frame = Math.floor(u * 16);
	const n = b.length;
	return [...b].map((cb, j) => {
		const k = n - 1 - j;
		const lock = 0.3 + 0.45 * (n > 1 ? j / (n - 1) : 0);
		if (u >= lock) return cell(k, cb, { glow: 1 + 0.35 * (1 - within(u, lock, 0.2)) });
		if (u < 0.08) return cell(k, a[a.length - 1 - k] ?? ' ', { alpha: a[a.length - 1 - k] ? 1 : 0 });
		return cell(k, noise(k, frame), { alpha: 0.75, glow: 0.8 });
	});
}

/** The last digit is wiped off to the right; then the rest step right into its place. */
function backspace(a: string, b: string, u: number): Cell[] | null {
	if (a.length !== b.length + 1 || !a.startsWith(b)) return null;
	const wipe = easeIn(within(u, 0.05, 0.4));
	const shift = easeOut(within(u, 0.45, 0.4));
	const out: Cell[] = [];
	if (wipe < 1) out.push(cell(0, a[a.length - 1], { sx: 1 - wipe, alpha: 1 - wipe * 0.5, glow: 1 + 0.3 * wipe }));
	[...b].forEach((ch, j) => out.push(cell(b.length - j - shift, ch)));
	return out;
}

/**
 * The screen at moment `u` (0 to 1) of a key's trick from `a` to `b`. On the developer's input the
 * digits are hidden and so is the key, so its digits roll as the count changes.
 */
export function trick(a: Screen, b: Screen, kind: string | null, u: number): Cell[] {
	if (u >= 1) return still(b);
	const ga = glyphs(a);
	const gb = glyphs(b);
	// The key ran but the number stayed: the display only blinks bright, nothing moves.
	if (ga === gb && b.text !== null) return still(b, 1 + 0.35 * Math.sin(Math.PI * within(u, 0.15, 0.6)));
	const made =
		b.text === null || a.text === null
			? null
			: kind === 'append'
				? type(ga, gb, u)
				: kind === 'replacedigits'
					? flip(ga, gb, u)
					: kind === 'octal'
						? scramble(ga, gb, u)
						: kind === 'backspace'
							? backspace(ga, gb, u)
							: kind === 'divide'
								? roll(ga, gb, u, 1)
								: null;
	return made ?? roll(ga, gb, u, -1);
}

/** A value arriving on the screen: the old digits fade out as the chip flies in, the new ones glow in as it lands. */
export function arrive(a: Screen, b: Screen, u: number, land = 0.82): Cell[] {
	if (u >= 1) return still(b);
	if (u < land) {
		const fade = 1 - within(u, 0, 0.3);
		return fade > 0 ? still(a).map((c) => ({ ...c, alpha: fade * 0.9, glow: 0.8 })) : [];
	}
	const g = glowLevel(within(u, land, 1 - land));
	return still(b).map((c) => ({ ...c, alpha: within(u, land, 0.06), glow: g }));
}

/**
 * A press whose result has five digits, let go (line 118): the digit past the edge blinks red and drops
 * away, the screen blinks once, and the value it was checking comes back.
 */
export function spill(a: Screen, b: Screen, u: number): Cell[] {
	if (u >= 1) return still(b);
	if (u < 0.5) {
		const blink = u > 0.32 && u < 0.42 ? 0.25 : 1;
		return still(a).map((c) => (c.spill ? { ...c, dy: easeIn(within(u, 0.12, 0.38)) * 1.4, alpha: (1 - within(u, 0.2, 0.3)) * (Math.floor(u * 14) % 2 ? 0.55 : 1) } : { ...c, alpha: blink }));
	}
	const g = glowLevel(within(u, 0.5, 0.45));
	return still(b).map((c) => ({ ...c, glow: g, alpha: within(u, 0.5, 0.05) }));
}

/** A run of results flashing through the screen one after another (a sweep or a fan of keys), then `end`. */
export function flurry(results: readonly Screen[], end: Screen, u: number, until = 1): Cell[] {
	if (u >= until || !results.length) return still(end);
	const n = results.length;
	const f = (u / until) * n;
	const p = Math.min(n - 1, Math.floor(f));
	const local = f - p;
	return still(results[p]).map((c) => ({ ...c, glow: 0.9 + 0.3 * (1 - local) }));
}

/** Busy with a chunk: a dash runs across the cells, like a display counting. */
export function busy(u: number): Cell[] {
	const lit = Math.floor(u * 12) % CELLS;
	return Array.from({ length: CELLS }, (_, k) => cell(k, '-', { alpha: k === lit ? 1 : 0.35, glow: k === lit ? 1.1 : 0.6 }));
}

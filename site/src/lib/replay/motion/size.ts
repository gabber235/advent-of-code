/**
 * A size that glides to each new value instead of jumping: the pure part of `SizeTween` and `Grow`.
 * The size moves like a critically damped spring: it leaves at rest (no snap at the start), covers
 * most of the way early and settles softly, never past the target. A new target in the middle of a
 * move starts from the size and the speed shown at that moment, so the box neither jerks back nor
 * stalls; it just bends toward the new size. Everything is a closed form in time, so a frozen frame
 * and a playing frame at the same moment agree.
 */

export interface SizeMove {
	/** The size shown when this move started. */
	from: number;
	/** The size it is gliding to. */
	to: number;
	/** The speed it had when this move started, in px per ms (0 from rest). */
	v: number;
	/** When it started, in ms on any clock. */
	start: number;
	/** How long it takes to settle, in ms; 0 for a jump. */
	ms: number;
}

/**
 * How stiff the spring is for a move of `ms`: `SETTLE / ms`. At 10 the size is within a thousandth of
 * the distance at `ms`, so the end is invisible, and four fifths of the way is reached in a third of it.
 */
const SETTLE = 10;

/** A size standing still at `size`. */
export const stillSize = (size: number): SizeMove => ({ from: size, to: size, v: 0, start: 0, ms: 0 });

/** The size and speed `move` shows at `now`. */
export function sizeState(move: SizeMove, now: number): { size: number; v: number } {
	const u = now - move.start;
	if (move.ms <= 0 || u >= move.ms) return { size: move.to, v: 0 };
	if (u <= 0) return { size: move.from, v: move.v };
	const w = SETTLE / move.ms;
	const a = move.from - move.to;
	const b = move.v + w * a;
	const decay = Math.exp(-w * u);
	return { size: move.to + (a + b * u) * decay, v: (b - w * (a + b * u)) * decay };
}

/** The size `move` shows at `now`. */
export const sizeAt = (move: SizeMove, now: number): number => sizeState(move, now).size;

/**
 * The move to `to` starting at `now` from whatever size and speed `move` shows then. Under `reduced`
 * motion, or for a change under `min` px, it jumps.
 */
export function retargetSize(
	move: SizeMove,
	to: number,
	now: number,
	ms: number,
	{ reduced = false, min = 0.5 }: { reduced?: boolean; min?: number } = {}
): SizeMove {
	if (to === move.to) return move;
	const { size, v } = sizeState(move, now);
	if (reduced || ms <= 0 || (Math.abs(to - size) < min && Math.abs(v) < 1e-3)) return stillSize(to);
	return { from: size, to, v, start: now, ms };
}

/** Whether `move` is still gliding at `now`. */
export const sizeMoving = (move: SizeMove, now: number) => move.ms > 0 && (move.from !== move.to || move.v !== 0) && now - move.start < move.ms;

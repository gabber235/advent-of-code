/**
 * A size that glides to each new value instead of jumping: the pure part of `SizeTween` and `Grow`.
 * A move runs from the size shown at the moment the target changed, never from the last target, so a
 * change in the middle of a move carries on from where the box is and never jerks back.
 */
import { easeOut, type Ease } from './motion';

export interface SizeMove {
	/** The size shown when this move started. */
	from: number;
	/** The size it is gliding to. */
	to: number;
	/** When it started, in ms on any clock. */
	start: number;
	/** How long it takes, in ms; 0 for a jump. */
	ms: number;
}

/** A size standing still at `size`. */
export const stillSize = (size: number): SizeMove => ({
	from: size,
	to: size,
	start: 0,
	ms: 0
});

/** The size `move` shows at `now`. */
export function sizeAt(move: SizeMove, now: number, ease: Ease = easeOut): number {
	if (move.ms <= 0 || move.from === move.to) return move.to;
	const t = (now - move.start) / move.ms;
	if (t >= 1) return move.to;
	if (t <= 0) return move.from;
	return move.from + (move.to - move.from) * ease(t);
}

/**
 * The move to `to` starting at `now` from whatever `move` shows then. Under `reduced` motion, or for a
 * change under `min` px, it jumps.
 */
export function retargetSize(
	move: SizeMove,
	to: number,
	now: number,
	ms: number,
	{ reduced = false, min = 0.5, ease = easeOut }: { reduced?: boolean; min?: number; ease?: Ease } = {}
): SizeMove {
	if (to === move.to) return move;
	const from = sizeAt(move, now, ease);
	if (reduced || ms <= 0 || Math.abs(to - from) < min) return stillSize(to);
	return { from, to, start: now, ms };
}

/** Whether `move` is still gliding at `now`. */
export const sizeMoving = (move: SizeMove, now: number) => move.ms > 0 && move.from !== move.to && now - move.start < move.ms;

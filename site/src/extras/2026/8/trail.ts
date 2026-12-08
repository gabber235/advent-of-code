import type { StageStep } from '#lib/replay/stage/index.js';

/**
 * Where the pointer stands at a step and where it came from: the last position line 18 put it down
 * at, line 22 sent it back to, or line 19 found inside the seed. The ribbon moves it from `from` to `to`
 * over the move into the step that set `to`; on any other step it rests at `to`.
 */
export interface PointerAt {
	to: number;
	from: number | null;
	/** The step that set `to`, so the move plays only on that step. */
	at: number;
	/** The kind of move: put down from above (18), a hop back (22), or settling into the seed (19). */
	how: 18 | 22 | 19;
}

const P = new Set([18, 22, 19]);

/** One leg of the pointer's way: from a position (null: from above the tape) to the next, and how. */
export interface PointerLeg {
	from: number | null;
	to: number;
	how: 18 | 22 | 19;
}

/**
 * Every leg the pointer travels in the move from step `prev` to step `index`, in order, starting where
 * it stood at `prev`. One step is one leg (or none); a merged beat that plays several hops, or several
 * letters, is the chain of all of them, so the pointer rides each hop from where it stands and never
 * skips to the start of the last one. A line 22 hop is always a leg (the hop arcs pair with them one to
 * one); a put down or a landing on the spot it already stands is not.
 */
export function pointerLegs(steps: readonly StageStep[], prev: number, index: number): PointerLeg[] {
	const legs: PointerLeg[] = [];
	if (index <= prev) return legs;
	let at = prev >= 0 ? (pointerAt(steps, prev)?.to ?? null) : null;
	for (let i = Math.max(0, prev + 1); i <= Math.min(index, steps.length - 1); i++) {
		const s = steps[i];
		if (!P.has(s.line) || typeof s.data.p !== 'number') continue;
		if (s.line === 22 || s.data.p !== at) legs.push({ from: at, to: s.data.p, how: s.line as 18 | 22 | 19 });
		at = s.data.p;
	}
	return legs;
}

export function pointerAt(steps: readonly StageStep[], index: number): PointerAt | null {
	let found: PointerAt | null = null;
	for (let i = Math.min(index, steps.length - 1); i >= 0; i--) {
		const s = steps[i];
		if (!P.has(s.line) || typeof s.data.p !== 'number') continue;
		if (!found) found = { to: s.data.p, from: null, at: i, how: s.line as 18 | 22 | 19 };
		else {
			found.from = s.data.p;
			break;
		}
	}
	return found;
}

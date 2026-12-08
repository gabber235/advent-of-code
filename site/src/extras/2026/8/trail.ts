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

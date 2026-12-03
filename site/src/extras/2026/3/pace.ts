import type { PaceHints } from '#lib/replay/index.js';
import type { StageStep } from '#lib/replay/stage/stage.js';

/**
 * The day's pace for one run. A statement step takes a small part's 200 to 400 ms; the moments to
 * linger on hold longer: a square that closes, a sweep (as long as its swing needs), a tree's count
 * coming back, the sum. Only runs of sameness speed up: the letters of a parse, the trees `findAll`
 * lifts out, and the trees counted one step each at the end of a long example. Pegs driven one after
 * another never rush, so each can be followed. A run that plays both parts on one map (an example
 * both parts read, or the developer's input) is a little brisker, and its second parse, the same
 * letters again, plays fast. `pace.test.ts` holds every input to the minute.
 */
const isCount = (s: StageStep) => 'count' in s.data && 'startPoint' in s.data;
const rushes = (s: StageStep) => 'ch' in s.data || 'grid.findAll(Place.Tree)' in s.data || 'grid' in s.data || s.data.batch === true;

/** How long a sweep holds: long enough that its swing passes each square it tries at a readable pace. */
export function sweepHold(s: StageStep, brisk = false): number {
	const order = s.data.order;
	if (!Array.isArray(order)) return brisk ? 1500 : 1700;
	return Math.max(brisk ? 1000 : 1100, Math.min(2000, (brisk ? 420 : 500) + (brisk ? 75 : 90) * order.length));
}

export function paceOf(steps: readonly StageStep[]): PaceHints<StageStep> {
	const brisk = steps.some((s) => s.part === 1) && steps.some((s) => s.part === 2);
	const again = (s: StageStep) => brisk && s.part === 2 && ('ch' in s.data || 'grid.findAll(Place.Tree)' in s.data);
	return {
		base: brisk ? 280 : 340,
		min: 100,
		rush: 0.8,
		same: (a, b) => a.part === b.part && a.line === b.line && rushes(b),
		hold: (s) => {
			if (s.data.hit === true) return brisk ? 750 : 900;
			if ('sumOf { ... }' in s.data) return 2600;
			if ('sweep' in s.data && s.data.batch !== true) return sweepHold(s, brisk);
			if (isCount(s) && s.data.batch !== true) return brisk ? 600 : 700;
			return again(s) ? 100 : false;
		}
	};
}

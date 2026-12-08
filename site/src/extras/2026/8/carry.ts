import { easeInOut } from '#lib/replay/index.js';

/**
 * Carries a drawn pose on from what was on screen. Each move here is drawn from the pose the code held
 * at the step before (the copy aimed at, the pointer's position), which is where the last move would
 * have ended. At play speed the next step can arrive before that move finished on screen (a skimmed
 * move is a few frames long, its clock starts a frame late, and the regimes for skimmed, slow and merged
 * moves differ), and drawing the new move from the logical pose would snap. So on the first frame of a
 * move played forward this takes the gap between the pose last drawn and the pose the new move starts
 * from, and lets it go over the move: the move starts exactly where things stood and ends exactly where
 * the step puts them. After a jump, a step back or a still state (`t` already 1) there is no gap to carry.
 *
 * A pose is a flat list of numbers (positions, shares, opacities); entries are matched by index, and
 * one the last frame did not draw starts with no gap.
 */
export function carrier() {
	let shown: { index: number; pose: number[] } | null = null;
	let gap: { index: number; t0: number; d: number[] } | null = null;
	return (index: number, prev: number, t: number, pose: number[]): number[] => {
		if (!gap || gap.index !== index) {
			const from = shown && shown.index === prev && prev < index && t < 1 ? shown.pose : null;
			gap = { index, t0: t, d: pose.map((v, i) => (from && i < from.length ? from[i] - v : 0)) };
		}
		const g = gap;
		// The gap lets go eased in and out: the move it carries on was easing to its end, so it picks up
		// from that slow speed instead of setting off at full speed in its first frame.
		const u = g.t0 >= 1 || t >= 1 ? 1 : Math.max(0, Math.min(1, (t - g.t0) / (1 - g.t0)));
		const left = 1 - easeInOut(u);
		const out = left > 0 ? pose.map((v, i) => v + (g.d[i] ?? 0) * left) : pose;
		shown = { index, pose: out };
		return out;
	};
}

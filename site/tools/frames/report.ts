/**
 * What the frames tool reports about motion, as pure functions over sampled frames: elements that
 * vanish and return, jump in size, move too fast, or leave their box; and, under reduced motion,
 * whether the picture still changes.
 */

export interface Box {
	x: number;
	y: number;
	width: number;
	height: number;
}

/** One watched element in one frame. */
export interface Look {
	box: Box;
	/** Opacity times the opacity of every ancestor. */
	opacity: number;
	/** False under `visibility: hidden` or `display: none`. */
	visible: boolean;
	/** True when its back faces the viewer and its backface is hidden; null when that is unknown. */
	facingAway: boolean | null;
}

export interface Sample {
	/** Ms after the last action. */
	t: number;
	/** Every watched element by its label; null when it is not in the page. */
	looks: Record<string, Look | null>;
}

export interface Thresholds {
	/** The box elements should stay inside: the viewport or the `--within` element. */
	bounds: Box;
	/** Size change between neighbouring frames to report, as a share of the element's largest size. */
	jump: number;
	/** Speed of the box centre to report, in px per ms. */
	speed: number;
}

export type FindingKind = 'vanishes' | 'jumps' | 'fast' | 'leaves';

export interface Finding {
	kind: FindingKind;
	element: string;
	/** The frames it happens in. */
	times: number[];
	detail: string;
}

/** Why an element cannot be seen in a frame, or null when it can. */
export function hiddenBecause(look: Look | null): string | null {
	if (!look) return 'gone from the page';
	if (!look.visible) return 'visibility hidden';
	if (look.box.width < 0.5 || look.box.height < 0.5) return 'zero size';
	if (look.opacity < 0.01) return 'opacity 0';
	if (look.facingAway) return 'backface turned away';
	return null;
}

/** Runs of consecutive indices where `test` holds. */
function runs(length: number, test: (i: number) => boolean): [number, number][] {
	const found: [number, number][] = [];
	let start = -1;
	for (let i = 0; i <= length; i++) {
		const on = i < length && test(i);
		if (on && start === -1) start = i;
		if (!on && start !== -1) {
			found.push([start, i - 1]);
			start = -1;
		}
	}
	return found;
}

const inside = (box: Box, bounds: Box, slack = 1) =>
	box.x >= bounds.x - slack &&
	box.y >= bounds.y - slack &&
	box.x + box.width <= bounds.x + bounds.width + slack &&
	box.y + box.height <= bounds.y + bounds.height + slack;

const centre = (box: Box) => [box.x + box.width / 2, box.y + box.height / 2] as const;

/** Changes under this many px are never a jump, so small marks do not flicker the report. */
const JUMP_PX = 4;

/** The biggest change of width or height, relative to the largest that side gets over the run. */
function sizeChange(a: Box, b: Box, largest: Box): number {
	const change = (p: number, q: number, most: number) => {
		const d = Math.abs(p - q);
		return d < JUMP_PX ? 0 : d / Math.max(1, most);
	};
	return Math.max(change(a.width, b.width, largest.width), change(a.height, b.height, largest.height));
}

const most = (reasons: string[]) => {
	const count = new Map<string, number>();
	for (const reason of reasons) count.set(reason, (count.get(reason) ?? 0) + 1);
	return [...count].sort((a, b) => b[1] - a[1])[0][0];
};

/** Every finding, in element order and then by time. */
export function analyse(samples: readonly Sample[], limits: Thresholds): Finding[] {
	const sorted = [...samples].sort((a, b) => a.t - b.t);
	const labels = [...new Set(sorted.flatMap((s) => Object.keys(s.looks)))];
	const findings: Finding[] = [];

	for (const element of labels) {
		const looks = sorted.map((s) => s.looks[element] ?? null);
		const reasons = looks.map(hiddenBecause);
		const shown = (i: number) => reasons[i] === null;
		const times = (from: number, to: number) => sorted.slice(from, to + 1).map((s) => s.t);

		// Hidden between two frames where it shows: a blink.
		for (const [from, to] of runs(looks.length, (i) => !shown(i))) {
			if (from === 0 || to === looks.length - 1) continue;
			findings.push({ kind: 'vanishes', element, times: times(from, to), detail: most(reasons.slice(from, to + 1) as string[]) });
		}

		// Pairs of neighbouring shown frames, judged by `test`; consecutive pairs make one finding.
		const pairs = (test: (a: Look, b: Look, dt: number) => number | null, kind: FindingKind, unit: (worst: number) => string) => {
			const values = looks.map((look, i) => {
				const prev = looks[i - 1];
				if (i === 0 || !shown(i) || !shown(i - 1) || !look || !prev) return null;
				return test(prev, look, sorted[i].t - sorted[i - 1].t);
			});
			for (const [from, to] of runs(values.length, (i) => values[i] !== null)) {
				const worst = Math.max(...(values.slice(from, to + 1) as number[]));
				findings.push({ kind, element, times: times(from - 1, to), detail: unit(worst) });
			}
		};
		const boxes = looks.filter((l, i) => l && shown(i)).map((l) => l!.box);
		const largest = { x: 0, y: 0, width: Math.max(0, ...boxes.map((b) => b.width)), height: Math.max(0, ...boxes.map((b) => b.height)) };
		pairs(
			(a, b) => {
				const change = sizeChange(a.box, b.box, largest);
				return change > limits.jump ? change : null;
			},
			'jumps',
			(worst) => `size changes by up to ${Math.round(worst * 100)}% of its largest between frames`
		);
		pairs(
			(a, b, dt) => {
				if (dt <= 0) return null;
				const [ax, ay] = centre(a.box);
				const [bx, by] = centre(b.box);
				const speed = Math.hypot(bx - ax, by - ay) / dt;
				return speed > limits.speed ? speed : null;
			},
			'fast',
			(worst) => `moves up to ${worst.toFixed(1)} px/ms`
		);

		// Outside the bounds after having been inside.
		const out = (i: number) => shown(i) && !inside(looks[i]!.box, limits.bounds);
		const firstIn = looks.findIndex((_, i) => shown(i) && !out(i));
		if (firstIn !== -1) {
			for (const [from, to] of runs(looks.length, (i) => i > firstIn && out(i))) {
				findings.push({ kind: 'leaves', element, times: times(from, to), detail: 'outside its box' });
			}
		}
	}
	return findings;
}

/** A label without the `#2` that tells elements of the same kind apart. */
export const kindOf = (label: string) => label.replace(/#\d+$/, '');

/**
 * Findings of one kind on elements with the same label (bars of one chart, flakes of one snowfall)
 * as one finding, so the report stays a few lines.
 */
export function grouped(findings: readonly Finding[]): Finding[] {
	const groups = new Map<string, Finding[]>();
	for (const finding of findings) {
		const key = `${finding.kind} ${kindOf(finding.element)}`;
		groups.set(key, [...(groups.get(key) ?? []), finding]);
	}
	return [...groups.values()].map((group) => {
		if (group.length === 1) return group[0];
		const elements = new Set(group.map((f) => f.element)).size;
		return {
			kind: group[0].kind,
			element: elements === 1 ? group[0].element : `${kindOf(group[0].element)} (${elements} elements)`,
			times: [...new Set(group.flatMap((f) => f.times))].sort((a, b) => a - b),
			detail: group[0].detail
		};
	});
}

/** `40, 80, 120 ms`, or `40 to 400 ms (10 frames)` for long runs. */
export function timeList(times: readonly number[]): string {
	const ms = times.map((t) => Math.round(t));
	if (ms.length > 5) return `${ms[0]} to ${ms.at(-1)} ms (${ms.length} frames)`;
	return `${ms.join(', ')} ms`;
}

export function findingLine(finding: Finding): string {
	return `${finding.kind.padEnd(8)} ${finding.element}: ${finding.detail}, at ${timeList(finding.times)}`;
}

/** One frame of a reduced motion pass: a digest of its picture. */
export interface Still {
	t: number;
	digest: string;
}

/**
 * The frames whose picture differs from the frame before, after the first `grace` ms (a click may
 * change the page once at once, as a state change without motion).
 */
export function stillMoving(frames: readonly Still[], grace = 150): number[] {
	const sorted = [...frames].sort((a, b) => a.t - b.t);
	return sorted.filter((frame, i) => i > 0 && frame.t > grace && frame.digest !== sorted[i - 1].digest).map((f) => f.t);
}

/** The last time the picture changed, from timestamps of changed frames: when the motion ended. */
export function motionEnds(changes: readonly number[]): number | null {
	const after = changes.filter((t) => t >= 0);
	return after.length ? Math.max(...after) : null;
}

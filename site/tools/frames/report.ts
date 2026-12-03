/**
 * Findings and the report text: each rule's id and severity, grouping the same finding on elements of
 * one kind, sorting by severity, and a capped text report. Also the reduced motion helpers.
 */

export interface Box {
	x: number;
	y: number;
	width: number;
	height: number;
}

export type Severity = 'error' | 'warn' | 'hint';

export type Rule =
	| 'jump'
	| 'jerk'
	| 'sparse'
	| 'hard-edge'
	| 'idle'
	| 'overlap'
	| 'cut'
	| 'small'
	| 'contrast'
	| 'overflow'
	| 'escape'
	| 'vanishes'
	| 'fast'
	| 'seek';

export interface Finding {
	rule: Rule;
	severity: Severity;
	element: string;
	/** The sample times it happens at, in ms. */
	times: number[];
	detail: string;
	/** Seen while the scope held still (`rest`), only while it moved (`during`), or both. */
	phase?: 'rest' | 'during' | 'both';
	/** How many findings this one stands for, after grouping. */
	count?: number;
}

export const SEVERITIES: Severity[] = ['error', 'warn', 'hint'];

/** A label without the `#2` that tells elements of the same kind apart. */
export const kindOf = (label: string) => label.replace(/#\d+$/, '');

const mergePhase = (a: Finding['phase'], b: Finding['phase']): Finding['phase'] => (!a ? b : !b ? a : a === b ? a : 'both');

/**
 * Findings of one rule and severity on elements with the same label (bars of one chart, flakes of one
 * snowfall) as one finding, so the report stays a few lines.
 */
export function grouped(findings: readonly Finding[]): Finding[] {
	const groups = new Map<string, Finding[]>();
	for (const finding of findings) {
		const key = `${finding.rule} ${finding.severity} ${kindOf(finding.element)}`;
		groups.set(key, [...(groups.get(key) ?? []), finding]);
	}
	return [...groups.values()].map((group) => {
		const count = group.reduce((n, f) => n + (f.count ?? 1), 0);
		if (group.length === 1) return group[0];
		const elements = new Set(group.map((f) => f.element)).size;
		return {
			rule: group[0].rule,
			severity: group[0].severity,
			element: elements === 1 ? group[0].element : `${kindOf(group[0].element)} (${elements} elements)`,
			times: [...new Set(group.flatMap((f) => f.times))].sort((a, b) => a - b),
			detail: group[0].detail,
			phase: group.reduce<Finding['phase']>((p, f) => mergePhase(p, f.phase), undefined),
			count
		};
	});
}

/** Most severe first, then the most frequent, then by rule. */
export function sorted(findings: readonly Finding[]): Finding[] {
	return [...findings].sort(
		(a, b) => SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity) || b.times.length - a.times.length || a.rule.localeCompare(b.rule)
	);
}

/** `40, 80, 120 ms`, or `40 to 400 ms (10 frames)` for long runs. */
export function timeList(times: readonly number[]): string {
	const ms = times.map((t) => Math.round(t));
	if (ms.length > 5) return `${ms[0]} to ${ms.at(-1)} ms (${ms.length} frames)`;
	return `${ms.join(', ')} ms`;
}

export function findingLine(f: Finding): string {
	const phase = f.phase === 'rest' ? ', at rest' : f.phase === 'during' ? ', during motion' : f.phase === 'both' ? ', at rest and during motion' : '';
	return `${f.severity.padEnd(5)} ${f.rule.padEnd(9)} ${f.element}: ${f.detail}, at ${timeList(f.times)}${phase}`;
}

/** The report lines of findings: grouped, sorted, at most `cap`, then a line counting the rest. */
export function findingLines(findings: readonly Finding[], cap = 12): string[] {
	const all = sorted(grouped(findings));
	const lines = all.slice(0, cap).map(findingLine);
	if (all.length > cap) {
		const rest = all.slice(cap);
		const by = SEVERITIES.map((s) => [s, rest.filter((f) => f.severity === s).length] as const).filter(([, n]) => n);
		lines.push(`… ${rest.length} more (${by.map(([s, n]) => `${n} ${s}`).join(', ')}) in report.json`);
	}
	return lines;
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
	const ordered = [...frames].sort((a, b) => a.t - b.t);
	return ordered.filter((frame, i) => i > 0 && frame.t > grace && frame.digest !== ordered[i - 1].digest).map((f) => f.t);
}

/** The last time the picture changed, from timestamps of changed frames: when the motion ended. */
export function motionEnds(changes: readonly number[]): number | null {
	const after = changes.filter((t) => t >= 0);
	return after.length ? Math.max(...after) : null;
}

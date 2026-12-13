/**
 * The lint rules, as pure functions over what the probe and the pictures measured. Motion rules
 * (`jump`, `jerk`, `vanishes`, `fast`) read the dense samples of every frame; layout rules (`overlap`,
 * `cut`, `small`, `contrast`, `overflow`, `escape`, `idle`) read the full samples at picture times;
 * picture rules (`sparse`, `hard-edge`, `seek`) read numbers measured from the pictures (pixels.ts).
 */
import type { Full, Node, Rect4 } from './probe.ts';
import { kindOf, type Finding, type Severity } from './report.ts';

export interface Sample {
	/** Ms after the last action. */
	t: number;
	nodes: Record<string, Node>;
}

export interface Detail extends Sample {
	full: Record<string, Full>;
	/** The default region at this picture (the scope or `--within` box), when it moves. */
	region?: Rect4 | null;
}

/** One scope (the crop, or one kit demo) over a run. */
export interface Track {
	samples: Sample[];
	details: Detail[];
	/** Each label's nearest measured ancestor. */
	parents: Record<string, string | null>;
	/** The box elements stay inside unless `data-in` names another: the `--within` element or the crop. */
	region: Rect4 | null;
}

export interface Limits {
	/** A box change of at least this many px in one frame can be a jump. */
	jump: number;
	/** Speed to report, in px per ms. */
	speed: number;
}

export const LIMITS: Limits = { jump: 3, speed: 3 };

const area = (r: Rect4) => Math.max(0, r[2]) * Math.max(0, r[3]);
const meet = (a: Rect4, b: Rect4): Rect4 | null => {
	const x = Math.max(a[0], b[0]);
	const y = Math.max(a[1], b[1]);
	const w = Math.min(a[0] + a[2], b[0] + b[2]) - x;
	const h = Math.min(a[1] + a[3], b[1] + b[3]) - y;
	return w > 0 && h > 0 ? [x, y, w, h] : null;
};
const visible = (n: Node | undefined): n is Node => !!n && n.v === 1 && n.o > 0.01 && !n.f && !n.c && n.b[2] >= 0.5 && n.b[3] >= 0.5;
const round = (v: number) => Math.round(v * 10) / 10;
const median = (values: number[]) => {
	const s = [...values].sort((a, b) => a - b);
	return s.length ? s[Math.floor(s.length / 2)] : 0;
};

/** Ancestors of a label, nearest first. */
function ancestors(label: string, parents: Record<string, string | null>): string[] {
	const out: string[] = [];
	for (let p = parents[label]; p && out.length < 64; p = parents[p]) out.push(p);
	return out;
}

/** Why an element cannot be seen, or null when it can. */
export function hiddenBecause(n: Node | undefined): string | null {
	if (!n) return 'gone from the page';
	if (n.v === 0) return 'display none or visibility hidden';
	if (n.b[2] < 0.5 || n.b[3] < 0.5) return 'zero size';
	if (n.o < 0.01) return 'opacity 0';
	if (n.f) return 'backface turned away';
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

const DIMS = ['x', 'y', 'width', 'height'] as const;

interface Step {
	i: number;
	dims: { dim: (typeof DIMS)[number]; from: number; to: number }[];
	/** A change a viewer does not see as a box snapping: its text changed, or it paints nothing itself. */
	quiet: boolean;
}

/** The tag a label starts with: `polygon` of `polygon.top#3`. */
const tagOf = (label: string) => label.split(/[.#]/)[0];

const sized = (s: Step) => s.dims.some((d) => d.dim === 'width' || d.dim === 'height');

/**
 * Frames where an element's step is not a motion a viewer sees, per label: it was nearly transparent
 * on one side of the step, or it took the place another element with the same tag held the frame
 * before (a list keyed by index, reordered: the picture did not change, the elements swapped roles,
 * and often classes, as the faces of a voxel scene sorted by depth do).
 */
export function unseenSteps(samples: readonly Sample[]): Map<string, Set<number>> {
	const out = new Map<string, Set<number>>();
	const mark = (label: string, i: number) => (out.get(label) ?? out.set(label, new Set()).get(label)!).add(i);
	for (let i = 1; i < samples.length; i++)
		for (const [label, n] of Object.entries(samples[i].nodes)) {
			const p = samples[i - 1].nodes[label];
			if (!visible(n) || !visible(p)) continue;
			if (Math.min(n.o, p.o) < 0.1) mark(label, i);
			else if (gap(n.b, p.b) >= 2 && heldBy(samples, i, label, n.b, gap(n.b, p.b))) mark(label, i);
		}
	return out;
}

const gap = (a: Rect4, b: Rect4) => Math.max(...a.map((v, k) => Math.abs(v - b[k])));

/**
 * Whether another element with the same tag and paint as `label` was at `box` in sample `i - 1`
 * (within a quarter of `own`, how far `label` itself moved), or had the same size and was well within
 * `own` of it (a falling face handed on as it falls): `label` took over what that element drew (a
 * list keyed by index). Two elements that look different swapping places in one frame stay a jump.
 */
function heldBy(samples: readonly Sample[], i: number, label: string, box: Rect4, own: number): boolean {
	const tag = tagOf(label);
	const paint = samples[i].nodes[label]?.p;
	for (const [other, o] of Object.entries(samples[i - 1].nodes)) {
		if (other === label || tagOf(other) !== tag || !visible(o)) continue;
		if (paint !== undefined && o.p !== undefined && paint !== o.p) continue;
		const d = gap(box, o.b);
		if (d <= Math.max(1, 0.25 * own)) return true;
		const sameSize = Math.abs(box[2] - o.b[2]) <= Math.max(1, 0.05 * box[2]) && Math.abs(box[3] - o.b[3]) <= Math.max(1, 0.05 * box[3]);
		if (sameSize && d < 0.75 * own) return true;
	}
	return false;
}

/**
 * `jump` and `jerk`. A jump is a change of at least `limits.jump` px in one frame with almost no change
 * in the frames on either side, while no animation of position or size runs on the element or an
 * ancestor: content snapping to its new size. A size jump is an error; a place jump is a warning, and
 * is left out when it comes from an ancestor's jump or a size jump elsewhere in the same frame. Jumps
 * inside an ancestor that jumps in the same frame fold into the ancestor's finding.
 *
 * A place jump is only reported on an element that glides along that axis elsewhere in the run: one
 * that only ever moves in jumps (a text cursor, a pixel sprite) steps by design.
 *
 * Only what a viewer sees counts: a size jump on an element that paints nothing itself (a group, a
 * wrapper the content sets the size of) or whose text changed in that frame (a digit, a line of an
 * ASCII scene) is not reported, though what moves beside it because of it still folds into it. Steps
 * taken nearly transparent, or onto the place another element of its kind just held, are not motion.
 *
 * A jerk is a stutter in a moving box: it reverses at speed and turns back again within two frames,
 * goes back in a frame or two before it moves on (snap, then animate from the old place), or takes one
 * step more than three times the speed of the frames on either side. One deliberate turn (a squeeze
 * that opens again, a wind up before a swing, a bounce) moves for several frames each way and is fine.
 */
export function motionFindings(track: Track, limits: Limits = LIMITS): Finding[] {
	const samples = [...track.samples].sort((a, b) => a.t - b.t);
	const labels = [...new Set(samples.flatMap((s) => Object.keys(s.nodes)))];
	const findings: Finding[] = [];
	const steps = new Map<string, Step[]>();
	/** Per label, the dimensions it glides along somewhere in the run. */
	const glides = new Map<string, Set<string>>();
	const unseen = unseenSteps(samples);
	const EPS = 0.25;

	for (const label of labels) {
		const nodes = samples.map((s) => s.nodes[label]);
		const skip = unseen.get(label);
		// Place is measured from the nearest measured ancestor, so a child does not repeat its parent's
		// moves (the parent has its own finding); size is its own. An SVG group is no such ancestor: its
		// box is the union of its children, so it moves whenever a sibling grows or shrinks (a frame
		// swinging past a still mark), not when the mark moves. Its own transform still moves the child.
		const up = ancestors(label, track.parents).filter((a) => tagOf(a) !== 'g');
		const origin = samples.map((s) => {
			const parent = up.map((a) => s.nodes[a]).find(Boolean);
			return parent ? [parent.b[0], parent.b[1]] : [0, 0];
		});
		const value = (i: number, dim: (typeof DIMS)[number]) => {
			const b = nodes[i]!.b;
			return dim === 'x' ? b[0] - origin[i][0] : dim === 'y' ? b[1] - origin[i][1] : dim === 'width' ? b[2] : b[3];
		};
		const ok = (i: number) => i >= 0 && i < nodes.length && visible(nodes[i]);
		// A step where its text changed is the text changing (a digit, a line of an ASCII scene), and so
		// is one where it gained or lost its text (a run of an ASCII scene's row holding glyphs, then none).
		const swapped = (i: number) => (nodes[i]!.x !== undefined || nodes[i - 1]!.x !== undefined) && nodes[i]!.x !== nodes[i - 1]!.x;
		const pair = (i: number) => ok(i) && ok(i - 1) && !skip?.has(i);
		const moves = (i: number) => pair(i) && !swapped(i);
		const speed = (i: number, dim: (typeof DIMS)[number]) => (i < nodes.length && pair(i) ? Math.abs(delta(i, dim)) / Math.max(1, samples[i].t - samples[i - 1].t) : 0);
		const delta = (i: number, dim: (typeof DIMS)[number]) => (pair(i) ? value(i, dim) - value(i - 1, dim) : 0);

		// Jumps. An SVG group's box is the union of its children, no place of its own: its children,
		// measured past it, report their own jumps (a group's transform moves them too).
		const found: Step[] = [];
		const group = tagOf(label) === 'g';
		for (let i = 1; !group && i < nodes.length; i++) {
			// Both sides known: the first step after it appears (a burst swelling from nothing) or the last
			// before it goes has nothing to compare with.
			if (!pair(i) || !pair(i - 1) || !pair(i + 1) || nodes[i]!.a || nodes[i - 1]!.a) continue;
			const dims: Step['dims'] = [];
			for (const dim of DIMS) {
				if (Math.abs(delta(i, dim)) < limits.jump) continue;
				// By speed, not px: a frame the machine drew late holds more of a smooth move.
				const v = speed(i, dim);
				if (speed(i - 1, dim) <= 0.25 * v && speed(i + 1, dim) <= 0.25 * v) dims.push({ dim, from: value(i - 1, dim), to: value(i, dim) });
			}
			if (!dims.length) continue;
			const step: Step = { i, dims, quiet: false };
			step.quiet = swapped(i) || (sized(step) && !nodes[i]!.d && nodes[i]!.x === undefined);
			found.push(step);
		}
		if (found.length) steps.set(label, found);
		// Glides: three frames running of small steps. Something that only ever moves in jumps (a text
		// cursor hopping cell to cell, a pixel sprite) moves in steps by design.
		glides.set(label, new Set(DIMS.filter((dim) => runs(nodes.length, (i) => moves(i) && Math.abs(delta(i, dim)) > EPS && Math.abs(delta(i, dim)) < limits.jump).some(([a, b]) => b - a >= 2))));

		// Jerks, per dimension, inside runs of frames where it keeps changing. Only for what paints itself
		// (a group's box turns with its content), and for a line or path only while it keeps its size:
		// a shape whose outline changes (a curve between two moving ends) has a box that is no position.
		const jerks: { t: number; what: string }[] = [];
		const drawn = nodes.some((n) => n?.d || n?.x !== undefined);
		const outline = /^(path|line|polyline|polygon)$/.test(tagOf(label));
		for (const dim of drawn ? DIMS : []) {
			const moving = runs(nodes.length, (i) => moves(i) && Math.abs(delta(i, dim)) > EPS);
			for (const [from, to] of moving) {
				if (to - from < 2) continue;
				if (outline && [...Array(to - from + 1).keys()].some((k) => Math.abs(delta(from + k, 'width')) > EPS || Math.abs(delta(from + k, 'height')) > EPS)) continue;
				const v = (i: number) => delta(i, dim) / Math.max(1, samples[i].t - samples[i - 1].t);
				const sign = (i: number) => (i >= from && i <= to ? Math.sign(delta(i, dim)) : 0);
				const net = value(to, dim) - value(from - 1, dim);
				// Back before forward, in a frame or two: a snap, then the move from the old place.
				let back = 0;
				let backFrames = 0;
				for (let i = from; i <= to && sign(i) === -Math.sign(net); i++) {
					back += Math.abs(delta(i, dim));
					backFrames++;
				}
				if (Math.abs(net) >= 4 && backFrames <= 2 && back >= Math.max(2, 0.08 * Math.abs(net))) {
					jerks.push({ t: samples[from].t, what: `${dim} goes back ${round(back)} px in ${backFrames === 1 ? 'one frame' : 'two frames'} before moving ${round(Math.abs(net))} px` });
					continue;
				}
				for (let i = from + 1; i <= to; i++) {
					const a = v(i - 1);
					const b = v(i);
					// A stutter: a turn at speed, then back again within two frames.
					const turns = sign(i - 1) === -sign(i) && sign(i) !== 0;
					const back = turns && (sign(i + 1) === sign(i - 1) || (sign(i + 1) === sign(i) && sign(i + 2) === sign(i - 1)));
					// A leg many times its neighbours is a wrap or a teleport (a rolling digit strip starting
					// over), not a stutter.
					const teleport = Math.abs(delta(i, dim)) > 4 * Math.max(Math.abs(delta(i - 1, dim)), Math.abs(delta(i + 1, dim)), 1);
					if (back && !teleport && Math.min(Math.abs(a), Math.abs(b)) >= 0.12 && Math.min(Math.abs(delta(i - 1, dim)), Math.abs(delta(i, dim))) >= 2) {
						jerks.push({ t: samples[i].t, what: `${dim} stutters (${round(delta(i - 1, dim))}, ${round(delta(i, dim))}, ${round(delta(i + 1, dim))} px in three frames)` });
						break;
					}
					// One uneven step inside the motion.
					const px = Math.abs(delta(i, dim));
					const around = Math.max(Math.abs(delta(i - 1, dim)), Math.abs(delta(i + 1, dim)));
					// A step many times its neighbours is a teleport (a respawn), the jump rule's business.
					// It goes the way the move goes: one against it is a wrap (a strip starting over).
					if (i < to && sign(i) === sign(i - 1) && px >= limits.jump && px <= 8 * Math.max(around, 1) && Math.abs(b) > 3 * Math.max(Math.abs(a), Math.abs(v(i + 1))) && px > 2 * around) {
						jerks.push({ t: samples[i].t, what: `${dim} steps ${round(delta(i, dim))} px in one frame between steps of ${round(delta(i - 1, dim))} and ${round(delta(i + 1, dim))}` });
						break;
					}
				}
			}
		}
		if (jerks.length) {
			// Something that moves in most frames (a particle, a following camera) jitters; a jerk in a
			// change from rest is what a viewer sees as broken.
			let pairs = 0;
			let moving = 0;
			for (let i = 1; i < nodes.length; i++)
				if (pair(i)) {
					pairs++;
					if (DIMS.some((d) => Math.abs(delta(i, d)) > EPS)) moving++;
				}
			const ambient = pairs > 0 && moving / pairs > 0.6;
			findings.push({ rule: 'jerk', severity: ambient ? 'warn' : 'error', element: label, times: [...new Set(jerks.map((j) => j.t))], detail: `${ambient ? 'jitters while it keeps moving: ' : ''}${jerks[0].what}`, count: jerks.length });
		}

		// Blinks: a drawn element hidden between two frames where it shows, and gone or back at once on
		// one side (a fade or a shrink to nothing and back is not a blink; a group is as visible as what
		// it holds, which has its own finding; a cursor blinking on a beat blinks on purpose).
		const reasons = nodes.map((n) => (drawn ? hiddenBecause(n) : null));
		const areas = nodes.map((n) => (n && !hiddenBecause(n) ? area(n.b) : 0)).filter((a) => a > 0);
		const typical = median(areas);
		const sudden = (n: Node | undefined) => !!n && n.o >= 0.3 && area(n.b) >= 0.25 * typical;
		// Gone where another element of its kind goes on, or back where one just was, is a list keyed by
		// index handing a thing from one element to the next, not a blink.
		const handed = (i: number, box: Rect4) => heldBy(samples, i, label, box, Math.max(box[2], box[3], 4));
		const hidden = runs(nodes.length, (i) => reasons[i] !== null).filter(([from, to]) => from > 0 && to < nodes.length - 1);
		// Blinking on a beat (three blinks or more, as long and as far apart each time) is a cursor
		// blinking on purpose.
		const span = (a: number, b: number) => samples[b].t - samples[a].t;
		const steady = (values: number[]) => values.length > 0 && Math.max(...values) <= 1.3 * Math.min(...values) + 20;
		const beat = hidden.length >= 3 && steady(hidden.map(([a, b]) => span(a - 1, b + 1))) && steady(hidden.slice(1).map(([a], k) => span(hidden[k][0], a)));
		for (const [from, to] of beat ? [] : hidden) {
			const gone = sudden(nodes[from - 1]) && !handed(from + 1, nodes[from - 1]!.b);
			const back = sudden(nodes[to + 1]) && !handed(to + 1, nodes[to + 1]!.b);
			if (!gone && !back) continue;
			const most = [...reasons.slice(from, to + 1)].sort().at(-1)!;
			findings.push({ rule: 'vanishes', severity: 'warn', element: label, times: samples.slice(from, to + 1).map((s) => s.t), detail: most });
		}

		// Fast moves of the box centre, over two frames or more (one step is a jump or a teleport). Not
		// for an SVG group: its centre runs off as children join its box; its children report their own.
		const speeds = nodes.map((_, i) => {
			if (group || !moves(i) || found.some((s) => s.i === i)) return 0;
			const dt = samples[i].t - samples[i - 1].t;
			if (dt <= 0) return 0;
			const [a, b] = [nodes[i - 1]!.b, nodes[i]!.b];
			return Math.hypot(b[0] + b[2] / 2 - a[0] - a[2] / 2, b[1] + b[3] / 2 - a[1] - a[3] / 2) / dt;
		});
		const fast = speeds.flatMap((sp, i) => (sp > limits.speed && (speeds[i - 1] > limits.speed || speeds[i + 1] > limits.speed) ? [i] : []));
		if (fast.length) findings.push({ rule: 'fast', severity: 'warn', element: label, times: fast.map((i) => samples[i].t), detail: `moves up to ${Math.max(...fast.map((i) => speeds[i])).toFixed(1)} px/ms` });
	}

	// A child moving with its parent repeats the parent's finding: fold it into the parent's.
	const folded = foldIntoAncestors(findings, track.parents);
	findings.length = 0;
	findings.push(...folded);

	// Jumps, with the ones that follow from another jump folded in.
	const at = new Map<number, Map<string, Step>>();
	for (const [label, list] of steps) for (const step of list) (at.get(step.i) ?? at.set(step.i, new Map()).get(step.i)!).set(label, step);
	const kept = new Map<string, { steps: Step[]; folded: number }>();
	for (const [, here] of at) {
		const resizer = [...here.entries()].find(([, s]) => sized(s))?.[0] ?? null;
		for (const [label, step] of here) {
			// A size jump only folds into an ancestor's size jump; a place jump into any ancestor's jump.
			const owner = ancestors(label, track.parents).filter((a) => here.has(a) && (!sized(step) || sized(here.get(a)!))).at(-1) ?? null;
			const into = owner ?? (!sized(step) && resizer ? resizer : null);
			const entry = kept.get(into ?? label) ?? { steps: [], folded: 0 };
			if (into) entry.folded++;
			else entry.steps.push(step);
			kept.set(into ?? label, entry);
		}
	}
	for (const [label, { steps: all, folded }] of kept) {
		// What a viewer does not see is a cause only: what it moved folds into it, and nothing is said.
		const smooth = glides.get(label);
		// An outline (a line, a path) that only ever changes shape in one go is drawn in steps: a step
		// chart taking its next value, a strike drawn stroke by stroke.
		const outline = /^(path|line|polyline|polygon)$/.test(tagOf(label));
		const list = all.filter((s) => !s.quiet && ((sized(s) && !outline) || s.dims.some((d) => smooth?.has(d.dim))));
		if (!list.length) continue;
		const big = list.filter(sized);
		const severity: Severity = big.length ? 'error' : 'warn';
		const shown = (big.length ? big : list).sort((a, b) => b.dims.length - a.dims.length)[0];
		const order = (d: Step['dims'][number]) => (d.dim === 'width' || d.dim === 'height' ? 0 : 1);
		const parts = [...shown.dims].sort((a, b) => order(a) - order(b)).slice(0, 2).map((d) => `${d.dim} ${round(d.from)} → ${round(d.to)}`);
		const what = big.length ? 'size' : 'place';
		const also = folded ? ` (with ${folded} inside or beside it)` : '';
		findings.push({ rule: 'jump', severity, element: label, times: (big.length ? big : list).map((s) => samples[s.i].t), detail: `${what} changes in one frame, nothing animates it: ${parts.join(', ')} px${also}` });
	}
	return findings;
}

/**
 * Drops a finding when an ancestor has a finding of the same rule at one of the same times, and counts
 * it on the ancestor's instead: the digits of a rolling strip move because the strip does.
 */
export function foldIntoAncestors(findings: readonly Finding[], parents: Record<string, string | null>): Finding[] {
	const byRule = new Map<string, Map<string, Finding>>();
	for (const f of findings) (byRule.get(f.rule) ?? byRule.set(f.rule, new Map()).get(f.rule)!).set(f.element, { ...f });
	const out: Finding[] = [];
	for (const [, list] of byRule) {
		for (const f of list.values()) {
			const times = new Set(f.times);
			const owner = ancestors(f.element, parents)
				.filter((a) => list.get(a)?.times.some((t) => times.has(t)))
				.at(-1);
			if (owner) {
				const o = list.get(owner)!;
				o.count = (o.count ?? 1) + (f.count ?? 1);
			}
		}
		for (const f of list.values()) {
			const times = new Set(f.times);
			if (!ancestors(f.element, parents).some((a) => list.get(a)?.times.some((t) => times.has(t)))) out.push(f);
		}
	}
	return out;
}

/** Each detail sample: did nothing in the scope move since the one before? */
function stillness(details: readonly Detail[]): boolean[] {
	return details.map((d, i) => {
		if (i === 0) return false;
		const prev = details[i - 1].nodes;
		for (const [label, n] of Object.entries(d.nodes)) {
			const p = prev[label];
			if (!p || p.o.toFixed(2) !== n.o.toFixed(2) || n.b.some((v, k) => Math.abs(v - p.b[k]) > 0.25)) return false;
		}
		return true;
	});
}

/**
 * Layout findings over the full samples: overlap, cut, small, contrast, overflow, escape, idle. Text
 * with no letter or digit (the strokes of an ASCII scene) is drawing and is not held to `small` or
 * `contrast`; contrast is measured where the text is at its fullest opacity, and size where it is
 * largest.
 */
export function layoutFindings(track: Track): Finding[] {
	const details = [...track.details].sort((a, b) => a.t - b.t);
	const still = stillness(details);
	type Hit = { t: number; still: boolean; detail: string };
	const hits = new Map<string, { rule: Finding['rule']; severity: Severity; element: string; list: Hit[]; min: number }>();
	const hit = (rule: Finding['rule'], severity: Severity, element: string, i: number, detail: string) => {
		const key = `${rule} ${element}`;
		const entry = hits.get(key) ?? { rule, severity, element, list: [], min: 1 };
		entry.list.push({ t: details[i].t, still: still[i], detail });
		hits.set(key, entry);
		return entry;
	};

	// Elements seen inside the default region at some picture: only those can escape it, so a panel
	// title drawn on the panel's border does not.
	const wasInside = new Set<string>();
	const regionAt = (d: Detail) => d.region ?? track.region;
	for (const d of details) {
		const r = regionAt(d);
		if (r)
			for (const [label, f] of Object.entries(d.full)) {
				const c = f.clip;
				if (c && c[0] >= r[0] - 2 && c[1] >= r[1] - 2 && c[0] + c[2] <= r[0] + r[2] + 2 && c[1] + c[3] <= r[1] + r[3] + 2) wasInside.add(label);
			}
	}

	// Each element's highest opacity over the run.
	const fullest = new Map<string, number>();
	for (const d of details) for (const [label, n] of Object.entries(d.nodes)) fullest.set(label, Math.max(fullest.get(label) ?? 0, n.o));
	// And its largest drawn font size.
	const largest = new Map<string, number>();
	for (const d of details) for (const [label, f] of Object.entries(d.full)) if (f.text) largest.set(label, Math.max(largest.get(label) ?? 0, f.text.fs));

	details.forEach((d, i) => {
		const texts: { label: string; r: Rect4 }[] = [];
		const regions = new Map<string, Rect4>();
		for (const [label, f] of Object.entries(d.full)) if (f.region && d.nodes[label]) regions.set(f.region, d.nodes[label].b);

		for (const [label, f] of Object.entries(d.full)) {
			const n = d.nodes[label];
			if (!visible(n)) continue;
			// escape: what can be seen of it lies outside its region.
			const region = f.in ? regions.get(f.in) : wasInside.has(label) ? regionAt(d) : null;
			if (region && f.clip) {
				const c = f.clip;
				const out = Math.max(region[0] - c[0], region[1] - c[1], c[0] + c[2] - region[0] - region[2], c[1] + c[3] - region[1] - region[3]);
				if (out > 2) hit('escape', 'warn', label, i, `${Math.round(out)} px outside ${f.in ? `region "${f.in}"` : 'its box'}`);
			}
			if (f.over) {
				const [dx, dy] = f.over;
				hit('overflow', 'warn', label, i, `content ${dx > 2 ? `${dx} px wider` : ''}${dx > 2 && dy > 2 ? ' and ' : ''}${dy > 2 ? `${dy} px taller` : ''} than its box`).min = 2;
			}
			if (!f.text || n.o < 0.1) continue;
			const t = f.text;
			const shownPart = meet(t.r, f.clip ?? [0, 0, 0, 0]);
			const share = area(t.r) ? (shownPart ? area(shownPart) : 0) / area(t.r) : 1;
			// Visibly cut: a sliver at a window's edge or a trimmed line box (the glyphs sit inside it) is not.
			if (share >= 0.15 && share <= 0.85) {
				const prev = details[i - 1]?.nodes[label];
				if (prev && prev.b.every((v, k) => Math.abs(v - n.b[k]) < 0.25)) hit('cut', 'error', label, i, `"${t.s}" shows ${Math.round(share * 100)}%`);
			}
			if (share < 0.5) continue;
			texts.push({ label, r: shownPart ?? t.r });
			// Text with no letter or digit is drawing (the strokes of an ASCII scene), not reading.
			if (!/[\p{L}\p{N}]/u.test(t.s)) continue;
			// Measured at its largest: text growing in or shrinking away is small on its way.
			if (t.fs < 10 && t.fs >= 0.95 * (largest.get(label) ?? 0)) hit('small', 'warn', label, i, `"${t.s}" is ${round(t.fs)} px`);
			// Measured at its fullest: text fading in or out is dim on its way.
			if (t.ratio < 3 && n.o >= 0.95 * (fullest.get(label) ?? 1)) hit('contrast', 'warn', label, i, `"${t.s}" is ${t.ratio.toFixed(1)}:1`).min = 2;
		}
		// overlap: two texts, neither inside the other, covering a fifth of the smaller. Not while one
		// fades in as the other fades out (a crossfade from one picture to the next, such as a replay
		// folding over cut rounds): one of them is on its way out. A text new in this picture counts as
		// fading in from nothing.
		const before = details[i - 1]?.nodes;
		const fadeOf = (label: string) => (before ? d.nodes[label].o - (visible(before[label]) ? before[label].o : 0) : 0);
		for (let a = 0; a < texts.length; a++)
			for (let b = a + 1; b < texts.length; b++) {
				const both = meet(texts[a].r, texts[b].r);
				if (!both || area(both) < 0.2 * Math.min(area(texts[a].r), area(texts[b].r))) continue;
				const la = texts[a].label;
				const lb = texts[b].label;
				if (ancestors(la, track.parents).includes(lb) || ancestors(lb, track.parents).includes(la)) continue;
				const [fa, fb] = [fadeOf(la), fadeOf(lb)];
				if (Math.min(Math.abs(fa), Math.abs(fb)) > 0.02 && Math.sign(fa) !== Math.sign(fb)) continue;
				hit('overlap', 'error', la, i, `covers ${lb}`);
			}
	});

	const findings: Finding[] = [];
	for (const { rule, severity, element, list, min } of hits.values()) {
		if (list.length < min) continue;
		const rest = list.some((h) => h.still);
		// Texts crossing on their way (labels gliding past each other) cover each other for a moment;
		// an overlap that stays is the problem: at rest, or in three pictures.
		if (rule === 'overlap' && !rest && list.length < 3) continue;
		const during = list.some((h) => !h.still);
		findings.push({ rule, severity, element, times: list.map((h) => h.t), detail: list[0].detail, phase: rest && during ? 'both' : rest ? 'rest' : 'during' });
	}
	return [...findings, ...idleFindings(details)];
}

/**
 * `idle`: a drawn element in a small set of peers (at most 12 of its kind, same tag and classes) whose
 * paint never changes over the run while at least twice as many of them change as hold still: the
 * third bar that never fills. A hint, since it may be on purpose.
 */
export function idleFindings(details: readonly Detail[]): Finding[] {
	if (details.length < 3) return [];
	// Changed: its paint differs between pictures, or it is missing from some (drawn, removed, redrawn).
	const changes = new Map<string, boolean>();
	const labels = new Set(details.flatMap((d) => Object.keys(d.full)));
	for (const label of labels) {
		const sigs = details.map((d) => (visible(d.nodes[label]) ? d.full[label]?.sig : undefined));
		if (sigs.every((s) => s === undefined)) continue;
		changes.set(label, sigs.some((s) => s === undefined) || new Set(sigs).size > 1);
	}
	const findings: Finding[] = [];
	for (const [label, changed] of changes) {
		if (changed) continue;
		const kin = [...changes].filter(([other]) => other !== label && kindOf(other) === kindOf(label));
		if (details.some((d) => !d.full[label]?.sig)) continue;
		// The odd one out: most of its kind change. Where many hold still (cells away from the action,
		// edges not on the path) holding still is what they do.
		// A small set of peers (the bars of a chart, a few gauges); in a big collection (cells, ticks,
		// regions) some holding still is what they do.
		const moved = kin.filter(([, c]) => c).length;
		const still = kin.length - moved + 1;
		if (kin.length + 1 <= 12 && moved > 0 && moved >= 2 * still)
			findings.push({ rule: 'idle', severity: 'hint', element: label, times: [details[0].t, details.at(-1)!.t], detail: `never changes while ${moved} of its kind move` });
	}
	return findings;
}

/** What pixels.ts measured on one picture. */
export interface PictureStat {
	t: number;
	/** `Ink.occupied`, `Ink.columns`, `Ink.rows`. */
	occupied: number;
	columns: number;
	rows: number;
	painted: number;
	/** Summed length of hard glow edges in px. */
	edges: number;
	/** The longest of them, in the picture's px, so a finding says where to look. */
	edge?: { x: number; y: number; length: number; vertical: boolean };
	digest: string;
	/** Share of pixels that changed since the picture before (the first has none). */
	changed?: number;
}


/**
 * `sparse` and `hard-edge`. Sparse: the paint fills under 6% of a 12 by 8 grid over the box (a few
 * marks in an empty box), or it is a thin column (at most 5 of 12 columns, at least 5 of 8 rows, under
 * 18% filled), both errors; under 12% filled is a warning, unless the paint spans the box's width
 * or height (a meter's one row). The picture never changing over a run that
 * should move, and a blank frame between painted ones, are errors. Hard edge: at least 40 px of hard glow edges in a frame.
 */
export function pictureFindings(stats: readonly PictureStat[], element: string, expectMotion = true): Finding[] {
	if (!stats.length) return [];
	const findings: Finding[] = [];
	const occupied = median(stats.map((s) => s.occupied));
	const columns = median(stats.map((s) => s.columns));
	const rows = median(stats.map((s) => s.rows));
	const all = stats.map((s) => s.t);
	const pct = (v: number) => `${Math.round(v * 100)}%`;
	if (occupied < 0.06) findings.push({ rule: 'sparse', severity: 'error', element, times: all, detail: `the paint fills ${pct(occupied)} of the box: a few marks in an empty box` });
	else if (columns <= 5 / 12 && rows >= 5 / 8 && occupied < 0.18)
		findings.push({ rule: 'sparse', severity: 'error', element, times: all, detail: `everything sits in a thin column, ${Math.round(columns * 12)} of 12 columns wide, of a much wider box` });
	// A strip across the whole box (a meter's one row) is a shape, not a few marks.
	else if (occupied < 0.12 && columns < 10 / 12 && rows < 7 / 8) findings.push({ rule: 'sparse', severity: 'warn', element, times: all, detail: `the paint fills only ${pct(occupied)} of the box` });
	// A blank frame between well painted ones; one inside a fade or a squeeze (a neighbour already
	// nearly empty) is the picture switching off on purpose.
	const full = median(stats.map((s) => s.painted));
	const blank = stats.filter((s, i) => s.painted === 0 && [stats[i - 1], stats[i + 1]].every((n) => !n || n.painted >= 0.25 * full)).map((s) => s.t);
	if (blank.length) findings.push({ rule: 'sparse', severity: 'error', element, times: blank, detail: 'blank frame' });
	if (expectMotion && stats.length > 2 && new Set(stats.map((s) => s.digest)).size === 1)
		findings.push({ rule: 'sparse', severity: 'error', element, times: all, detail: 'the picture never changes' });
	const edged = stats.filter((s) => s.edges >= 40);
	if (edged.length) {
		// Where: the longest edge of the frame with the most edge, in the picture's px.
		const worst = edged.reduce((a, b) => (b.edges > a.edges ? b : a));
		const e = worst.edge;
		const where = e ? `; longest at ${worst.t} ms: ${e.vertical ? 'vertical' : 'horizontal'}, ${e.length} px from x ${e.x} y ${e.y} of the picture` : '';
		findings.push({ rule: 'hard-edge', severity: 'error', element, times: edged.map((s) => s.t), detail: `a glow stops at a hard straight edge (up to ${worst.edges} px of edge in a frame${where})` });
	}
	return findings;
}

/** `seek`: frames where the frozen picture differs from the playing one by more than `limit` of the pixels (after the best shift of a few px). */
export function seekFindings(compared: readonly { t: number; diff: number }[], element: string, limit = 0.02): Finding[] {
	const off = compared.filter((c) => c.diff > limit);
	if (!off.length) return [];
	const worst = Math.max(...off.map((c) => c.diff));
	return [{ rule: 'seek', severity: 'error', element, times: off.map((c) => c.t), detail: `frozen differs from playing by up to ${(worst * 100).toFixed(1)}% of the pixels; a clock the freeze hook does not hold?` }];
}

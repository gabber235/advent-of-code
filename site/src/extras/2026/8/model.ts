import type { StageStep } from '#lib/replay/stage/index.js';

/**
 * Day 8's run read back from its steps: every letter `letterAt` traced, its hops back through the
 * copies, and the copy (`step`) each hop went through. The renderers draw from this, so seeking to any
 * step shows the same ribbon, lens and tray.
 */

/** One hop: `p` was in the copy `step` wrote (positions `la + 1` to `lb`), `offset` letters into it, and went back to `to`. */
export interface Hop {
	from: number;
	step: number;
	la: number;
	lb: number;
	offset: number | null;
	to: number | null;
}

/** One letter of a password: its slot `it`, its position, its hops, and where it landed in the seed. */
export interface Letter {
	part: number;
	it: number;
	pos: number;
	hops: Hop[];
	/** The seed cell it landed on (1 based), once line 19 found `p` inside the seed. */
	landed: number | null;
	/** Its letter, once line 24 read it; null on the developer's input (hidden), undefined before. */
	letter: string | null | undefined;
}

/** The pass the code built (line 32): its seed (null when hidden), its size, start and length. */
export interface PassData {
	seed: string | null;
	size: number;
	start: number;
	length: number;
}

const num = (v: unknown): number | null => (typeof v === 'number' ? v : null);

/** The `Pass` as of step `upto`: the last one line 32 built, or null before any. */
export function passAt(steps: readonly StageStep[], upto: number): PassData | null {
	for (let i = Math.min(upto, steps.length - 1); i >= 0; i--) {
		const s = steps[i];
		if (s.line === 32) {
			const d = s.data;
			return { seed: typeof d.seed === 'string' ? d.seed : null, size: num(d['seed.length']) ?? 0, start: num(d.start) ?? 0, length: num(d.length) ?? 0 };
		}
	}
	return null;
}

/** The seed's size, from the first parse step (known before line 32 builds the pass). */
export function seedSize(steps: readonly StageStep[]): number {
	for (const s of steps) if (typeof s.data['seed.length'] === 'number') return s.data['seed.length'];
	return 0;
}

/** The password's length, as the run's line 32 gives it. */
export function lengthOf(steps: readonly StageStep[]): number {
	for (const s of steps) if (s.line === 32 && typeof s.data.length === 'number') return s.data.length;
	return 0;
}

/** Every letter traced up to and including step `upto`, in order, each with the hops traced so far. */
export function lettersAt(steps: readonly StageStep[], upto: number): Letter[] {
	const out: Letter[] = [];
	let cur: Letter | null = null;
	const end = Math.min(upto, steps.length - 1);
	for (let i = 0; i <= end; i++) {
		const s = steps[i];
		const d = s.data;
		switch (s.line) {
			case 27:
				if (typeof d.it === 'number') {
					cur = { part: s.part, it: d.it, pos: num(d['start + shift + it']) ?? 0, hops: [], landed: null, letter: undefined };
					out.push(cur);
				}
				break;
			case 11:
				if (cur) cur.hops.push({ from: cur.hops.at(-1)?.to ?? cur.pos, step: num(d.step) ?? 0, la: num(d['lengthAfter(step - 1)']) ?? 0, lb: num(d['lengthAfter(step)']) ?? 0, offset: null, to: null });
				break;
			case 21:
				if (cur?.hops.length) cur.hops.at(-1)!.offset = num(d.offset);
				break;
			case 22:
				if (cur?.hops.length) cur.hops.at(-1)!.to = num(d.p);
				break;
			case 19:
				if (cur) cur.landed = num(d.p);
				break;
			case 24:
				if (cur) cur.letter = typeof d['seed[(p - 1).toInt()]'] === 'string' ? d['seed[(p - 1).toInt()]'] : null;
				break;
		}
	}
	return out;
}

/** The furthest position a part asks about, for the ribbon's scale. */
export function reachOf(steps: readonly StageStep[], part: number): number {
	let most = 0;
	for (const s of steps) if (s.part === part && s.line === 27 && typeof s.data['start + shift + it'] === 'number') most = Math.max(most, s.data['start + shift + it']);
	return most;
}

/** The last copy line 11 aimed at, at or before step `upto` (in any part), and the one before it. */
export function copiesAt(steps: readonly StageStep[], upto: number): { now: Hop | null; was: Hop | null; at: number } {
	let now: Hop | null = null;
	let was: Hop | null = null;
	let at = -1;
	for (let i = Math.min(upto, steps.length - 1); i >= 0; i--) {
		const s = steps[i];
		if (s.line !== 11) continue;
		const hop: Hop = { from: 0, step: num(s.data.step) ?? 0, la: num(s.data['lengthAfter(step - 1)']) ?? 0, lb: num(s.data['lengthAfter(step)']) ?? 0, offset: null, to: null };
		if (!now) {
			now = hop;
			at = i;
		} else {
			was = hop;
			break;
		}
	}
	return { now, was, at };
}

/**
 * The copy shown at step `index` and the one the move into it starts from: the copy shown at `prev`
 * (the step before, or the stage before a merged beat). `moves` is true when they differ, so the lens
 * and the bracket re-aim over the move whether it plays one step or a whole merged hop.
 */
export function copyMove(steps: readonly StageStep[], prev: number, index: number): { now: Hop | null; was: Hop | null; moves: boolean } {
	const now = copiesAt(steps, index).now;
	const was = prev >= 0 ? copiesAt(steps, prev).now : null;
	const same = (a: Hop | null, b: Hop | null) => !!a && !!b && a.step === b.step && a.la === b.la;
	return { now, was, moves: !!now && !same(now, was) };
}

/** A position written out whole with thin gaps between thousands, for labels a reader counts along. */
export function grouped(n: number): string {
	return Math.round(n)
		.toString()
		.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

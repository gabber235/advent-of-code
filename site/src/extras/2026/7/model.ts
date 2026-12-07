import { keyframes, type Keyframes } from '#lib/replay/index.js';
import type { StageStep } from '#lib/replay/stage/index.js';

/**
 * Day 7's world as a pure fold over the trace, so a seek always shows the same picture: the note's
 * cards and the pile (part 1), the chain of calls, the pins on the field, then part 2's list of clues,
 * the web's knots and strands, the ledger and what the solver fixed. A spot is keyed by its name on an
 * example and by the order its name first turns up on the developer's input (the trace never holds a
 * name there); a place is a coordinate on an example and a cell of a 100 by 100 grid on the developer's.
 */

export type Kind = 'at' | 'from' | 'between';
export type Key = string | number;
export type XY = readonly [number, number];

/** A clue card: its place in its list, its kind, and on an example its clue and its name. */
export interface Card {
	slot: number;
	kind: Kind;
	clue: string | null;
	name: string | null;
	/** Part 2: the earlier card of the same name, when this one repeats it. */
	again: number | null;
}

/** A call of `position` on the chain: its spot, its tag's text, and what its string has tied so far. */
export interface Call {
	key: Key;
	name: string | null;
	kind: Kind | null;
	a: XY | null;
	b: XY | null;
}

/** A spot pinned on the field in part 1, and how its clue placed it. */
export interface Pin {
	key: Key;
	name: string | null;
	at: XY;
	how: Kind;
	from: XY | null;
	a: XY | null;
	b: XY | null;
	/** The step it landed on. */
	step: number;
}

/** A clue tied into part 2's web: its spots (the clue's own name first), and how many axes are written. */
export interface Strand {
	clue: number;
	kind: Kind;
	keys: readonly Key[];
	axes: 1 | 2;
	step: number;
}

export interface World {
	part: number;
	cards: Card[];
	/** The cards `associate` shoved out, oldest first: the kind each had. */
	pile: Kind[];
	pushed: number;
	/** The card the finger points at (part 1) or the clue the loop holds (part 2). */
	lit: number | null;
	chain: Call[];
	pins: Map<Key, Pin>;
	found: boolean;
	clues: Card[];
	knots: Key[];
	/** The step each knot dropped in on. */
	knotStep: Map<Key, number>;
	strands: Strand[];
	/** The equations written, newest last (only the last few are kept): text on an example, the kind and axis on the developer's input. */
	eqs: { text: string | null; kind: Kind; axis: 'x' | 'y'; step: number }[];
	eqCount: number;
	ledger: 'shut' | 'open' | 'titled';
	/** What the solver fixed: each fixed spot's place; the rest stay free. */
	fixed: Map<Key, XY> | null;
	free: Set<Key> | null;
	px: number | null;
	py: number | null;
	/** Part 2's clue the loop holds now, by its spots, for lighting its knots. */
	holding: readonly Key[];
}

const EMPTY: World = {
	part: 1,
	cards: [],
	pile: [],
	pushed: 0,
	lit: null,
	chain: [],
	pins: new Map(),
	found: false,
	clues: [],
	knots: [],
	knotStep: new Map(),
	strands: [],
	eqs: [],
	eqCount: 0,
	ledger: 'shut',
	fixed: null,
	free: null,
	px: null,
	py: null,
	holding: []
};

const EQS_KEPT = 4;

const xy = (v: unknown): XY | null => (Array.isArray(v) && v.length >= 2 ? [Number(v[0]), Number(v[1])] : null);
const toCard = (v: unknown): Card => {
	const a = v as unknown[];
	return { slot: Number(a[0]), kind: a[1] as Kind, clue: (a[2] as string | null) ?? null, name: (a[3] as string | null) ?? null, again: (a[4] as number | null) ?? null };
};

function clone(w: World): World {
	return {
		...w,
		cards: [...w.cards],
		pile: [...w.pile],
		chain: w.chain.map((c) => ({ ...c })),
		pins: new Map(w.pins),
		clues: [...w.clues],
		knots: [...w.knots],
		knotStep: new Map(w.knotStep),
		strands: [...w.strands],
		eqs: [...w.eqs],
		fixed: w.fixed ? new Map(w.fixed) : null,
		free: w.free ? new Set(w.free) : null
	};
}

function addKnots(w: World, keys: unknown, i: number) {
	if (!Array.isArray(keys)) return;
	for (const k of keys as Key[])
		if (!w.knotStep.has(k)) {
			w.knots.push(k);
			w.knotStep.set(k, i);
		}
}

/** One step of the fold; it changes `w` in place (the keyframes clone it). */
function fold(w: World, step: StageStep, i: number): World {
	const d = (step.data ?? {}) as Record<string, unknown>;
	if (step.part !== w.part) {
		w.part = step.part;
		w.lit = null;
	}
	switch (step.line) {
		case 60: {
			const cards = (d.cards as unknown[]) ?? [];
			for (const c of cards) w.cards[toCard(c).slot] = toCard(c);
			for (const s of (d.shoves as unknown[][]) ?? []) {
				const slot = Number(s[0]);
				w.pile.push(s[1] as Kind);
				const old = w.cards[slot];
				w.cards[slot] = { ...old, kind: s[2] as Kind, clue: (s[3] as string | null) ?? null };
			}
			w.pushed = Number(d['pushed out'] ?? w.pushed);
			const last = cards.length ? toCard(cards[cards.length - 1]).slot : (d.shoves as unknown[][])?.length ? Number((d.shoves as unknown[][]).at(-1)![0]) : w.lit;
			w.lit = last ?? null;
			break;
		}
		case 82:
			if ('found' in d) w.found = true;
			else w.chain = [{ key: d.spot as Key, name: (d.id as string) ?? null, kind: null, a: null, b: null }];
			break;
		case 62:
			if (!(Number(d.depth) === 1 && w.chain.length === 1)) w.chain.push({ key: d.spot as Key, name: (d.id as string | null) ?? null, kind: null, a: null, b: null });
			break;
		case 63: {
			const top = w.chain.at(-1);
			if (top) top.kind = d.kind as Kind;
			w.lit = Number(d.card);
			break;
		}
		case 73: {
			const top = w.chain.at(-1);
			if (top) top.a = xy(d.aAt);
			break;
		}
		case 74: {
			const top = w.chain.at(-1);
			if (top) top.b = xy(d.bAt);
			break;
		}
		case 65:
		case 69:
		case 75: {
			const call = w.chain.pop();
			if (call) {
				const how: Kind = step.line === 65 ? 'at' : step.line === 69 ? 'from' : 'between';
				w.pins.set(call.key, { key: call.key, name: call.name, at: xy(d.at)!, how, from: xy(d.from), a: call.a, b: call.b, step: i });
			}
			break;
		}
		case 87: {
			const cards = (d.cards as unknown[]) ?? [];
			for (const c of cards) w.clues.push(toCard(c));
			w.lit = w.clues.length - 1;
			break;
		}
		case 89:
			w.ledger = 'open';
			break;
		case 100:
			w.ledger = 'titled';
			break;
		case 102:
			if (Array.isArray(d.clues)) {
				for (const c of d.clues as unknown[][]) w.strands.push({ clue: Number(c[0]), kind: c[1] as Kind, keys: c.slice(2) as Key[], axes: 2, step: i });
				addKnots(w, d.new, i);
				w.eqCount = Number(d.solver ?? w.eqCount);
				const last = (d.clues as unknown[][]).at(-1)!;
				w.lit = Number(last[0]);
				for (const c of (d.clues as unknown[][]).slice(-2)) {
					w.eqs.push({ text: null, kind: c[1] as Kind, axis: 'x', step: i }, { text: null, kind: c[1] as Kind, axis: 'y', step: i });
				}
				w.eqs = w.eqs.slice(-EQS_KEPT);
				w.holding = [];
			} else {
				w.lit = Number(d.clue);
				w.holding = (d.spots as Key[]) ?? [];
			}
			break;
		case 105:
		case 110:
		case 115:
		case 106:
		case 111:
		case 116: {
			const axis = [105, 110, 115].includes(step.line) ? 'x' : 'y';
			const kind: Kind = step.line <= 106 ? 'at' : step.line <= 111 ? 'from' : 'between';
			if (axis === 'x') {
				addKnots(w, d.new, i);
				w.strands.push({ clue: w.lit ?? 0, kind, keys: w.holding, axes: 1, step: i });
			} else {
				const s = w.strands.at(-1);
				if (s) w.strands[w.strands.length - 1] = { ...s, axes: 2, step: i };
			}
			w.eqs.push({ text: (d.eq as string | null) ?? null, kind, axis, step: i });
			w.eqs = w.eqs.slice(-EQS_KEPT);
			w.eqCount = Number(d.solver ?? w.eqCount);
			break;
		}
		case 121: {
			w.fixed = new Map(((d.fixed as unknown[][]) ?? []).map((f) => [f[0] as Key, [Number(f[1]), Number(f[2])] as XY]));
			w.free = new Set((d.free as Key[]) ?? []);
			w.holding = [];
			w.lit = null;
			break;
		}
		case 122:
			w.px = Number(d.at);
			break;
		case 123:
			w.py = Number(d.at);
			break;
	}
	return w;
}

/** The world after every step, with a snapshot every 32 steps so a seek is a few folds away. */
export function worldOf(steps: readonly StageStep[]): Keyframes<World> {
	return keyframes(steps, EMPTY, fold, { every: 32, clone });
}

const cache = new WeakMap<readonly StageStep[], Keyframes<World>>();
/** The run's world, built once per run and shared by every actor. */
export function world(steps: readonly StageStep[]): Keyframes<World> {
	let k = cache.get(steps);
	if (!k) {
		k = worldOf(steps);
		cache.set(steps, k);
	}
	return k;
}

/**
 * The card the finger points at and how many cards the list holds, at every step, for one of the two
 * lists (part 1's note or part 2's clues): the note's view follows the finger by folding over these,
 * so a seek scrolls the same way playing does.
 */
export function track(steps: readonly StageStep[], part: 1 | 2): { lit: (number | null)[]; count: number[] } {
	const lit: (number | null)[] = [];
	const count: number[] = [];
	let l: number | null = null;
	let n = 0;
	for (const s of steps) {
		const d = (s.data ?? {}) as Record<string, unknown>;
		if (s.part === part) {
			if (part === 1 && s.line === 60) {
				const cards = (d.cards as unknown[][]) ?? [];
				const shoved = (d.shoves as unknown[][]) ?? [];
				n += cards.length;
				l = cards.length ? Number(cards.at(-1)![0]) : shoved.length ? Number(shoved.at(-1)![0]) : l;
			} else if (part === 1 && s.line === 63) l = Number(d.card);
			else if (part === 2 && s.line === 87) {
				n += ((d.cards as unknown[]) ?? []).length;
				l = n - 1;
			} else if (part === 2 && s.line === 102) l = Array.isArray(d.clues) ? Number((d.clues as unknown[][]).at(-1)![0]) : Number(d.clue);
			else if (part === 2 && s.line === 121) l = null;
		}
		lit.push(l);
		count.push(n);
	}
	return { lit, count };
}

/** Whether the run's part 1 ever shoves a card out (the note keeps room for the pile through the part, so its layout never jumps). */
export function shoves(steps: readonly StageStep[]): boolean {
	return steps.some((s) => s.line === 60 && Array.isArray(s.data?.shoves) && (s.data.shoves as unknown[]).length > 0);
}

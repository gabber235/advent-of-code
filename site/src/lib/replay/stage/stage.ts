/**
 * The stage: what is on screen at each step of a replay, as a pure function of a day's staging script
 * and its trace. A replay is a run of the developer's code in chapters (phases: parse, part 1, part 2).
 * Things on the stage are actors (the input text, `program`, a colour ring); each enters, changes,
 * moves between named slots and leaves, and stays on stage across phases until it leaves. An actor can
 * be born from another (chips lifting out of the input text). The code's own variables, under their
 * names in the code, are the watch.
 *
 * A staging script is short and declarative:
 *
 * ```ts
 * export default staging({
 *   phases: [
 *     phase('parse', { part: 1, lines: [22] }, [enter('input', 'text', 'source'), enter('program', 'chips', 'main', { from: 'input' })]),
 *     phase('part 1', { part: 1, lines: [27] }, [leave('input'), move('program', 'side'), enter('ring', 'ring', 'main')], { watch: ['current', 'color', 'distance'] })
 *   ]
 * });
 * ```
 *
 * Seeking is a fold from the start (with key frames, see `keyframes.ts`), so scrubbing, stepping back
 * and `?step=N` always show the same stage.
 */

import { DEFAULT_SLOTS, type SlotDef } from './layout';

/** A step of the joined timeline: every traced part of one version, in order. */
export interface StageStep<D = Record<string, unknown>> {
	part: number;
	line: number;
	data: D;
}

export type Cue =
	| { op: 'enter'; id: string; kind: string; slot: string; bind?: string; from?: string }
	| { op: 'leave'; id: string }
	| { op: 'move'; id: string; slot: string };

export interface PhaseDef {
	/** The words shown for the chapter. */
	title: string;
	/** The steps that open (and belong to) the phase: its part and the lines of code it covers. */
	part: number;
	lines: readonly number[];
	/** What happens on stage when the phase begins, in order. */
	cues: readonly Cue[];
	/** The code's variables always shown during the phase, by their names in the code. */
	watch: readonly Watched[];
}

export interface Staging {
	/** The places actors stand in; `DEFAULT_SLOTS` (source, main, side) unless the script declares its own. */
	slots: readonly SlotDef[];
	phases: readonly PhaseDef[];
}

export interface EnterOptions {
	/** The variable the actor shows; its value follows the trace while the actor is on stage. Defaults to the id. */
	bind?: string | null;
	/** The actor it is born from: it starts where that one stands and may take its look from it. */
	from?: string;
}

export const enter = (id: string, kind: string, slot: string, options: EnterOptions = {}): Cue => ({
	op: 'enter',
	id,
	kind,
	slot,
	...(options.bind !== null ? { bind: options.bind ?? id } : {}),
	...(options.from ? { from: options.from } : {})
});
export const leave = (id: string): Cue => ({ op: 'leave', id });
export const move = (id: string, slot: string): Cue => ({ op: 'move', id, slot });

/**
 * A watched variable: its name in the code, or the name with options:
 *
 * - `fold: true` for one the watch may fold away when its row has no room for it (a phone), after
 *   shortening the long names;
 * - `lands(step)`, the share of a step's move (0 to 1) at which its new value shows, so a count ticks
 *   when its chip lands and a sum shows when the finish prints it, not as the move starts; before
 *   then the watch keeps the value from before the step. A merged beat plays its steps in equal sub
 *   beats, and each step's value lands at that share of its own sub beat;
 * - `unset(step)`, true on a step where the variable holds no one value (a chunk of many values runs
 *   at once), so the watch shows it unset instead of the last value it held;
 * - `shows(step)`, false on a step where the variable is out of scope (a loop's variables while the
 *   code runs outside the loop), so the watch leaves it out there and the row has room for the rest;
 * - `full: true` for a name the watch never shortens: when the row has no room for it, it folds into
 *   the `+N` chip whole instead (a day whose names differ only past their first letters).
 */
export type Watched =
	| string
	| { name: string; fold?: boolean; full?: boolean; lands?: (step: StageStep) => number; unset?: (step: StageStep) => boolean; shows?: (step: StageStep) => boolean };

export function phase(title: string, at: { part: number; lines: readonly number[] }, cues: readonly Cue[] = [], options: { watch?: readonly Watched[] } = {}): PhaseDef {
	return { title, part: at.part, lines: at.lines, cues, watch: options.watch ?? [] };
}

/** A day's staging script, checked: every cue names a declared slot, and one slot fills the rest. */
export function staging(script: { slots?: readonly SlotDef[]; phases: readonly PhaseDef[] }): Staging {
	const slots = script.slots ?? DEFAULT_SLOTS;
	if (slots.filter((s) => !s.band).length !== 1) throw new Error('stage: declare exactly one slot that fills the rest');
	const names = new Set(slots.map((s) => s.name));
	for (const p of script.phases)
		for (const cue of p.cues) if (cue.op !== 'leave' && !names.has(cue.slot)) throw new Error(`stage: ${cue.id} goes to ${cue.slot}, which is not a slot`);
	return { slots, phases: script.phases };
}

/**
 * One staging script, or one per version of the code when the versions build different things (a
 * pipeline in one, two arrays in the next), keyed by version number.
 */
export type Scripts = Staging | Readonly<Record<number, Staging>>;

/** A value given once for every version, or per version keyed by version number. */
export type PerVersion<T extends object> = T | Readonly<Record<number, T>>;

const isPerVersion = <T extends object>(value: PerVersion<T>): value is Readonly<Record<number, T>> => {
	const keys = Object.keys(value);
	return keys.length > 0 && keys.every((k) => /^\d+$/.test(k));
};

/**
 * The entry for `version`: the value itself when it is one for every version; else the entry for that
 * version, or the newest one below it, or the oldest one (a version the scripts do not know yet).
 */
export function forVersion<T extends object>(value: PerVersion<T>, version: number | null): T {
	if (!isPerVersion(value)) return value as T;
	const versions = Object.keys(value)
		.map(Number)
		.sort((a, b) => a - b);
	const below = versions.filter((v) => version !== null && v <= version);
	return value[below.at(-1) ?? versions[0]];
}

/** Where an actor came from: the actor it was born of, as it stood at that moment. */
export interface Origin {
	id: string;
	kind: string;
	slot: string;
	value: unknown;
}

export interface Actor {
	id: string;
	kind: string;
	slot: string;
	bind?: string;
	/** The latest value of its variable while on stage; after it leaves, the value it left with. */
	value: unknown;
	/** The step it entered on. */
	since: number;
	from?: Origin;
}

/**
 * When an actor's cue plays inside the move into a step, as fractions of that move. On a phase change
 * the stage sequences its cues itself, so a day never times them by hand: actors leave first, then
 * the stage reflows and actors move to their new slots (or make room for a slot that opens), then
 * actors enter. An actor born from one
 * that entered on the same step enters after it; a parent that leaves as its child is born leaves
 * during the birth, so the child can lift out of it.
 */
export interface Beat {
	start: number;
	end: number;
}

/** The share of the move each kind of cue takes when the step has some of that kind. */
export const BEAT = { leave: 0.4, move: 0.3 } as const;

export interface StageState {
	/** The step shown; -1 before the first. */
	index: number;
	/** The phase, by its place in the script; -1 before the first begins. */
	phase: number;
	part: number | null;
	/** Actors on stage, in the order they entered. */
	actors: readonly Actor[];
	/** Actors that left on this step, as they were when they left, so a renderer can play their exit. */
	left: readonly Actor[];
	/** The code's variables as last traced, by name: a value holds until the trace gives a new one. */
	vars: Readonly<Record<string, unknown>>;
	/**
	 * The variables traced in this step's part so far. Each part is a new call of the code, so the watch
	 * reads these: a name part 1 left behind never shows in part 2 before part 2 sets it.
	 */
	partVars: Readonly<Record<string, unknown>>;
	/** The beat of every actor that enters, moves or leaves on this step, by id. */
	beats: Readonly<Record<string, Beat>>;
	/**
	 * When the actors that stay glide to their new places and sizes (after the leavers are gone, as the
	 * movers set off); empty (start equal to end) when the layout does not change.
	 */
	glide: Beat;
}

export const EMPTY: StageState = { index: -1, phase: -1, part: null, actors: [], left: [], vars: {}, partVars: {}, beats: {}, glide: { start: 0, end: 0 } };

const opens = (p: PhaseDef, step: StageStep<unknown>) => p.part === step.part && p.lines.includes(step.line);

/**
 * The phase a step moves the stage to: the first later phase it opens, or the one already showing. A
 * step stays in the phase showing when that phase covers its line too, so one line of code can open
 * two phases in turn (a `findAll` and the `sumOf` after it on one line): its steps stay in the first
 * until a step on another line has moved the stage on.
 */
export function phaseOf(script: Staging, current: number, step: StageStep<unknown>): number {
	if (current >= 0 && opens(script.phases[current], step)) return current;
	for (let i = current + 1; i < script.phases.length; i++) if (opens(script.phases[i], step)) return i;
	return current;
}

function applyCue(actors: Actor[], left: Actor[], cue: Cue, index: number): void {
	const at = actors.findIndex((a) => a.id === cue.id);
	if (cue.op === 'enter') {
		if (at !== -1) throw new Error(`stage: ${cue.id} is already on stage`);
		const parent = cue.from ? (actors.find((a) => a.id === cue.from) ?? left.find((a) => a.id === cue.from)) : undefined;
		if (cue.from && !parent) throw new Error(`stage: ${cue.id} is born from ${cue.from}, which is not on stage`);
		actors.push({
			id: cue.id,
			kind: cue.kind,
			slot: cue.slot,
			...(cue.bind ? { bind: cue.bind } : {}),
			value: parent && cue.bind === parent.bind ? parent.value : undefined,
			since: index,
			...(parent ? { from: { id: parent.id, kind: parent.kind, slot: parent.slot, value: parent.value } } : {})
		});
		return;
	}
	if (at === -1) throw new Error(`stage: ${cue.id} is not on stage`);
	if (cue.op === 'leave') left.push(...actors.splice(at, 1));
	else actors[at] = { ...actors[at], slot: cue.slot };
}

/** The beats of one step's cues (see `Beat`), and when the actors that stay glide to their new layout. */
export function sequence(cues: readonly Cue[], actors: readonly Actor[], left: readonly Actor[], before: readonly Actor[] = []): { beats: Record<string, Beat>; glide: Beat } {
	const shown = new Set([...actors, ...left].map((a) => a.id));
	const enters = cues.filter((c): c is Extract<Cue, { op: 'enter' }> => c.op === 'enter' && shown.has(c.id));
	const parents = new Set(enters.map((c) => c.from).filter((id): id is string => !!id));
	const leaves = left.filter((a) => !parents.has(a.id));
	const moves = actors.filter((a) => cues.some((c) => c.op === 'move' && c.id === a.id) && !enters.some((c) => c.id === a.id));

	const beats: Record<string, Beat> = {};
	const reflow = leaves.length ? BEAT.leave : 0;
	for (const a of leaves) beats[a.id] = { start: 0, end: reflow };

	// When the slots in use change (a slot empties or opens), the actors that stay glide to their new
	// room before anyone enters it.
	const slotsOf = (list: readonly Actor[]) => [...new Set(list.map((a) => a.slot))].sort().join(' ');
	const stays = actors.some((a) => before.some((b) => b.id === a.id));
	const relayout = stays && slotsOf(before) !== slotsOf(actors);
	const settled = reflow + (moves.length || relayout ? BEAT.move : 0);
	for (const a of moves) beats[a.id] = { start: reflow, end: settled };

	// Each actor enters one generation after the actor it is born from, when that one entered too.
	const depth = new Map<string, number>();
	for (const c of enters) depth.set(c.id, c.from && depth.has(c.from) ? depth.get(c.from)! + 1 : 0);
	const span = (1 - settled) / (Math.max(-1, ...depth.values()) + 1);
	for (const c of enters) {
		const start = settled + depth.get(c.id)! * span;
		beats[c.id] = { start, end: start + span };
		if (c.from && left.some((a) => a.id === c.from)) beats[c.from] = beats[c.id];
	}
	return { beats, glide: { start: reflow, end: settled } };
}

/** The stage after one more step. Pure: the state passed in is never changed. */
export function advance(script: Staging, state: StageState, step: StageStep<unknown>, index: number): StageState {
	const present = step.data && typeof step.data === 'object' && !Array.isArray(step.data) ? (step.data as Record<string, unknown>) : {};
	const vars = { ...state.vars, ...present };
	const partVars = step.part === state.part ? { ...state.partVars, ...present } : { ...present };

	let actors = [...state.actors];
	let left: Actor[] = [];
	const next = phaseOf(script, state.phase, step);
	// A phase skipped over (it opened on no step of this run) still runs its cues, so the stage stays
	// whole; an actor that came and went within the step was never seen, so it plays no exit and
	// nothing is born out of it.
	const cues = script.phases.slice(state.phase + 1, next + 1).flatMap((p) => p.cues);
	for (const cue of cues) applyCue(actors, left, cue, index);
	const unseen = left.filter((a) => a.since === index);
	if (unseen.length) {
		left = left.filter((a) => !unseen.includes(a));
		const gone = (id: string) => unseen.some((a) => a.id === id) && !actors.some((a) => a.id === id);
		actors = actors.map((a) => (a.from && gone(a.from.id) ? { ...a, from: undefined } : a));
	}

	for (let i = 0; i < actors.length; i++) {
		const a = actors[i];
		if (a.bind && a.bind in present) actors[i] = { ...a, value: present[a.bind] };
	}
	return { index, phase: next, part: step.part, actors, left, vars, partVars, ...sequence(cues, actors, left, state.actors) };
}

/** The stage at `index` by folding from the start; `keyframes` makes the same fold fast for a player. */
export function stageAt(script: Staging, steps: readonly StageStep<unknown>[], index: number): StageState {
	let state = EMPTY;
	const end = Math.min(index, steps.length - 1);
	for (let i = 0; i <= end; i++) state = advance(script, state, steps[i], i);
	return state;
}

/** The first step of each phase, or null for a phase this run never opens (it may be skipped over). */
export function phaseStarts(script: Staging, steps: readonly StageStep<unknown>[]): (number | null)[] {
	const starts: (number | null)[] = script.phases.map(() => null);
	let current = -1;
	steps.forEach((step, i) => {
		const next = phaseOf(script, current, step);
		if (next !== current) starts[next] = i;
		current = next;
	});
	return starts;
}

/**
 * The watch for a state: each watched variable of its phase with its value in this part (undefined
 * while this part has not traced it). With `motion` (the steps, the state the move into this step
 * starts from, and the move's beat `t`), a variable with `lands` keeps its value from `before` until
 * the move reaches that share, and one with `unset` shows unset on the steps it names.
 */
export function watchOf(
	script: Staging,
	state: StageState,
	motion?: { steps: readonly StageStep[]; before: StageState; t: number; beat?: { first: number; at: (i: number) => StageState } }
): { name: string; value: unknown; fold?: boolean; full?: boolean }[] {
	const p = script.phases[state.phase];
	if (!p) return [];
	// A merged beat plays its steps one after another in equal sub beats: the watch shows the step whose
	// sub beat is playing, each value landing at its own share of that sub beat, never all at the end.
	const beat = motion?.beat;
	if (motion && beat && beat.first < state.index && motion.t < 1) {
		const n = state.index - beat.first + 1;
		const k = Math.min(n - 1, Math.floor(motion.t * n));
		const sub = beat.first + k;
		if (sub < state.index) {
			const before = k === 0 ? motion.before : beat.at(sub - 1);
			return watchOf(script, beat.at(sub), { steps: motion.steps, before, t: motion.t * n - k });
		}
		return watchOf(script, state, { steps: motion.steps, before: beat.at(sub - 1), t: motion.t * n - k });
	}
	const step = motion?.steps[state.index];
	const inScope = (w: Watched) => typeof w === 'string' || !w.shows || !step || w.shows(step);
	return p.watch.filter(inScope).map((w) => {
		const { name, fold, full, lands, unset } = typeof w === 'string' ? { name: w, fold: false, full: false, lands: undefined, unset: undefined } : w;
		let value = state.partVars[name];
		if (step && unset?.(step)) value = undefined;
		else if (step && motion && lands && motion.t < lands(step)) {
			const was = motion.before.part === state.part ? motion.before : null;
			const prev = was ? motion.steps[was.index] : undefined;
			value = was && prev && unset?.(prev) ? undefined : was?.partVars[name];
		}
		return { name, value, ...(fold ? { fold } : {}), ...(full ? { full } : {}) };
	});
}

/**
 * The local time of item `i` of `n` in a group that sets off one after another inside an actor's own
 * beat (chips lifting out one by one): each takes `flight` of the beat, the starts spread over the
 * rest, at most `gap` apart. At the end of the beat every item has landed: the last one's time is
 * exactly 1, never a rounding error short of it (which left a flying digit standing over a result).
 */
export function wave(t: number, i: number, n: number, { flight = 0.4, gap = 0.12 }: { flight?: number; gap?: number } = {}): number {
	if (t >= 1) return 1;
	const step = n > 1 ? Math.min(gap, (1 - flight) / (n - 1)) : 0;
	const k = (t - i * step) / flight;
	return k >= 1 - 1e-9 ? 1 : Math.max(0, k);
}

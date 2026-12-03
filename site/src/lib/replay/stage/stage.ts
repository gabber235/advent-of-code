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
	watch: readonly string[];
}

export interface Staging {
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

export function phase(title: string, at: { part: number; lines: readonly number[] }, cues: readonly Cue[] = [], options: { watch?: readonly string[] } = {}): PhaseDef {
	return { title, part: at.part, lines: at.lines, cues, watch: options.watch ?? [] };
}

export const staging = (script: Staging): Staging => script;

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
	/** The code's variables as last traced in this part, by name. */
	vars: Readonly<Record<string, unknown>>;
}

export const EMPTY: StageState = { index: -1, phase: -1, part: null, actors: [], left: [], vars: {} };

const opens = (p: PhaseDef, step: StageStep<unknown>) => p.part === step.part && p.lines.includes(step.line);

/** The phase a step moves the stage to: the first later phase it opens, or the one already showing. */
export function phaseOf(script: Staging, current: number, step: StageStep<unknown>): number {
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

/** The stage after one more step. Pure: the state passed in is never changed. */
export function advance(script: Staging, state: StageState, step: StageStep<unknown>, index: number): StageState {
	const vars = state.part === step.part ? { ...state.vars } : {};
	const data = step.data;
	if (data && typeof data === 'object' && !Array.isArray(data)) Object.assign(vars, data);

	const actors = [...state.actors];
	const left: Actor[] = [];
	const next = phaseOf(script, state.phase, step);
	// A phase skipped over (it opened on no step of this run) still runs its cues, so the stage stays whole.
	for (let p = state.phase + 1; p <= next; p++) for (const cue of script.phases[p].cues) applyCue(actors, left, cue, index);

	const present = data && typeof data === 'object' ? (data as Record<string, unknown>) : {};
	for (let i = 0; i < actors.length; i++) {
		const a = actors[i];
		if (a.bind && a.bind in present) actors[i] = { ...a, value: present[a.bind] };
	}
	return { index, phase: next, part: step.part, actors, left, vars };
}

/** The stage at `index` by folding from the start; `keyframes` makes the same fold fast for a player. */
export function stageAt(script: Staging, steps: readonly StageStep<unknown>[], index: number): StageState {
	let state = EMPTY;
	const end = Math.min(index, steps.length - 1);
	for (let i = 0; i <= end; i++) state = advance(script, state, steps[i], i);
	return state;
}

/** The first step of each phase, or null for a phase this run never reaches. */
export function phaseStarts(script: Staging, steps: readonly StageStep<unknown>[]): (number | null)[] {
	const starts: (number | null)[] = script.phases.map(() => null);
	let current = -1;
	steps.forEach((step, i) => {
		const next = phaseOf(script, current, step);
		for (let p = current + 1; p <= next; p++) starts[p] ??= i;
		current = next;
	});
	return starts;
}

/** The watch for a state: each watched variable of its phase with its current value (undefined while not yet traced). */
export function watchOf(script: Staging, state: StageState): { name: string; value: unknown }[] {
	const p = script.phases[state.phase];
	return p ? p.watch.map((name) => ({ name, value: state.vars[name] })) : [];
}

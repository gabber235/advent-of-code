import { schedule, type PaceHints, type Schedule } from '../timeline/schedule';
import { phaseStarts, type StageStep, type Staging } from './stage';

/**
 * How a staged replay is paced, as a pure function so every run can be checked against the pace rules
 * (`site/src/extras/pace.test.ts`). Each line of code plays slowly the first times it runs and a
 * little faster on every repeat, so a loop's first rounds can be followed and its tenth does not bore;
 * a line that has not run before slows the run down again. A chapter's first step holds while its cues
 * play. Each chapter is a ramp stretch: when the run is too long for the budget, its skimmed steps
 * speed up in a ramp the budget solves for (see `schedule`). A day marks its repeats with `round`, and
 * the groups of steps that may merge into one beat with `group` (each round by default).
 */
export const STAGE_PACE = {
	base: 620,
	/** An ordinary step outside a ramp needs this long to be seen. */
	min: 180,
	/** How long a chapter's first step holds. */
	chapter: 2400,
	rush: 0.9,
	/** Speeding up is gentler than the kit's limit on stage: each step at least this share of the last. */
	ease: 0.85
} as const;

/** The longest an ordinary or chapter step's stage move lasts; a longer step rests on its end pose. */
export const MOVE_MAX = 2600;

/** What a day's pace function knows of the run besides its steps (each step carries its own `part`). */
export interface PaceRun {
	/** The version of the solution the run comes from (v1, v2, ...), so a day can pace its versions differently. */
	version: number;
}

/**
 * A day's pace hints, or a function of the run that gives them (when a hint depends on the steps
 * around it, or on the version played). A step's `part` is on the step, so a day paces its parts
 * differently by `step.part`.
 */
export type StagePace = PaceHints<StageStep> | ((steps: readonly StageStep[], run: PaceRun) => PaceHints<StageStep>);

export interface StageSchedule extends Schedule {
	/** How long the stage's move into each step lasts at 1x, in ms: never longer than the step. */
	moves: number[];
}

/**
 * The run's schedule. A day's `pace` overrides the hints; its `hold` adds the day's own moments (a
 * closed square, a sweep through many poses) and never shortens a chapter's hold. A step the day holds
 * moves for its whole hold (its own motion needs that long, such as a sweep through many poses); any
 * other step's move is its own time, at most `MOVE_MAX`. Without a `ramp` of its own, each chapter is
 * one ramp stretch. A chapter's first step never merges into a beat and no round runs across it, and
 * the last round of each part plays step by step (the closing beat); a day cannot turn either off.
 * Nothing is ever skipped or faded: a run too long even at the fastest merges groups of steps into
 * beats (see `schedule`), each showing its steps' combined change.
 */
export function stageSchedule(script: Staging, steps: readonly StageStep[], pace: StagePace, run: PaceRun | null): StageSchedule {
	// No run yet (the trace still loading): a day's hints are never asked about a run that does not exist.
	if (!steps.length || run === null) return { ...schedule([], {}), moves: [] };
	const starts = phaseStarts(script, steps).filter((s): s is number => s !== null);
	const chapters = new Set(starts);
	const chapterOf: number[] = [];
	let c = -1;
	steps.forEach((_, i) => {
		if (chapters.has(i)) c = i;
		chapterOf.push(c);
	});
	const { hold, ...rest } = typeof pace === 'function' ? pace(steps, run) : pace;
	const own = (step: StageStep, i: number) => hold?.(step, i) || 0;
	const plan = schedule(steps, {
		base: STAGE_PACE.base,
		min: STAGE_PACE.min,
		same: (a, b) => a.part === b.part && a.line === b.line,
		rush: STAGE_PACE.rush,
		kind: (step) => step.line,
		ease: STAGE_PACE.ease,
		ramp: (_, i) => chapterOf[i],
		...rest,
		hold: (step, i) => Math.max(chapters.has(i) ? STAGE_PACE.chapter : 0, own(step, i)) || undefined,
		opens: (_, i) => chapters.has(i),
		part: (step) => step.part
	});
	const moves = plan.durations.map((d, i) => (own(steps[i], i) > (chapters.has(i) ? STAGE_PACE.chapter : 0) ? d : Math.min(MOVE_MAX, d)));
	return { ...plan, moves };
}

/**
 * How long the stage's move into a step lasts at `speed`, from its move at 1x (`moves`). Never longer
 * than the step, so the next step never arrives in the middle of the move.
 */
export const stageMove = (moveMs: number, speed: number): number => moveMs / Math.max(1e-6, speed);

/**
 * The move into step `i` at 1x. A step merged into a later step's beat takes no time while playing (the
 * player passes over it), but a reader stepping onto it by hand still sees its move: it plays as long
 * as the beat it belongs to, never in no time at all.
 */
export function moveOf(plan: Pick<StageSchedule, 'moves' | 'merged'>, i: number): number {
	if (!plan.merged[i]) return plan.moves[i] ?? 0;
	let j = i;
	while (j < plan.moves.length - 1 && plan.merged[j]) j++;
	return plan.moves[j] ?? 0;
}

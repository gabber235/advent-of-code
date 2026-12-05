import { schedule, type PaceHints, type Schedule } from '../timeline/schedule';
import { phaseStarts, type StageStep, type Staging } from './stage';

/**
 * How a staged replay is paced, as a pure function so every run can be checked against the pace rules
 * (`site/src/extras/pace.test.ts`). Each line of code plays slowly the first times it runs and a
 * little faster on every repeat, so a loop's first rounds can be followed and its tenth does not bore;
 * a line that has not run before slows the run down again. A chapter's first step holds while its cues
 * play. Each chapter is a ramp stretch: when the run is too long for the budget, its skimmed steps
 * speed up in a ramp the budget solves for (see `schedule`). A day marks its repeats with `round`.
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

/** A day's pace hints, or a function of the run that gives them (when a hint depends on the steps around it). */
export type StagePace = PaceHints<StageStep> | ((steps: readonly StageStep[]) => PaceHints<StageStep>);

export interface StageSchedule extends Schedule {
	/** How long the stage's move into each step lasts at 1x, in ms: never longer than the step. */
	moves: number[];
}

/**
 * The run's schedule. A day's `pace` overrides the hints; its `hold` adds the day's own moments (a
 * closed square, a sweep through many poses) and never shortens a chapter's hold. A step the day holds
 * moves for its whole hold (its own motion needs that long, such as a sweep through many poses); any
 * other step's move is its own time, at most `MOVE_MAX`. Without a `ramp` of its own, each chapter is
 * one ramp stretch.
 */
export function stageSchedule(script: Staging, steps: readonly StageStep[], pace: StagePace = {}): StageSchedule {
	const starts = phaseStarts(script, steps).filter((s): s is number => s !== null);
	const chapters = new Set(starts);
	const chapterOf: number[] = [];
	let c = -1;
	steps.forEach((_, i) => {
		if (chapters.has(i)) c = i;
		chapterOf.push(c);
	});
	const { hold, ...rest } = typeof pace === 'function' ? pace(steps) : pace;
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
		hold: (step, i) => Math.max(chapters.has(i) ? STAGE_PACE.chapter : 0, own(step, i)) || undefined
	});
	const moves = plan.durations.map((d, i) => (own(steps[i], i) > (chapters.has(i) ? STAGE_PACE.chapter : 0) ? d : Math.min(MOVE_MAX, d)));
	return { ...plan, moves };
}

/**
 * How long the stage's move into a step lasts at `speed`, from its move at 1x (`moves`). Never longer
 * than the step, so the next step never arrives in the middle of the move.
 */
export const stageMove = (moveMs: number, speed: number): number => moveMs / Math.max(1e-6, speed);

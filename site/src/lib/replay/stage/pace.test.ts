import { describe, expect, it } from 'vitest';
import { indexAt } from '../timeline/schedule';
import { MOVE_MAX, STAGE_PACE, stageMove, stageSchedule } from './pace';
import { phase, staging, type StageStep } from './stage';

const script = staging({ phases: [phase('a', { part: 1, lines: [1] }), phase('b', { part: 1, lines: [2] })] });
const steps: StageStep[] = [1, 1, 1, 2, 2].map((line) => ({ part: 1, line, data: {} }));

describe('stageSchedule', () => {
	it('holds each chapter’s first step', () => {
		const plan = stageSchedule(script, steps);
		expect(plan.durations[0]).toBe(STAGE_PACE.chapter);
		expect(plan.durations[3]).toBe(STAGE_PACE.chapter);
		expect(plan.durations[1]).toBeLessThan(STAGE_PACE.chapter);
	});

	it('adds a day’s own holds and never shortens a chapter’s', () => {
		const plan = stageSchedule(script, steps, { hold: (_, i) => (i === 2 ? 1500 : i === 3 ? 100 : false) });
		expect(plan.durations[2]).toBe(1500);
		expect(plan.durations[3]).toBe(STAGE_PACE.chapter);
	});

	it('takes the pace as a function of the run', () => {
		const plan = stageSchedule(script, steps, (run) => ({ hold: (_, i) => i === run.length - 1 && 900 }));
		expect(plan.durations[4]).toBe(900);
	});

	it('moves a step the day holds for its whole hold, any other step at most MOVE_MAX', () => {
		const plan = stageSchedule(script, steps, { hold: (_, i) => i === 2 && 6000 });
		expect(plan.moves[2]).toBe(6000);
		expect(plan.moves[0]).toBe(Math.min(MOVE_MAX, STAGE_PACE.chapter));
	});
});

describe('the stage move', () => {
	it('never outlasts its step, at any speed, so the next step never lands mid move', () => {
		const plan = stageSchedule(script, steps, { hold: (_, i) => i === 2 && 6000, base: 100, min: 40 });
		for (const speed of [0.5, 1, 2, 4]) {
			plan.durations.forEach((d, i) => {
				const move = stageMove(plan.moves[i], speed);
				expect(move).toBeLessThanOrEqual(d / speed);
				// The move's last moment still falls inside its own step.
				expect(indexAt(plan, (plan.starts[i] / speed + move) * speed - 1e-6)).toBe(i);
			});
		}
	});
});

import { describe, expect, it } from 'vitest';
import { indexAt } from '../timeline/schedule';
import { MOVE_MAX, STAGE_PACE, moveOf, stageMove, stageSchedule } from './pace';
import { phase, staging, type StageStep } from './stage';

const script = staging({ phases: [phase('a', { part: 1, lines: [1] }), phase('b', { part: 1, lines: [2] })] });
const RUN = { version: 1 };
const steps: StageStep[] = [1, 1, 1, 2, 2].map((line) => ({ part: 1, line, data: {} }));

describe('stageSchedule', () => {
	it('holds each chapter’s first step', () => {
		const plan = stageSchedule(script, steps, {}, RUN);
		expect(plan.durations[0]).toBe(STAGE_PACE.chapter);
		expect(plan.durations[3]).toBe(STAGE_PACE.chapter);
		expect(plan.durations[1]).toBeLessThan(STAGE_PACE.chapter);
	});

	it('adds a day’s own holds and never shortens a chapter’s', () => {
		const plan = stageSchedule(script, steps, { hold: (_, i) => (i === 2 ? 1500 : i === 3 ? 100 : false) }, RUN);
		expect(plan.durations[2]).toBe(1500);
		expect(plan.durations[3]).toBe(STAGE_PACE.chapter);
	});

	it('takes the pace as a function of the run', () => {
		const plan = stageSchedule(script, steps, (run) => ({ hold: (_, i) => i === run.length - 1 && 900 }), RUN);
		expect(plan.durations[4]).toBe(900);
	});

	it('never asks a day’s pace function about a run that has not loaded', () => {
		const pace = () => {
			throw new Error('asked with no run');
		};
		expect(stageSchedule(script, [], pace, { version: 1 }).durations).toEqual([]);
		expect(stageSchedule(script, steps, pace, null).durations).toEqual([]);
	});

	it('gives a pace function the version played, so a day paces its versions differently', () => {
		const pace = (_: readonly StageStep[], run: { version: number }) => ({ base: run.version === 2 ? 300 : 600 });
		expect(stageSchedule(script, steps, pace, { version: 1 }).durations[1]).toBeGreaterThan(stageSchedule(script, steps, pace, { version: 2 }).durations[1]);
	});

	it('never merges a chapter’s first step and keeps each part’s last round step by step', () => {
		const two = staging({ phases: [phase('a', { part: 1, lines: [1] }), phase('b', { part: 2, lines: [3] })] });
		const run: StageStep[] = [...Array.from({ length: 600 }, (_, i) => ({ part: 1, line: 2, data: { r: Math.floor(i / 6) } })), ...Array.from({ length: 600 }, (_, i) => ({ part: 2, line: i % 6 ? 4 : 3, data: { r: 100 + Math.floor(i / 6) } }))];
		run[0] = { part: 1, line: 1, data: { r: 0 } };
		const plan = stageSchedule(two, run, { round: (s) => s.data.r as number }, RUN);
		expect(plan.merged.some(Boolean)).toBe(true);
		expect(plan.merged[0]).toBe(false);
		expect(plan.merged[600]).toBe(false);
		expect(plan.merged.slice(594, 600).some(Boolean)).toBe(false);
		expect(plan.merged.slice(1194, 1200).some(Boolean)).toBe(false);
	});

	it('moves a step the day holds for its whole hold, any other step at most MOVE_MAX', () => {
		const plan = stageSchedule(script, steps, { hold: (_, i) => i === 2 && 6000 }, RUN);
		expect(plan.moves[2]).toBe(6000);
		expect(plan.moves[0]).toBe(Math.min(MOVE_MAX, STAGE_PACE.chapter));
	});
});

describe('the stage move', () => {
	it('plays a merged step stepped onto by hand as long as its beat, never in no time', () => {
		const two = staging({ phases: [phase('a', { part: 1, lines: [1] }), phase('b', { part: 2, lines: [3] })] });
		const run: StageStep[] = [...Array.from({ length: 600 }, (_, i) => ({ part: 1, line: 2, data: { r: Math.floor(i / 6) } })), ...Array.from({ length: 600 }, (_, i) => ({ part: 2, line: i % 6 ? 4 : 3, data: { r: 100 + Math.floor(i / 6) } }))];
		run[0] = { part: 1, line: 1, data: { r: 0 } };
		const plan = stageSchedule(two, run, { round: (s) => s.data.r as number }, RUN);
		const i = plan.merged.findIndex(Boolean);
		expect(i).toBeGreaterThan(0);
		expect(plan.moves[i]).toBe(0);
		let end = i;
		while (plan.merged[end]) end++;
		expect(moveOf(plan, i)).toBe(plan.moves[end]);
		expect(moveOf(plan, i)).toBeGreaterThan(0);
		expect(moveOf(plan, end)).toBe(plan.moves[end]);
	});

	it('never outlasts its step, at any speed, so the next step never lands mid move', () => {
		const plan = stageSchedule(script, steps, { hold: (_, i) => i === 2 && 6000, base: 100, min: 40 }, RUN);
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

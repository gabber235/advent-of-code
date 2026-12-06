import { describe, expect, it } from 'vitest';
import { stageSchedule, type StagePace } from '#lib/replay/stage/pace.js';
import { forVersion, phaseStarts, type Scripts, type StageStep } from '#lib/replay/stage/stage.js';
import { LIMIT, paceProblems, SHORT } from '#lib/replay/timeline/schedule.js';

/**
 * The pace rules, for every staged replay on every traced input and version, with no way around them:
 *
 * - every day folder with a trace has a `staging.ts` (its script as `default`, its hints, if any, as
 *   `pace`), and its `Replay.svelte` plays exactly those hints, so what is checked is what plays;
 * - every run is 30 to 60 s. Past 60 s fails unless the run is in `LONG` below (up to 70 s, a named
 *   allowance with its cause and when it goes), and the message says where the time goes (the
 *   kit merges every group of steps it may into beats before it lets a run go long; it never skips or
 *   fades a step). Under 30 s fails unless the day lists
 *   the run in `short` with its reason (`{ 'example-1': 'one line, 21 steps' }`, or `'example-1 v2'`
 *   for one version); a listed run that is no longer short fails too, so the list stays true;
 * - every step visible, on its own or in a beat of at least `BEAT`, no jump from slow to fast (the
 *   kit's `paceProblems`);
 * - no chapter's first step merges and every part's last round plays step by step (the closing beat).
 *
 * `PACE_REPORT=1` prints every run's length, merges and notes.
 */
interface Run {
	version: number;
	part: number;
	steps: { line: number; data: Record<string, unknown> }[];
}
interface Staged {
	default?: Scripts;
	pace?: StagePace;
	/** Runs allowed under 30 s, by input (`example-1`) or input and version (`example-1 v2`), each with its reason. */
	short?: Record<string, string>;
}

const stagings = import.meta.glob<Staged>('./*/*/staging.ts', { eager: true });
const replays = import.meta.glob<string>('./*/*/Replay.svelte', { eager: true, query: '?raw', import: 'default' });
const traces = import.meta.glob<{ input: string; runs: Run[] }>('./*/*/trace-*.json', { eager: true, import: 'default' });

const dayOf = (path: string) => path.split('/').slice(1, 3).join('/');
const dayNames = [...new Set([...Object.keys(traces), ...Object.keys(stagings)].map(dayOf))].sort();

const days = dayNames.map((day) => {
	const mod = stagings[`./${day}/staging.ts`];
	const replay = replays[`./${day}/Replay.svelte`];
	const runs = Object.entries(traces)
		.filter(([p]) => p.startsWith(`./${day}/`))
		.flatMap(([, t]) =>
			[...new Set(t.runs.map((r) => r.version))].sort().map((version) => {
				const parts = t.runs.filter((r) => r.version === version).sort((a, b) => a.part - b.part);
				const steps: StageStep[] = parts.flatMap((r) => r.steps.map((s) => ({ part: r.part, line: s.line, data: s.data })));
				return { input: t.input, name: `${t.input} v${version}`, version, steps };
			})
		);
	return { day, mod, replay, runs };
});

/**
 * Runs allowed past 60 s, up to `LONG_LIMIT`, by day and run, each with its reason. Narrow on purpose:
 * a listed run that fits 60 s again fails, so the list stays true.
 *
 * Cause: 2026 day 1's crane carries (560 to 1000 ms each, at least) and its holds no longer fit 60 s
 * once the kit stopped skipping faded rounds; even three rounds a beat leaves these runs at 61 to 87 s.
 * Remove when day 1's replay is refit with shorter carries in grouped beats and shorter holds.
 */
const LONG: Record<string, Record<string, string>> = {
	'2026/1': {
		'example-1 v2': 'crane carries and holds past 60 s without faded skips; refit pending',
		'mine v1': 'crane carries and holds past 60 s without faded skips; refit pending',
		'mine v2': 'crane carries and holds past 60 s without faded skips; refit pending',
		'mine v3': 'crane carries and holds past 60 s without faded skips; refit pending'
	}
};
/** The most a run in `LONG` may take, in ms. */
const LONG_LIMIT = 70_000;

/** A reason worth the name: a few words, not a placeholder. */
const MIN_REASON = 12;

describe('the pace of every replay', () => {
	for (const { day, mod, replay, runs } of days) {
		describe(day, () => {
			it('has a staging script that exports its script as default', () => {
				expect(mod, `${day} has traces but no staging.ts`).toBeTruthy();
				expect(mod?.default).toBeTruthy();
			});

			it('plays the pace hints this test checks', () => {
				if (!replay) return;
				const passes = /<[\w.]*StageReplay\b[^>]*(\{pace\}|\bpace=\{pace\})/s.test(replay);
				const imports = /import[^;]*\{[^}]*\bpace\b[^}]*\}\s*from\s*'\.\/staging'/.test(replay);
				if (mod?.pace) {
					expect(imports && passes, `${day}/Replay.svelte must import \`pace\` from './staging' and pass it to StageReplay as {pace}`).toBe(true);
				} else {
					expect(/\bpace=/.test(replay) || /\{pace\}/.test(replay), `${day}/Replay.svelte passes a pace its staging.ts does not export`).toBe(false);
				}
			});

			it('lists only short runs that exist, each with a reason', () => {
				const names = new Set(runs.flatMap((r) => [r.input, r.name]));
				for (const [key, reason] of Object.entries(mod?.short ?? {})) {
					expect(names.has(key), `${day} lists \`${key}\` in short, but no such run is traced`).toBe(true);
					expect(reason.trim().length, `${day} lists \`${key}\` in short without a reason`).toBeGreaterThanOrEqual(MIN_REASON);
				}
			});

			for (const { input, name, version, steps } of runs) {
				it(`${name}: 30 to 60 s, every step visible, no jump to fast, no closing beat cut`, () => {
					const script = forVersion(mod!.default!, version);
					const plan = stageSchedule(script, steps, mod!.pace ?? {}, { version });
					const problems = paceProblems(plan);
					const listed = mod?.short?.[name] ?? mod?.short?.[input];
					const sec = (ms: number) => `${(ms / 1000).toFixed(1)} s`;
					const long = LONG[day]?.[name];
					const allowed = long !== undefined && plan.total <= LONG_LIMIT + 1;
					const fails = problems.filter((p) => p.level === 'fail' && !(allowed && p.message.startsWith('runs '))).map((p) => p.message);
					if (long !== undefined && plan.total <= LIMIT + 1) fails.push(`runs ${sec(plan.total)} but is listed in \`LONG\`: take it off the list`);
					if (plan.total < SHORT && !listed) fails.push(`runs ${sec(plan.total)}, under ${sec(SHORT)}: record more of the method, or list it in \`short\` in staging.ts with the reason`);
					if (plan.total >= SHORT && listed) fails.push(`runs ${sec(plan.total)} but is listed in \`short\`: take it off the list`);
					if (plan.total > LIMIT + 1 && !allowed && !fails.some((f) => f.includes('past'))) fails.push(`runs ${sec(plan.total)}, past ${sec(LIMIT)}`);
					for (const s of phaseStarts(script, steps)) if (s !== null && plan.merged[s]) fails.push(`the chapter opening on step ${s} merges into a beat`);
					const lastRound = new Map<number, number>();
					plan.rounds.forEach((r, j) => lastRound.set(steps[r.from].part, j));
					for (const [part, j] of lastRound) {
						const r = plan.rounds[j];
						if (plan.merged.slice(r.from, r.to).some(Boolean)) fails.push(`part ${part}'s closing round merges into a beat`);
					}
					if (process.env.PACE_REPORT) {
						const notes = problems.filter((p) => p.level === 'note' && !p.message.includes(', under ')).map((p) => p.message);
						if (listed) notes.push(`short: ${listed}`);
						if (long) notes.push(`long: ${long}`);
						console.log(`${day} ${name.padEnd(14)} ${String(steps.length).padStart(5)} steps ${(plan.total / 1000).toFixed(1).padStart(5)} s  merged ${plan.fit.merges} groups (up to ${plan.fit.most} rounds a beat)  ${[...fails, ...notes].join('; ')}`);
					}
					expect(fails).toEqual([]);
				});
			}
		});
	}
});

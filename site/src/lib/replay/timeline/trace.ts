/**
 * The trace files `aoc trace` writes, one per input: `site/src/extras/<year>/<day>/trace-<input>.json`.
 * A trace holds one run per traced version and part; a run is a list of steps, each tied to a line
 * of the original source and carrying what the picture needs.
 */

/** An input a trace runs on: an example, numbered as `aoc trace` numbers them, or the developer's own. */
export type InputName = `example-${number}` | 'mine';

const NAME = /^(example-[1-9]\d*|mine)$/;
export const isInputName = (name: string): name is InputName => NAME.test(name);

/** Examples first, by number, then the developer's input. */
const order = (name: InputName) => (name === 'mine' ? Infinity : Number(name.slice('example-'.length)));
export const byInputOrder = (a: InputName, b: InputName) => order(a) - order(b);

export interface Step<D = unknown> {
	line: number;
	data: D;
}

export interface Run<D = unknown> {
	version: number;
	part: number;
	/** How hot lines were sampled on the developer's input, such as "every pass". */
	sampled: string;
	steps: Step<D>[];
}

export interface Trace<D = unknown> {
	input: InputName;
	runs: Run<D>[];
}

/** Whether a trace is of the developer's input, where raw input and answers stay hidden. */
export const isMine = (trace: Pick<Trace, 'input'>) => trace.input === 'mine';

/** The run of a part in a version; the newest traced version of that part when that one was not traced. */
export function selectRun<D>(trace: Trace<D>, { part, version }: { part: number; version?: number | null }): Run<D> | undefined {
	const ofPart = trace.runs.filter((r) => r.part === part);
	return ofPart.find((r) => r.version === version) ?? ofPart.reduce<Run<D> | undefined>((best, r) => (!best || r.version > best.version ? r : best), undefined);
}

export const partsOf = (trace: Trace<unknown>) => [...new Set(trace.runs.map((r) => r.part))].sort((a, b) => a - b);

export const versionsOf = (trace: Trace<unknown>, part: number) =>
	[...new Set(trace.runs.filter((r) => r.part === part).map((r) => r.version))].sort((a, b) => a - b);

export type TraceModules = Record<string, () => Promise<unknown>>;

const PATH = /^\/src\/extras\/(\d+)\/(\d+)\/trace-(.+)\.json$/;

/**
 * Where traces come from: a map of lazy loaders keyed by file path, as `import.meta.glob` gives.
 * `inputs` lists a day's traced inputs (examples first) without loading any; `load` fetches one.
 */
export function traceSource(modules: TraceModules) {
	const byDay = new Map<string, Map<InputName, () => Promise<unknown>>>();
	for (const [path, load] of Object.entries(modules)) {
		const m = PATH.exec(path);
		if (!m || !isInputName(m[3])) continue;
		const key = `${Number(m[1])}/${Number(m[2])}`;
		if (!byDay.has(key)) byDay.set(key, new Map());
		byDay.get(key)!.set(m[3], load);
	}
	return {
		inputs(year: number, day: number): InputName[] {
			const day_ = byDay.get(`${year}/${day}`);
			return day_ ? [...day_.keys()].sort(byInputOrder) : [];
		},
		async load<D = unknown>(year: number, day: number, input: InputName): Promise<Trace<D> | null> {
			const load = byDay.get(`${year}/${day}`)?.get(input);
			return load ? ((await load()) as Trace<D>) : null;
		}
	};
}

/** Every day's traces, each loaded only when a replay asks for it. */
export const traces = traceSource(import.meta.glob('/src/extras/*/*/trace-*.json', { import: 'default' }));

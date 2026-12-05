/** The command line of `extras frames`; see docs/extras/tools.md. */

export type Mode = 'frozen' | 'real';

export type Action =
	| { kind: 'click' | 'hover' | 'waitfor'; selector: string }
	| { kind: 'wait'; ms: number }
	| { kind: 'press'; key: string }
	| { kind: 'seek'; step: number };

export interface Viewport {
	width: number;
	height: number;
}

export interface Options {
	mode: Mode;
	/** The page of this run; `paths` and `inputs` list every page of the call. */
	path: string;
	paths: string[];
	/** `--inputs`: each path is run once per replay input (`all` for every traced one), or null. */
	inputs: string[] | null;
	/** `--versions`: each of those once per code version (`?version=N`; `all` for every traced one), or null. */
	versions: string[] | null;
	/** The running site, or null to start or reuse this worktree's preview (`extras serve`). */
	base: string | null;
	actions: Action[];
	times: number[];
	/** `--for run`: capture through the replay's whole run (its length from `extras pace`). */
	forRun: boolean;
	/** The picture step, for `--for run`. */
	every: number;
	viewports: Viewport[];
	reduced: boolean;
	crop: string | null;
	/** The box the picture rules judge (sparse, hard edge); default the crop. */
	stage: string | null;
	text: string | null;
	watch: string | null;
	within: string | null;
	settle: number;
	jump: number;
	speed: number;
	/** Frozen passes: the step of the dense probe between pictures, in ms. */
	probeEvery: number;
	/** Real passes: also write a WebM of the run. */
	video: boolean;
	/** Real passes: also compare frozen frames with the playing ones. */
	seek: boolean;
	name: string;
	out: string;
}

/** `extras frames kit`: every demo on /kit, with lint, at every viewport. */
export interface KitOptions {
	base: string | null;
	viewports: Viewport[];
	/** Demo names to run, or null for all. */
	only: string[] | null;
	span: number;
	every: number;
	settle: number;
	video: boolean;
	seek: boolean;
	/** Demos run side by side. */
	parallel: number;
	out: string;
}

export const USAGE = `extras frames <frozen|real> <path> [<path> ...] [flags]
extras frames kit [--only Name,Name] [--for <ms>] [--every <ms>] [--viewports ..] [--video] [--no-seek]
                  [--parallel <n>] [--base <url>] [--out <dir>]

  Several paths, --inputs or --versions run one after another in one call and end with summary.txt.
  --base <url>          a site already running (default: this worktree's preview, started, reused
                        and rebuilt when stale as by extras serve)
  --inputs <a,b|all>    run each path once per replay input (example-1,mine; all: every trace)
  --versions <1,2|all>  run each of those once per code version (?version=N; all: every traced one)
  --do <action>         before capturing, repeatable: click:<sel> hover:<sel> waitfor:<sel>
                        wait:<ms> press:<key> seek:<step>
  --at <ms,ms,...>      capture times after the last action
  --every <ms>          capture every so many ms (with --for)
  --for <ms|run>        how long to capture (default 1600 frozen, 2000 real); run: the replay's
                        whole run for that input and version, plus a second
  --viewports <WxH,..>  default 1440x900,390x844
  --reduced             also capture under prefers-reduced-motion and report what still moves
  --crop <sel>          capture one element
  --stage <sel>         the box the picture rules (sparse, hard-edge) judge (default: the crop)
  --text <sel>          also write the element as text per picture, with its colours and their
                        palette tokens (text/<viewport>.txt)
  --watch <sel>         elements to report on (default: every element with an animation)
  --within <sel>        report watched elements that leave this box (default: the viewport)
  --settle <ms>         wait after the page loads, before actions (default 800)
  --jump <px>           smallest one frame change that can be a jump (default 3)
  --speed <px/ms>       movement speed to report (default 3)
  --probe-every <ms>    frozen: probe step between pictures, for jump and jerk (default 16)
  --video               real: also write the run as a WebM
  --seek                real: also compare frozen frames with playing ones (seek equals play)
  --name <name>         output folder name (default from the path and mode)
  --out <dir>           output folder (default /tmp/extras-frames/<name>); with several runs, each
                        gets a folder inside it`;

function numbers(value: string, flag: string): number[] {
	const list = value.split(',').map((part) => Number(part.trim()));
	if (list.some((n) => !Number.isFinite(n))) throw new Error(`${flag} wants numbers, got "${value}"`);
	return list;
}

function action(value: string): Action {
	const at = value.indexOf(':');
	const kind = at === -1 ? value : value.slice(0, at);
	const arg = at === -1 ? '' : value.slice(at + 1);
	if (!arg) throw new Error(`--do ${value}: missing the part after "${kind}:"`);
	switch (kind) {
		case 'click':
		case 'hover':
		case 'waitfor':
			return { kind, selector: arg };
		case 'wait':
			return { kind, ms: numbers(arg, '--do wait')[0] };
		case 'press':
			return { kind, key: arg };
		case 'seek':
			return { kind, step: numbers(arg, '--do seek')[0] };
		default:
			throw new Error(`--do ${value}: unknown action "${kind}"`);
	}
}

/** `--versions 1,2` or `all` (kept as the word, resolved per day by the caller). */
function versionList(value: string | null): string[] | null {
	if (value === null) return null;
	const list = value.split(',').map((v) => v.trim()).filter(Boolean);
	if (list.some((v) => v !== 'all' && !/^\d+$/.test(v))) throw new Error(`--versions wants version numbers or all, got "${value}"`);
	return list;
}

function viewports(value: string): Viewport[] {
	return value.split(',').map((part) => {
		const match = /^(\d+)x(\d+)$/.exec(part.trim());
		if (!match) throw new Error(`--viewports wants WxH, got "${part}"`);
		return { width: Number(match[1]), height: Number(match[2]) };
	});
}

/** A folder name from a page path: `/2026/1?step=4` becomes `2026-1-step-4`. */
export function slug(path: string): string {
	return path.replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '') || 'home';
}

/** Capture times every `every` ms from 0 through `span`. */
export function spaced(every: number, span: number): number[] {
	if (every <= 0) throw new Error('--every must be above 0');
	const times: number[] = [];
	for (let t = 0; t <= span + 1e-9; t += every) times.push(Math.round(t));
	return times;
}

/** Flags into a map of their values; switches get one empty value. */
function readFlags(rest: string[], switches: Set<string>, known: Set<string>): Map<string, string[]> {
	const flags = new Map<string, string[]>();
	for (let i = 0; i < rest.length; i++) {
		const flag = rest[i];
		if (!flag.startsWith('--')) throw new Error(`unexpected "${flag}"\n\n${USAGE}`);
		if (switches.has(flag)) {
			flags.set(flag, ['']);
			continue;
		}
		const value = rest[++i];
		if (value === undefined) throw new Error(`${flag} needs a value`);
		flags.set(flag, [...(flags.get(flag) ?? []), value]);
	}
	for (const flag of flags.keys()) if (!known.has(flag) && !switches.has(flag)) throw new Error(`unknown flag ${flag}\n\n${USAGE}`);
	return flags;
}

export function parseKit(argv: string[]): KitOptions {
	// `--serve` is what every run does now; it is still accepted so older commands keep working.
	const flags = readFlags(argv, new Set(['--serve', '--video', '--no-seek']), new Set(['--only', '--for', '--every', '--viewports', '--settle', '--parallel', '--base', '--out']));
	const one = (flag: string) => flags.get(flag)?.at(-1) ?? null;
	const num = (flag: string, fallback: number) => (one(flag) === null ? fallback : numbers(one(flag)!, flag)[0]);
	return {
		base: one('--base'),
		viewports: viewports(one('--viewports') ?? '1440x900,390x844'),
		only: one('--only')?.split(',').map((n) => n.trim()).filter(Boolean) ?? null,
		span: num('--for', 6000),
		every: num('--every', 100),
		settle: num('--settle', 800),
		video: flags.has('--video'),
		seek: !flags.has('--no-seek'),
		parallel: Math.max(1, num('--parallel', 3)),
		out: one('--out') ?? '/tmp/extras-frames/kit'
	};
}

export function parseArgs(argv: string[]): Options {
	const [mode, ...words] = argv;
	if (mode !== 'frozen' && mode !== 'real') throw new Error(`the first word is the mode, frozen or real\n\n${USAGE}`);
	const firstFlag = words.findIndex((w) => w.startsWith('--'));
	const paths = firstFlag === -1 ? words : words.slice(0, firstFlag);
	const rest = firstFlag === -1 ? [] : words.slice(firstFlag);
	if (!paths.length) throw new Error(`missing the page path, such as /2026/1\n\n${USAGE}`);
	const path = paths[0];

	// `--serve` is what every run does now; it is still accepted so older commands keep working.
	const flags = readFlags(
		rest,
		new Set(['--serve', '--reduced', '--video', '--seek']),
		new Set(['--base', '--inputs', '--versions', '--do', '--at', '--every', '--for', '--viewports', '--crop', '--stage', '--text', '--watch', '--within', '--settle', '--jump', '--speed', '--probe-every', '--name', '--out'])
	);
	const one = (flag: string) => flags.get(flag)?.at(-1) ?? null;

	const forRun = one('--for') === 'run';
	if (forRun && one('--at') !== null) throw new Error('--for run and --at do not go together');
	const span = one('--for') === null || forRun ? (mode === 'frozen' ? 1600 : 2000) : numbers(one('--for')!, '--for')[0];
	const every = one('--every') === null ? (mode === 'frozen' ? 80 : 100) : numbers(one('--every')!, '--every')[0];
	const times = one('--at') === null ? spaced(every, span) : numbers(one('--at')!, '--at');
	const name = one('--name') ?? `${slug(path)}-${mode}`;

	return {
		mode,
		path,
		paths,
		inputs: one('--inputs')?.split(',').map((n) => n.trim()).filter(Boolean) ?? null,
		versions: versionList(one('--versions')),
		base: one('--base'),
		actions: (flags.get('--do') ?? []).map(action),
		forRun,
		every,
		times: [...new Set(times)].sort((a, b) => a - b),
		viewports: viewports(one('--viewports') ?? '1440x900,390x844'),
		reduced: flags.has('--reduced'),
		crop: one('--crop'),
		stage: one('--stage'),
		text: one('--text'),
		watch: one('--watch'),
		within: one('--within'),
		settle: one('--settle') === null ? 800 : numbers(one('--settle')!, '--settle')[0],
		jump: one('--jump') === null ? 3 : numbers(one('--jump')!, '--jump')[0],
		speed: one('--speed') === null ? 3 : numbers(one('--speed')!, '--speed')[0],
		probeEvery: one('--probe-every') === null ? 16 : numbers(one('--probe-every')!, '--probe-every')[0],
		video: flags.has('--video'),
		seek: flags.has('--seek'),
		name,
		out: one('--out') ?? `/tmp/extras-frames/${name}`
	};
}

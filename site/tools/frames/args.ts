/** The command line of `extras-frames`; see docs/extras/tools.md. */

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
	path: string;
	base: string;
	serve: boolean;
	actions: Action[];
	times: number[];
	viewports: Viewport[];
	reduced: boolean;
	crop: string | null;
	text: string | null;
	watch: string | null;
	within: string | null;
	settle: number;
	jump: number;
	speed: number;
	name: string;
	out: string;
}

export const USAGE = `extras-frames <frozen|real> <path> [flags]

  --base <url>          running preview (default http://localhost:4179)
  --serve               start vite preview on the base port for this run, stop it after
  --do <action>         before capturing, repeatable: click:<sel> hover:<sel> waitfor:<sel>
                        wait:<ms> press:<key> seek:<step>
  --at <ms,ms,...>      capture times after the last action
  --every <ms>          capture every so many ms (with --for)
  --for <ms>            how long to capture (default 1600 frozen, 2000 real)
  --viewports <WxH,..>  default 1440x900,390x844
  --reduced             also capture under prefers-reduced-motion and report what still moves
  --crop <sel>          capture one element
  --text <sel>          also dump the element's innerText per frame
  --watch <sel>         elements to report on (default: every element with an animation)
  --within <sel>        report watched elements that leave this box (default: the viewport)
  --settle <ms>         wait after the page loads, before actions (default 800)
  --jump <ratio>        size change between neighbouring frames to report (default 0.5)
  --speed <px/ms>       movement speed to report (default 3)
  --name <name>         output folder name (default from the path and mode)
  --out <dir>           output folder (default /tmp/extras-frames/<name>)`;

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

export function parseArgs(argv: string[]): Options {
	const [mode, path, ...rest] = argv;
	if (mode !== 'frozen' && mode !== 'real') throw new Error(`the first word is the mode, frozen or real\n\n${USAGE}`);
	if (!path || path.startsWith('--')) throw new Error(`missing the page path, such as /2026/1\n\n${USAGE}`);

	const flags = new Map<string, string[]>();
	const SWITCHES = new Set(['--serve', '--reduced']);
	for (let i = 0; i < rest.length; i++) {
		const flag = rest[i];
		if (!flag.startsWith('--')) throw new Error(`unexpected "${flag}"\n\n${USAGE}`);
		if (SWITCHES.has(flag)) {
			flags.set(flag, ['']);
			continue;
		}
		const value = rest[++i];
		if (value === undefined) throw new Error(`${flag} needs a value`);
		flags.set(flag, [...(flags.get(flag) ?? []), value]);
	}
	const KNOWN = new Set([...SWITCHES, '--base', '--do', '--at', '--every', '--for', '--viewports', '--crop', '--text', '--watch', '--within', '--settle', '--jump', '--speed', '--name', '--out']);
	for (const flag of flags.keys()) if (!KNOWN.has(flag)) throw new Error(`unknown flag ${flag}\n\n${USAGE}`);
	const one = (flag: string) => flags.get(flag)?.at(-1) ?? null;

	const span = one('--for') === null ? (mode === 'frozen' ? 1600 : 2000) : numbers(one('--for')!, '--for')[0];
	const every = one('--every') === null ? (mode === 'frozen' ? 80 : 100) : numbers(one('--every')!, '--every')[0];
	const times = one('--at') === null ? spaced(every, span) : numbers(one('--at')!, '--at');
	const name = one('--name') ?? `${slug(path)}-${mode}`;

	return {
		mode,
		path,
		base: one('--base') ?? 'http://localhost:4179',
		serve: flags.has('--serve'),
		actions: (flags.get('--do') ?? []).map(action),
		times: [...new Set(times)].sort((a, b) => a - b),
		viewports: viewports(one('--viewports') ?? '1440x900,390x844'),
		reduced: flags.has('--reduced'),
		crop: one('--crop'),
		text: one('--text'),
		watch: one('--watch'),
		within: one('--within'),
		settle: one('--settle') === null ? 800 : numbers(one('--settle')!, '--settle')[0],
		jump: one('--jump') === null ? 0.5 : numbers(one('--jump')!, '--jump')[0],
		speed: one('--speed') === null ? 3 : numbers(one('--speed')!, '--speed')[0],
		name,
		out: one('--out') ?? `/tmp/extras-frames/${name}`
	};
}

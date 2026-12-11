import { focusAxis, type Axis } from '#lib/replay/index.js';
import type { StageStep } from '#lib/replay/stage/index.js';

/**
 * Day 11's model: the warehouse hall at every step of a run, as a pure fold over the trace. The hall
 * is one number line. Part 1 has a needle (`acc`) and the fixtures of the instruction at work: a gate
 * post at its threshold, a slide arrow or a mirror. Part 2 has the skyline of segments standing on the
 * line, the pieces in the air while a pass applies its instruction, the change rail under the line
 * while `flatten` sums the pieces back up, and the new blocks rising as its sweep goes along.
 *
 * On the developer's input the trace holds no values: places are bins of a symmetric log scale (400
 * from -1e17 to 1e17, `unbin` gives a value back at about a fifth of its size) and a block only knows
 * whether it is deeper than one. The hall draws them on the matching symmetric log axis.
 */

/** One line of the backup printout, as the trace gives it. `value`, `than` are null on the developer's input. */
export interface Row {
	op: '+' | '-';
	value?: number | null;
	/** `value / 2`, where a `-` line's mirror stands. */
	mirror?: number;
	if?: '<' | '>';
	than?: number | null;
	/** Where the gate post stands: half a shelf past the threshold, between the shelves it lets through and the ones it stops. */
	gate?: number;
}

/** A standing block of the skyline: shelves `from..to`, inclusive, `count` deep (on the developer's input 2 means deeper than one). */
export interface Block {
	key: string;
	from: number;
	to: number;
	count: number;
}

/** A piece in the air during a pass: shelves `from..to` and the count it carries. */
export interface Piece {
	key: string;
	from: number;
	to: number;
	count: number;
	/** Lifted, not yet cut; the working side of its gate (it slides or flips); the passive side (it stays). */
	role: 'lift' | 'work' | 'rest';
	/** Where it stood before this step's move (its own move only; the same as `from..to` otherwise). */
	src: [number, number];
	/** How it moves on this step, if it does. */
	how: 'slide' | 'flip' | null;
	/** Its row in the air, counted up from the skyline. */
	lane: number;
	/** Its left tick has dropped onto the rail; with `gone`, both have and it switches off on this step. */
	ticked: boolean;
	gone: boolean;
}

export interface Tick {
	at: number;
	sum: number;
}

export type Event =
	| 'parse'
	| 'pointer'
	| 'check'
	| 'slide'
	| 'flip'
	| 'end'
	| 'open'
	| 'band'
	| 'lift'
	| 'reach'
	| 'cut'
	| 'side'
	| 'whole'
	| 'slide2'
	| 'flip2'
	| 'stay'
	| 'hang'
	| 'tickL'
	| 'tickR'
	| 'sweep'
	| 'gap'
	| 'stretch'
	| 'rise'
	| 'skyline'
	| 'move'
	| 'settle'
	| 'filter';

export function eventOf(step: StageStep): Event {
	const d = step.data ?? {};
	switch (step.line) {
		case 63:
		case 90:
		case 170:
			return 'pointer';
		case 64:
		case 91:
			return 'check';
		case 65:
			return 'slide';
		case 92:
			return 'flip';
		case 157:
		case 174:
			return 'end';
		case 167:
			return 'open';
		case 169:
			return 'band';
		case 171:
			return 'pieces' in d ? 'move' : 'lift';
		case 69:
		case 96:
			return 'reach';
		case 28:
		case 41:
			return 'cut';
		case 25:
		case 26:
		case 38:
		case 39:
			return 'side';
		case 48:
			return 'whole';
		case 73:
			return 'slide2';
		case 100:
			return 'flip2';
		case 77:
		case 104:
			return 'stay';
		case 172:
			return 'segments' in d ? 'settle' : 'hang';
		case 186:
			return 'tickL';
		case 187:
			return 'tickR';
		case 194:
			return 'sweep';
		case 195:
			return 'gap';
		case 198:
			return 'stretch';
		case 200:
			return 'rise';
		case 203:
			return 'skyline';
		case 173:
			return 'filter';
		default:
			return 'parse';
	}
}

/** The bins of the developer's trace: 400 across a symmetric log scale from -1e17 to 1e17. */
export const BINS = 400;
const DECADES = 17;
/** A value back from its bin, at about a fifth of its size either way. */
export function unbin(b: number): number {
	const k = b - BINS / 2;
	return Math.sign(k) * (10 ** ((Math.abs(k) * DECADES) / (BINS / 2)) - 1);
}

/** The value a traced place stands for. */
const place = (v: unknown, mine: boolean): number => (typeof v === 'number' ? (mine ? unbin(v) : v) : 0);
const span = (a: unknown, mine: boolean): [number, number] => {
	const r = Array.isArray(a) ? a : [0, 0];
	return [place(r[0], mine), place(r[1], mine)];
};

/** A row with its places as values (a bin read back on the developer's input). */
export function rowOf(raw: unknown, mine: boolean): Row | null {
	if (!raw || typeof raw !== 'object') return null;
	const r = raw as Row;
	return { ...r, ...(r.mirror !== undefined ? { mirror: place(r.mirror, mine) } : {}), ...(r.gate !== undefined ? { gate: place(r.gate, mine) } : {}) };
}

/** The printout's rows for a part: one per line of the input, as the parse read them. */
export function rowsOf(steps: readonly StageStep[], part: number, mine: boolean): Row[] {
	const out: Row[] = [];
	for (const s of steps) if (s.part === part && eventOf(s) === 'parse') out.push(rowOf(s.data.row, mine) ?? { op: '+' });
	return out;
}

/** The hall at one step. */
export interface Hall {
	part: number;
	ev: Event;
	/** The pass of the fold (1 based); 0 before it starts. */
	pass: number;
	row: Row | null;
	/** Part 1: the needle, where it stood before this step, and whether the gate let it through. */
	acc: number;
	from: number;
	check: boolean | null;
	/** Part 2: the band has rolled out. */
	opened: boolean;
	skyline: Block[];
	air: Piece[];
	ticks: Tick[];
	cursor: number | null;
	count: number | null;
	/** The block the sweep changed on this step (rose or stretched). */
	built: string | null;
	/** The stacks `filter` keeps, once it has run. */
	hits: string[] | null;
	/** The axis the hall is drawn on at this step. */
	domain: [number, number];
	focus: [number, number];
	share: number;
}

const START = 2026;

/** Lanes in the air: each piece takes the lowest lane where it overlaps no piece before it. */
function lanes(air: Piece[]): Piece[] {
	const placed: Piece[] = [];
	for (const p of air) {
		let lane = 0;
		while (placed.some((q) => q.lane === lane && q.from <= p.to && p.from <= q.to)) lane++;
		placed.push({ ...p, lane });
	}
	return placed;
}

/** The air at rest: every piece where it stands, so only this step's own change moves. */
const still = (air: Piece[]): Piece[] => air.filter((q) => !q.gone).map((q) => ({ ...q, src: [q.from, q.to], how: null }));

/** The symmetric log axis the developer's input is drawn on. */
const LOG_FOCUS: [number, number] = [-1, 1];
const LOG_SHARE = 0.495;

/** A window around values, padded so they fill `fill` of the lamp's pool, at least `least` wide. */
function frame(lo: number, hi: number, fill = 0.6, least = 12): [number, number] {
	const w = Math.max(least, (hi - lo) / fill);
	const c = (lo + hi) / 2;
	return [c - w / 2, c + w / 2];
}

const fixturesOf = (steps: readonly StageStep[], part: number, mine: boolean): number[] => {
	const out: number[] = [START];
	for (const r of rowsOf(steps, part, mine)) {
		if (r.gate !== undefined) out.push(r.gate);
		if (r.mirror !== undefined) out.push(r.mirror);
	}
	return out;
};

const block = (g: unknown[], key: string, mine: boolean): Block => ({ key, from: place(g[0], mine), to: place(g[1], mine), count: mine ? (Number(g[2]) ? 2 : 1) : Number(g[2]) });

/**
 * Every step's hall, for one run (both parts joined). Part 1's window holds still, fitted to the run's
 * needle, gates and mirrors; part 2's frames the instruction at work and the deep stacks, holding while
 * they sit in its middle 60% and re-framing when they leave it or shrink under a quarter of it.
 */
export function halls(steps: readonly StageStep[], mine: boolean): Hall[] {
	const p1 = fixturesOf(steps, 1, mine);
	for (const s of steps) if (s.part === 1 && typeof s.data.acc === 'number') p1.push(place(s.data.acc, mine));
	const focus1: [number, number] = mine ? LOG_FOCUS : frame(Math.min(...p1), Math.max(...p1), 0.86);
	const reach = 10 ** Math.ceil(Math.log10(Math.max(10, ...p1.map(Math.abs))) + 0.5);
	const w1 = focus1[1] - focus1[0];
	const domain1: [number, number] = mine ? [-reach, reach] : [focus1[0] - 1000 * w1, focus1[1] + 1000 * w1];
	const p2 = fixturesOf(steps, 2, mine);
	const focus2: [number, number] = mine ? LOG_FOCUS : frame(Math.min(...p2), Math.max(...p2), 0.86);
	// Stacks past ten times the farthest fixture lie in the tails; the camera leaves them there.
	const far = 10 * Math.max(10, ...p2.map(Math.abs));

	const out: Hall[] = [];
	let h: Hall = {
		part: 1,
		ev: 'parse',
		pass: 0,
		row: null,
		acc: START,
		from: START,
		check: null,
		opened: false,
		skyline: [],
		air: [],
		ticks: [],
		cursor: null,
		count: null,
		built: null,
		hits: null,
		domain: domain1,
		focus: focus1,
		share: mine ? LOG_SHARE : 0.1
	};
	let built = 0;
	let lifted = '';
	for (const s of steps) {
		const ev = eventOf(s);
		const d = s.data ?? {};
		h = { ...h, ev, part: s.part, built: null, from: h.acc, air: still(h.air) };
		if (s.part === 1) {
			if (ev === 'pointer') h = { ...h, pass: Number(d.pass), row: rowOf(d.instruction, mine), acc: place(d.acc, mine), from: place(d.acc, mine), check: null };
			else if (ev === 'check') h = { ...h, check: Boolean(d['condition.check(acc)']) };
			else if (ev === 'slide' || ev === 'flip') h = { ...h, acc: place(d.acc, mine) };
		} else {
			switch (ev) {
				case 'parse':
					h = { ...h, pass: 0, row: null, check: null };
					break;
				case 'open':
					h = { ...h, opened: true, domain: [-Number(d.bound), Number(d.bound)], focus: focus2 };
					break;
				case 'band':
					h = { ...h, skyline: ((d.segments as unknown[][]) ?? []).map((g, i) => block(g, `k0.${i}`, mine)) };
					break;
				case 'pointer':
					h = { ...h, pass: Number(d.pass), row: rowOf(d.instruction, mine), air: [], ticks: [], cursor: null, count: null };
					built = 0;
					break;
				case 'lift': {
					const seg = Number(d.seg);
					const [from, to] = span(d['segment.range'], mine);
					lifted = `s${h.pass}.${seg}`;
					const piece: Piece = { key: lifted, from, to, count: Number(d['segment.count']), role: 'lift', src: [from, to], how: null, lane: 0, ticked: false, gone: false };
					h = { ...h, skyline: h.skyline.filter((b) => !(b.from === from && b.to === to)), air: lanes([...h.air, piece]) };
					break;
				}
				case 'cut':
				case 'side':
				case 'whole': {
					const parent = h.air.find((q) => q.key === lifted);
					if (!parent) break;
					const kids: Piece[] = [];
					if (d.applyingRange) {
						const [from, to] = span(d.applyingRange, mine);
						kids.push({ ...parent, key: `${lifted}.a`, from, to, src: [from, to], role: 'work' });
					}
					if (d.passiveRange) {
						const [from, to] = span(d.passiveRange, mine);
						kids.push({ ...parent, key: `${lifted}.p`, from, to, src: [from, to], role: 'rest' });
					}
					h = { ...h, air: lanes(h.air.flatMap((q) => (q.key === lifted ? kids : [q]))) };
					break;
				}
				case 'slide2':
				case 'flip2': {
					const [from, to] = span(d.to, mine);
					const how = ev === 'slide2' ? 'slide' : 'flip';
					h = { ...h, air: lanes(h.air.map((q) => (q.key === `${lifted}.a` ? { ...q, from, to, how } : q))) };
					break;
				}
				case 'tickL':
				case 'tickR': {
					const [from, to] = span(d.range, mine);
					const count = Number(d.count);
					const at = ev === 'tickL' ? from : to + 1;
					const sum = (h.ticks.find((k) => k.at === at)?.sum ?? 0) + (ev === 'tickL' ? count : -count);
					const ticks = [...h.ticks.filter((k) => k.at !== at), { at, sum }].sort((x, y) => x.at - y.at);
					const i = h.air.findIndex((q) => q.from === from && q.to === to && q.ticked === (ev === 'tickR'));
					h = { ...h, ticks, air: h.air.map((q, j) => (j === i ? (ev === 'tickL' ? { ...q, ticked: true } : { ...q, gone: true }) : q)) };
					break;
				}
				case 'sweep':
					h = { ...h, cursor: Number(d.start), count: Number(d.count) };
					break;
				case 'stretch': {
					const [from, to, count] = d.block as number[];
					const last = h.skyline.at(-1);
					if (last) h = { ...h, skyline: [...h.skyline.slice(0, -1), { ...last, from, to, count }], built: last.key };
					break;
				}
				case 'rise': {
					const [from, to, count] = d.block as number[];
					const key = `k${h.pass}.${built++}`;
					h = { ...h, skyline: [...h.skyline, { key, from, to, count }], built: key };
					break;
				}
				case 'skyline':
					h = { ...h, skyline: ((d.segments as unknown[][]) ?? []).map((g, i) => block(g, h.skyline[i]?.key ?? `k${h.pass}.${i}`, mine)), air: [], ticks: [], cursor: null, count: null };
					break;
				case 'move': {
					// A pass traced in one step (every pass on the developer's input, the passes the example does
					// not feature): each piece with its segment, how it moved, where it stood and where it lands,
					// and on the example its count.
					const air: Piece[] = ((d.pieces as number[][]) ?? []).map(([seg, kind, a, b, c, e, n], i) => {
						const src: [number, number] = [place(a, mine), place(b, mine)];
						const to = kind ? [place(c, mine), place(e, mine)] : src;
						return { key: `m${h.pass}.${seg}.${i}`, from: Math.min(...to), to: Math.max(...to), count: mine ? 1 : Number(n ?? 1), role: kind ? 'work' : 'rest', src, how: kind === 1 ? 'slide' : kind === 2 ? 'flip' : null, lane: 0, ticked: false, gone: false };
					});
					h = { ...h, skyline: [], air: lanes(air) };
					break;
				}
				case 'settle':
					// The pieces land into the new skyline over this beat; the air is empty after it.
					h = { ...h, skyline: ((d.segments as unknown[][]) ?? []).map((g, i) => block(g, `k${h.pass}.${i}`, mine)), air: [] };
					break;
				case 'filter': {
					const hits = ((d.hits as unknown[][]) ?? []).map((g) => block(g, '', mine));
					h = { ...h, row: null, hits: h.skyline.filter((b) => hits.some((x) => x.from === b.from && x.to === b.to)).map((b) => b.key) };
					break;
				}
				default:
					break;
			}
			// The camera: the window holds while what it frames sits in its middle 60%, and re-frames otherwise.
			if (!mine && h.opened && ev !== 'open') h = { ...h, focus: aim(h, far) };
		}
		out.push(h);
	}
	return out;
}

/** What the part 2 camera frames on a step: the instruction's fixtures and the deep stacks near them. */
function aim(h: Hall, far: number): [number, number] {
	const want: number[] = [];
	if (h.row?.gate !== undefined) want.push(h.row.gate);
	if (h.row?.mirror !== undefined) want.push(h.row.mirror);
	if (h.hits) want.push(START);
	const near = (v: number) => Math.abs(v) < far;
	for (const b of h.skyline) if (b.count >= 2 && near(b.from) && near(b.to)) want.push(b.from, b.to + 1);
	// A piece moving on this step is framed where it starts as well as where it lands, so the whole move stays in view.
	for (const q of h.air) if (q.count >= 2 && near(q.from) && near(q.to)) want.push(q.from, q.to + 1, ...(q.how && near(q.src[0]) && near(q.src[1]) ? [q.src[0], q.src[1] + 1] : []));
	if (!want.length) return h.focus;
	const lo = Math.min(...want);
	const hi = Math.max(...want);
	const [f0, f1] = h.focus;
	const w = f1 - f0;
	const edge = w * 0.2;
	const inside = lo >= f0 + edge && hi <= f1 - edge;
	const big = hi - lo >= w * 0.25 || w <= 14;
	return inside && big ? h.focus : frame(lo, hi, 0.5);
}

/** The axis of a hall over `[x0, x1]` px. */
export const axisOf = (h: Hall, x0: number, x1: number): Axis => focusAxis(h.domain, h.focus, [x0, x1], { share: h.share });

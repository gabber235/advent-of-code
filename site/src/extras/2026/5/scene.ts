/**
 * 2026, day 5, Rhythmic Factory: the comic panel. The break room microwave sits at the top, three odd
 * keys set in its top edge; under it a chart grows of every number found so far, from the blank `0`.
 * An Elf's mitten (`V`) jabs the keys in turn, and each jab is tried on every number the last round
 * found at once: a number the key turns into something new grows a branch to it in the key's colour
 * and types in, lit; a number the key leaves alone shrugs (dims and comes back); a number found
 * already only pings. After each round the numbers that were pressed settle, and the microwave's timer
 * ticks down a press.
 *
 * Idle (part 1): three rounds, the timer runs out (`0:00`) and beeps; a beam clears the chart.
 * Hover (part 2): the timer goes blank (`-:--`), so the rounds go on, and now the screen is the limit:
 * the chart's bottom row holds four digits, and a `[1]` press that would make a fifth hits the edge
 * under it, which flares red, and does nothing. The search ends when a round finds nothing new, and
 * every number in reach flares.
 *
 * The keys are made up for the panel; nothing comes from a puzzle input. `[1]` types a 1 on the end,
 * `[0>2]` turns every 0 into a 2, `[2>7]` every 2 into a 7, so every number lands on a grid: its first
 * digit picks the column (1, 2, 7) and its length the row. Checked by hand (each round presses the
 * three keys in order on the numbers the round started from):
 *
 * | round | `[1]`                         | `[0>2]`        | `[2>7]`                      |
 * | 1     | 0 to 1                        | 0 to 2         | 0 shrugs                     |
 * | 2     | 1, 2 to 11, 21                | 1, 2 shrug     | 1 shrugs, 2 to 7             |
 * | 3     | 11, 21, 7 to 111, 211, 71     | all shrug      | 21 to 71, found already      |
 * | 4 (h) | 111, 211, 71 to 1111, 2111, 711 | all shrug    | 211 to 711, found already    |
 * | 5 (h) | 1111, 2111 refused; 711 to 7111 | all shrug    | 2111 to 7111, found already  |
 * | 6 (h) | 7111 refused                  | 7111 shrugs    | 7111 shrugs; nothing new     |
 *
 * Core: 21 by 14 cells. Row 0 the mitten, rows 1 to 3 the microwave (keys in its top edge, the
 * turntable and the timer in its face), rows 4 to 12 the chart (a number row every other row, branches
 * between), row 13 the four digit edge. Around it the factory goes on: pipes above, stamping presses
 * at the sides dropping on a 640 ms beat, a conveyor below.
 *
 * Tones, one job each: the keys and their branches `ice` (`[1]`), `violet` (`[0>2]`), `orchid`
 * (`[2>7]`); numbers being pressed or just found `warm`, settled ones `mid`; the timer `cool`; the
 * refusing edge `red`; the clearing beam `ice`; the mitten `text`; the factory `line` and `dim`.
 *
 * | motion (one press)                                            | ms, idle | fast |
 * | the mitten slides to its key, easing in and out, 40 ms a cell | to 160   | 80   |
 * |   (35 fast): 6 cells 240 (210), the 12 back to `[1]` 480      |          |      |
 * |   (420); a press waits when its trip needs longer             |          |      |
 * | jab: the mitten squashes (`w`), the key steps up to a flare   | 160, 150 | 80   |
 * |   and back down                                               |          |      |
 * | each number answers, 70 ms apart (35 fast), left to right:    | from 300 | 140  |
 * |   new: the branch draws in (100), the number types (35 a      |          |      |
 * |   digit), flares and settles to lit                           |          |      |
 * |   no change: dims a step, back after 300 (220 fast)           |          |      |
 * |   found already: a dim branch reaches it, it pings, the       |          |      |
 * |   branch pulls back (100 + 200 + 150)                         |          |      |
 * |   refused: a branch drops into the edge, the edge flares red  | 380, then a shrug |
 * |   and steps back, the next answer waits 420                   |          |      |
 * | a press lasts 640 (280 fast) or until its answers are drawn   |          |      |
 *
 * | loop  | beats                                                         | ms     |
 * | idle  | rest 300; three rounds, each three presses and a tick (the    | 8860   |
 * |       | pressed numbers settle, the timer types the next digit, 250); |        |
 * |       | the beep (1000, `STILL` at 7560 in it); the beam clears       |        |
 * |       | (600); `0:03` retyped (200)                                   |        |
 * | hover | the timer flicks blank (500); rounds 1 to 3 fast, 4 to 6 a    | 13087  |
 * |       | little quicker than idle, each followed by a settle (120);    |        |
 * |       | every number flares in turn (900); hold (1000, `HOVER_STILL`  |        |
 * |       | at 11787); the beam clears (600); `0:03` retyped (200)        |        |
 */
import { Beats, Canvas, asciiLine, lineShare, quadInOut, place, scroll, wrap, type GlowStep, type Tone } from '#lib/scene.js';

export const core = { cols: 21, rows: 14 };

// Rows of the core, top to bottom.
const MITTEN = 0;
const TOP = 1;
const FACE = 2;
const BASE = 3;
/** The blank screen's `0`; a number of n digits sits n number rows below it. */
const START = 4;
const EDGE = 13;
const LIMIT = 4;

/** The microwave's top edge, with the three keys set in it. */
const TOP_ROW = '.-[1]--[0>2]-[2>7]--.';

interface Key {
	label: string;
	/** The key's middle column, which is also the column of the numbers it leads to most. */
	x: number;
	tone: Tone;
	apply: (s: string) => string;
}
const KEYS: Key[] = [
	{ label: '1', x: 3, tone: 'ice', apply: (s) => (s === '0' ? '1' : s + '1') },
	{ label: '0>2', x: 9, tone: 'violet', apply: (s) => s.replaceAll('0', '2') },
	{ label: '2>7', x: 15, tone: 'orchid', apply: (s) => s.replaceAll('2', '7') }
];

/** The chart column a number starts in, by its first digit. */
const COL: Record<string, number> = { '0': 3, '1': 3, '2': 9, '7': 15 };
const pos = (s: string) => ({ x: COL[s[0]], y: s === '0' ? START : START + 2 * s.length });
const byCol = (a: string, b: string) => pos(a).x - pos(b).x;

type Cell = { x: number; y: number; ch: string };

/** The branch a key draws from one number to the next, from its source end. */
function branch(key: number, from: string, to: string): Cell[] {
	const p = pos(from);
	const q = pos(to);
	if (key === 0) return [{ x: p.x, y: p.y + 1, ch: '|' }];
	if (key === 1) {
		// The elbow from the blank `0` down and across to the `2`.
		const y = p.y + 1;
		return [{ x: p.x + 1, y, ch: "'" }, ...asciiLine({ x: p.x + 2, y }, { x: q.x - 1, y }), { x: q.x, y, ch: '.' }];
	}
	const a = p.x + from.length + 1;
	const b = q.x - 2;
	return [...(a <= b ? asciiLine({ x: a, y: p.y }, { x: b, y: p.y }) : []), { x: q.x - 1, y: p.y, ch: '>' }];
}

interface Pace {
	/** When the mitten reaches its key and jabs, from the press's start. */
	slide: number;
	/**
	 * How long the mitten takes for 12 cells (the trip back to `[1]`); a trip of 6 cells takes half. Slow
	 * enough that on its ease in and out it never moves more than about a cell a frame.
	 */
	cross: number;
	/** How long the mitten stays squashed. */
	press: number;
	/** The key's glow steps after the jab, as ends: lit, bright, flare, bright, lit, then lit at rest. */
	flare: readonly number[];
	/** When the first number answers, and the gap to the next. */
	answers: number;
	stagger: number;
	link: number;
	type: number;
	shrug: number;
	/** The shortest press. */
	base: number;
}
const NORMAL: Pace = { slide: 160, cross: 480, press: 80, flare: [20, 50, 90, 120, 150], answers: 300, stagger: 70, link: 100, type: 35, shrug: 300, base: 640 };
/** Hover rounds 4 to 6: new to the viewer, so every answer reads, but a little quicker than idle. */
const MID: Pace = { slide: 120, cross: 440, press: 60, flare: [20, 45, 80, 105, 130], answers: 220, stagger: 60, link: 90, type: 30, shrug: 240, base: 460 };
const FAST: Pace = { slide: 80, cross: 420, press: 50, flare: [20, 40, 70, 90, 110], answers: 140, stagger: 35, link: 50, type: 18, shrug: 220, base: 280 };
/** A refusal: the branch drops into the edge, it flares and steps back; then the number shrugs. */
const REFUSE_MS = 380;
/** The wait after a refusal before the next number answers, so each refusal reads on its own. */
const REFUSE_SLOT = 420;
/** A shrug that would end this close to its number settling stays down instead of bobbing. */
const SETTLE_GAP = 250;
const FOUND_MS = 200;
const PULL_MS = 150;
const BEEP_MS = 1000;
const WIPE_ROW_MS = 60;
/** The beam starts on the bottom number row and ends in the microwave's base. */
const WIPE_MS = (EDGE - 1 - BASE + 1) * WIPE_ROW_MS;
const CASCADE_MS = 900;
const CASCADE_STAGGER = 50;

type Beat = { kind: 'rest' | 'tick' | 'settle' | 'beep' | 'wipe' | 'retype' | 'flick' | 'cascade' | 'hold' } | { kind: 'press'; key: number; jab: number; pace: Pace };

interface Num {
	s: string;
	key: number;
	from: string;
	/** When its branch starts to draw. */
	born: number;
	link: number;
	type: number;
	/** When it settles to `mid`, after the round that pressed it. */
	settle: number;
}

/** A loop laid out as beats, with every number, answer and mitten move it holds. */
class Loop extends Beats<Beat> {
	nums = new Map<string, Num>([['0', { s: '0', key: -1, from: '', born: -Infinity, link: 0, type: 0, settle: Infinity }]]);
	shrugs: { s: string; start: number; end: number }[] = [];
	agains: { key: number; from: string; to: string; start: number; link: number }[] = [];
	refuses: { s: string; start: number }[] = [];
	moves: { from: number; to: number; start: number; end: number }[] = [];
	/** Timer edits: at a time, the character at a place of `0:03` changes. */
	edits: { at: number; pos: number; ch: string }[] = [];
	presses: { key: number; jab: number; pace: Pace }[] = [];
	beep = -1;
	wipe = -1;
	cascade = Infinity;
	private mx = KEYS[2].x;
	private free = 0;

	/** @param upAt when the blank `0` lights for the first round */
	constructor(readonly upAt: number) {
		super();
	}

	/** One round: the three keys on the numbers the last round found; returns the new ones. */
	round(values: string[], pace: Pace, limit: boolean): string[] {
		const found: string[] = [];
		KEYS.forEach((_, k) => this.press(k, values, pace, limit, found));
		for (const v of values) this.nums.get(v)!.settle = this.length;
		return found.sort(byCol);
	}

	private press(k: number, values: string[], pace: Pace, limit: boolean, found: string[]) {
		const key = KEYS[k];
		const cells = Math.abs(key.x - this.mx);
		const dur = (pace.cross * cells) / 12;
		// The trip leaves once the last jab is done; when that leaves too little room, the press waits.
		const late = this.free + dur - (this.length + pace.slide);
		if (cells && late > 0) this.push(late, { kind: 'rest' });
		const start = this.length;
		const jab = start + pace.slide;
		if (cells) {
			this.moves.push({ from: this.mx, to: key.x, start: Math.max(this.free, jab - dur), end: jab });
			this.mx = key.x;
		}
		this.free = jab + pace.press;
		let off = 0;
		let end = start + pace.base;
		for (const v of values) {
			const at = start + pace.answers + off;
			const n = key.apply(v);
			off += pace.stagger;
			if (n === v) {
				this.shrugs.push({ s: v, start: at, end: at + pace.shrug });
				end = Math.max(end, at + 160);
			} else if (limit && n.length > LIMIT) {
				this.refuses.push({ s: v, start: at });
				this.shrugs.push({ s: v, start: at + REFUSE_MS, end: at + REFUSE_MS + pace.shrug });
				off += REFUSE_SLOT - pace.stagger;
				end = Math.max(end, at + REFUSE_MS + 40);
			} else if (this.nums.has(n)) {
				this.agains.push({ key: k, from: v, to: n, start: at, link: pace.link });
				end = Math.max(end, at + pace.link + FOUND_MS + PULL_MS + 40);
			} else {
				this.nums.set(n, { s: n, key: k, from: v, born: at, link: pace.link, type: pace.type, settle: Infinity });
				found.push(n);
				end = Math.max(end, at + pace.link + n.length * pace.type + 40);
			}
		}
		this.presses.push({ key: k, jab, pace });
		this.push(end - start, { kind: 'press', key: k, jab, pace });
	}
}

/** Idle: three rounds, the timer ticking down after each, the beep, the beam, the timer reset. */
function idleLoop() {
	const loop = new Loop(150);
	loop.push(300, { kind: 'rest' });
	let values = ['0'];
	for (let r = 0; r < 3; r++) {
		values = loop.round(values, NORMAL, false);
		const at = loop.push(250, { kind: 'tick' });
		loop.edits.push({ at: at + 60, pos: 3, ch: ' ' }, { at: at + 140, pos: 3, ch: String(2 - r) });
	}
	loop.beep = loop.hold(BEEP_MS, { kind: 'beep' });
	loop.wipe = loop.push(WIPE_MS, { kind: 'wipe' });
	const at = loop.push(200, { kind: 'retype' });
	loop.edits.push({ at, pos: 3, ch: ' ' }, { at: at + 100, pos: 3, ch: '3' });
	return loop;
}

/** Hover: the timer goes blank, the rounds run until nothing new turns up, every number flares. */
function hoverLoop() {
	const loop = new Loop(250);
	const f = loop.push(500, { kind: 'flick' });
	loop.edits.push({ at: f + 100, pos: 3, ch: '-' }, { at: f + 200, pos: 2, ch: '-' }, { at: f + 300, pos: 0, ch: '-' });
	let values = ['0'];
	for (let r = 0; values.length; r++) {
		values = loop.round(values, r < 3 ? FAST : MID, true);
		loop.push(120, { kind: 'settle' });
	}
	loop.cascade = loop.push(CASCADE_MS, { kind: 'cascade' });
	loop.hold(1000, { kind: 'hold' });
	loop.wipe = loop.push(WIPE_MS, { kind: 'wipe' });
	const at = loop.push(200, { kind: 'retype' });
	loop.edits.push({ at, pos: 0, ch: '0' }, { at: at + 60, pos: 2, ch: '0' }, { at: at + 120, pos: 3, ch: '3' });
	return loop;
}

const IDLE = idleLoop();
const HOVERING = hoverLoop();

export const PERIOD = IDLE.length;
export const HOVER = HOVERING.length;
/** At rest: the beep, the staircase of numbers lit, `0:00` on the timer. */
export const STILL = IDLE.held;
/** Under reduced motion, hovered: every number in reach lit, the timer blank. */
export const HOVER_STILL = HOVERING.held;

/** The numbers top left to bottom right: the order the hover's last flare runs in. */
const ORDER = [...HOVERING.nums.keys()].sort((a, b) => pos(a).y - pos(b).y || pos(a).x - pos(b).x);

interface Look {
	tone: Tone;
	glow?: GlowStep;
}

/** A glow climbing and falling through bounds: lit, bright, flare, bright, lit, then `rest`. */
function flareStep(u: number, ends: readonly number[], rest: GlowStep | undefined): GlowStep | undefined {
	const steps: GlowStep[] = [2, 3, 4, 3, 2];
	const i = ends.findIndex((e) => u < e);
	return u < 0 || i < 0 ? rest : steps[i];
}

/** How a number looks at `time`. */
function look(loop: Loop, n: Num, time: number): Look {
	if (time >= loop.cascade) {
		const u = time - loop.cascade - ORDER.indexOf(n.s) * CASCADE_STAGGER;
		if (u < 0) return { tone: 'mid' };
		return { tone: 'warm', glow: flareStep(u, [40, 80, 160, 220, 220], undefined) };
	}
	if (n.s === '0' && time < loop.upAt) return { tone: 'mid' };
	if (time >= n.settle) return { tone: 'mid' };
	for (const sh of loop.shrugs) if (sh.s === n.s && time >= sh.start && (time < sh.end || sh.end + SETTLE_GAP >= n.settle)) return { tone: 'mid' };
	for (const a of loop.agains) if (a.to === n.s && time >= a.start + a.link && time < a.start + a.link + FOUND_MS) return { tone: 'warm', glow: 3 };
	const typed = n.born + n.link + n.s.length * n.type;
	if (time < typed + 80) return { tone: 'warm', glow: 4 };
	if (time < typed + 160) return { tone: 'warm', glow: 3 };
	return { tone: 'warm' };
}

const PRESS_HEAD = '[###]';
const BELT = '==-===-==-=-';
/** The turntable's two spokes either side of its hub, a quarter turn at a time. */
const SPOKES = [
	['-', '-'],
	['\\', '/'],
	['|', '|'],
	['/', '\\']
];

export function frame(t: number, grid: { cols: number; rows: number }, hover: number | null) {
	const canvas = new Canvas(grid.cols, grid.rows);
	const { x: ox, y: oy } = place(grid, core);
	const set = (x: number, y: number, ch: string, tone: Tone, glow?: GlowStep) => canvas.set(ox + x, oy + y, ch, tone, glow);

	// The factory around the core. Above: pipes along the back wall.
	for (let y = 0; y < oy; y++) {
		const rel = oy - y;
		if (rel === 1) continue;
		for (let x = 0; x < grid.cols; x++) {
			const c = wrap(x - ox, 8);
			if (rel % 4 === 2) canvas.set(x, y, c === 0 ? 'o' : '=', 'line');
			else if (c === 4) canvas.set(x, y, '|', 'dim');
		}
	}

	// At the sides: stamping presses, fed from a pipe, dropping on the factory's beat (every other one
	// on the off beat), a whole number of beats per idle loop.
	const xs: number[] = [];
	for (let x0 = -7; x0 + ox >= 0; x0 -= 7) xs.push(x0);
	for (let x0 = core.cols + 2; ox + x0 + 5 <= grid.cols; x0 += 7) xs.push(x0);
	const beats = Math.max(1, Math.round(PERIOD / 640));
	const beat = PERIOD / beats;
	if (xs.length)
		for (let x = -ox; x < grid.cols - ox; x++) if (x < -1 || x > core.cols) set(x, MITTEN, xs.some((x0) => x0 + 2 === x) ? 'o' : '=', 'line');
	xs.forEach((x0, i) => {
		// Counted in beats from the loop's start, so the seam meets exactly.
		const u = (t / PERIOD) * beats + (i % 2) / 2;
		const down = (u - Math.floor(u)) * beat < 160;
		for (let y = MITTEN + 1; y < EDGE - 4; y++) set(x0 + 2, y, '|', 'dim');
		canvas.sprite(ox + x0, oy + EDGE - 4, ['.===.'], 'line');
		set(x0 + 2, EDGE - 3, '|', 'dim');
		if (down) set(x0 + 2, EDGE - 2, '|', 'dim');
		canvas.sprite(ox + x0, oy + EDGE - (down ? 1 : 2), [PRESS_HEAD], 'line');
		canvas.sprite(ox + x0, oy + EDGE, ['====='], 'line');
	});

	// Below: a conveyor drifting along, its rollers, the floor.
	const drift = scroll(t, BELT.length, { period: PERIOD, ms: 200 });
	for (let y = oy + core.rows; y < grid.rows; y++) {
		const rel = y - oy - core.rows;
		for (let x = 0; x < grid.cols; x++) {
			if (rel === 0) canvas.set(x, y, BELT[wrap(x - drift, BELT.length)], 'line');
			else if (rel === 1) {
				if (wrap(x - ox, 4) === 1) canvas.set(x, y, 'o', 'dim');
			} else if (wrap(x * 7 + rel * 13, 11) === 0) canvas.set(x, y, '.', 'dim');
		}
	}

	const loop = hover === null ? IDLE : HOVERING;
	const time = hover === null ? t : hover;

	// The four digit edge.
	for (let x = 1; x < core.cols - 1; x += 2) set(x, EDGE, '-', 'line');

	// The microwave: its top edge with the keys, its face, its base.
	[...TOP_ROW].forEach((ch, x) => set(x, TOP, ch, 'line'));
	set(0, FACE, '|', 'line');
	set(core.cols - 1, FACE, '|', 'line');
	[...`'${'-'.repeat(core.cols - 2)}'`].forEach((ch, x) => set(x, BASE, ch, 'line'));

	// The turntable turns a whole number of times per idle loop.
	const turns = Math.max(1, Math.round(PERIOD / 1000));
	const spin = Math.floor((t / PERIOD) * turns * 4) % 4;
	const [l, r] = SPOKES[spin];
	set(2, FACE, '[', 'line');
	set(3, FACE, l, 'dim');
	set(4, FACE, '@', 'mid');
	set(5, FACE, r, 'dim');
	set(6, FACE, ']', 'line');

	// The timer: `0:03` with the loop's edits typed in; under the beep it flares three times.
	const text = [...'0:03'];
	for (const e of loop.edits) if (time >= e.at) text[e.pos] = e.ch;
	const beepU = time - loop.beep;
	// Each beep: bright, flare, bright, then lit long enough (over 200 ms) that it never reads as a dip.
	const beep = loop.beep >= 0 && beepU >= 0 && beepU < BEEP_MS ? flareStep(beepU % (BEEP_MS / 3), [0, 30, 90, 120], undefined) : undefined;
	set(12, FACE, '[', 'line');
	text.forEach((ch, i) => set(13 + i, FACE, ch, ch === '-' ? 'dim' : 'cool', ch === '-' ? undefined : beep));
	set(17, FACE, ']', 'line');

	// The keys, lit at rest (faint read under 3:1 on the panel), flaring when jabbed.
	KEYS.forEach((key, k) => {
		const last = loop.presses.filter((p) => p.key === k && p.jab <= time).at(-1);
		const step = last ? flareStep(time - last.jab, last.pace.flare, 2) : 2;
		const x0 = key.x - Math.floor(key.label.length / 2);
		[...key.label].forEach((ch, i) => set(x0 + i, TOP, ch, key.tone, step));
	});

	// The mitten: slides between keys (easing in and out, never from rest at full speed), squashes on a jab.
	let mx = KEYS[2].x;
	for (const m of loop.moves) {
		if (time < m.start) break;
		mx = time >= m.end ? m.to : m.from + (m.to - m.from) * quadInOut((time - m.start) / (m.end - m.start));
		if (time < m.end) break;
	}
	const jabbing = loop.presses.some((p) => time >= p.jab && time < p.jab + p.pace.press);
	set(Math.round(mx), MITTEN, jabbing ? 'w' : 'V', 'text');

	// The chart, cleared from the bottom by a rising beam at the loop's end.
	const wipeU = time - loop.wipe;
	const beam = wipeU >= 0 && wipeU < WIPE_MS ? EDGE - 1 - Math.floor(wipeU / WIPE_ROW_MS) : null;
	const shown = (y: number) => wipeU < 0 || (beam !== null && y < beam);

	for (const n of loop.nums.values()) {
		if (n.s === '0' || time < n.born) continue;
		const cells = lineShare(branch(n.key, n.from, n.s), (time - n.born) / n.link);
		for (const c of cells) if (shown(c.y)) set(c.x, c.y, c.ch, KEYS[n.key].tone);
	}
	for (const n of loop.nums.values()) {
		const p = pos(n.s);
		if (n.s !== '0' && !shown(p.y)) continue;
		const typed = n.born + n.link;
		const lk = n.s === '0' && wipeU >= 0 && (beam === null || beam <= START - 1) ? { tone: 'mid' as Tone } : look(loop, n, time);
		[...n.s].forEach((ch, i) => {
			if (time >= typed + i * n.type) set(p.x + i, p.y, ch, lk.tone, lk.glow);
		});
	}

	// Found already: a dim branch reaches the old number and pulls back.
	for (const a of loop.agains) {
		const u = time - a.start;
		if (u < 0 || u >= a.link + FOUND_MS + PULL_MS) continue;
		const share = u < a.link + FOUND_MS ? u / a.link : 1 - (u - a.link - FOUND_MS) / PULL_MS;
		for (const c of lineShare(branch(a.key, a.from, a.to), share)) set(c.x, c.y, c.ch, 'dim');
	}

	// Refused: a branch drops into the edge, which flares red and steps back.
	for (const rf of loop.refuses) {
		const u = time - rf.start;
		if (u < 0 || u >= REFUSE_MS) continue;
		const x = pos(rf.s).x;
		if (u < 100) set(x, EDGE, '|', KEYS[0].tone);
		else canvas.light(ox + x, oy + EDGE, '|', u < 140 ? 0.5 : u < 300 ? 0.9 : u < 340 ? 0.5 : 0.2, 'red');
	}

	// The beam: a row of light rising from the edge, clearing each row it passes, into the base.
	if (beam !== null)
		for (let x = 1; x < core.cols - 1; x++) {
			if (beam === START && x === pos('0').x) continue;
			set(x, beam, '=', 'ice');
		}

	return canvas.frame();
}

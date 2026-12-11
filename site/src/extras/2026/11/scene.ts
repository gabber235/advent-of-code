/**
 * 2026, day 11, Sprawling Warehouse: the comic panel. One shelf of the endless warehouse, its bays
 * numbered `0` to `9`, and below it your desk under a hanging lamp, where you play the dead computer
 * with the program's printout (three lines, a cursor `>` on the one you are running) and the manual
 * `[M]` beside it. Each line either slides a number along the shelf (`a-4`) or folds it over a mirror
 * point `^` in the shelf plank (`6-a` folds over 3, `12-a` over 6); a gated line (`if>6`, `if<3`)
 * first raises a gate post between two bays, and only what stands on the open side moves.
 *
 * Idle (part 1): pi's box `#` is lowered onto bay 7 and you run it through the three lines. Line 1's
 * post rises right of 6, the box is on the open side, the post drops and the box slides to 3. Line 2's
 * post rises left of 3, the box stands on 3 itself, not below it: the post turns red and an `x` hangs
 * over the box (the near miss). Line 3 has no gate: the mirror at 6 lights and the box arcs over it
 * to 9. Label `9` flares; then the box is filed away, its light stepping down, and the cursor runs back.
 *
 * Hover (part 2): the manual flops open and the program runs the other way, every shelf at once: a
 * band of numbered boxes `0` to `9`, one per bay. Line 1's post cuts it right of 6; `789` turns violet,
 * lifts, slides four bays left and settles on `345`. Line 2's post cuts it left of 3; `012` turns ice
 * and folds over 3, one arc each, landing as `2 1 0`. Line 3 folds every stack over 6, innermost
 * arcs nested inside the outer ones. A warm needle drops over bay 7: its stack `5 9 1` lights, and the
 * labels of the bays they came from light below it. Then the program rewinds line by line, every box
 * flying back the way it came, and the manual closes.
 *
 * The example is made up for the panel; nothing comes from a puzzle input. Checked by hand:
 *   idle, from 7: line 1 gate open (7 > 6), 7 - 4 = 3; line 2 gate shut (3 is not < 3); line 3 12 - 3 = 9.
 *   hover, the band 0 to 9, stacks bottom first: line 1 bays 3 [3,7], 4 [4,8], 5 [5,9]; line 2 adds
 *   2 to bay 4, 1 to bay 5, 0 to bay 6; line 3 bays 6 [6,0], 7 [5,9,1], 8 [4,8,2], 9 [3,7]. Bay 7
 *   holds 5, 9 and 1, each of which runs to 7.
 *
 * Core: 21 by 14 cells. Bay `b` at column 2b+1, the gate posts on the even columns between bays (14
 * right of 6, 6 left of 3), the mirror points at columns 7 and 13. Row 0 the ceiling beam, rows 1 to
 * 4 headroom for the arcs, rows 5 to 7 the stacks (row 7 on the shelf), row 8 the shelf plank, row 9
 * the bay labels, rows 10 to 12 the desk, row 13 its edge. Around the core the warehouse goes on in
 * dim shelving, dim boxes and dim labels; far off on the floor a forklift creeps by, outside the core.
 *
 * Tones, one job each: shelving and labels `dim` (the scenery `line`); pi and all that is pi (the
 * box, the needle, the lit stack, a lit label) `warm`; the band `cool`, the piece line 1 slides
 * `violet`, the piece line 2 folds `ice`; gate posts and mirror points `mid`; a shut gate and its `x`
 * `red`; the printout, the manual and you `text`, the cursor `cool`.
 *
 * | idle beat                                                              | ms           |
 * | the box is lowered on a rope onto bay 7, its light steps up            | 0 to 600     |
 * | line 1: post rises right of 6 (300), drops (150), the box slides (700) | 600 to 1900  |
 * | line 2: cursor (150), post rises left of 3 (300), the mirror at 3      | 1900 to 3500 |
 * |   glints (200), post red, `x` over the box (600), post drops (350)     |              |
 * | line 3: cursor (150), mirror at 6 lights (250), the box arcs to 9 (900)| 3500 to 4900 |
 * | label 9 flares and settles, the box bright                             | 4900 to 5500 |
 * | held (`STILL` 6000)                                                    | 5500 to 7400 |
 * | filed: the box's light steps down and it is gone, the cursor runs back | 7400 to 8400 |
 *
 * | hover beat                                                             | ms             |
 * | the manual flops open                                                  | 0 to 700       |
 * | line 1: post cuts the band (300), `789` violet and lifts (300), post   | 700 to 2700    |
 * |   drops (150), slides 4 bays (800), settles on `345` (100)             |                |
 * | line 2: post (300), `012` ice, three nested arcs over 3, 80 apart      | 2700 to 5100   |
 * |   (1000), land `2 1 0`; post drops                                     |                |
 * | line 3: mirror at 6 lights (250), the stacks fold over it, outermost   | 5100 to 7300   |
 * |   first, 300 apart so no two cross in the air (900, 800, 600)          |                |
 * | the needle drops on bay 7 (300); `5 9 1` light bottom up, 200 apart;   | 7300 to 9300   |
 * |   labels 5, 9, 1 light, 300 apart                                      |                |
 * | held (`HOVER_STILL` 9500)                                              | 9300 to 9700   |
 * | lights step down, the needle lifts, the manual closes                  | 9700 to 9950   |
 * | rewind: line 3 (600), line 2 (500), line 1 (500) played backwards      | 9950 to 11550  |
 */
import { Beats, Canvas, cellArc, clamp01, place, quadInOut, scroll, wrap, type CellArc, type GlowStep, type Point, type Tone } from '#lib/scene.js';

export const core = { cols: 21, rows: 14 };

/** Core rows. */
const CEILING = 0;
const SHELF = 7;
const PLANK = 8;
const LABEL = 9;
const DESK = 10;
const EDGE = 13;
/** Core columns: a bay, the gate posts, the mirror points. */
const bayX = (b: number) => 2 * b + 1;
const GATE_HIGH = 14;
const GATE_LOW = 6;
const MIRRORS = [7, 13];
const PROGRAM = ['a-4 if>6', '6-a if<3', '12-a'];
/** The manual opening, a frame every few ms: closed, its cover swinging over, open. */
const MANUAL = ['[M]', '[/]', '[|]', '[\\]', '=|='];
const FORKLIFT = 'L[o]';
/** A glow step as the level `Canvas.light` takes. */
const LEVEL: Record<GlowStep, number> = { 0: 0, 1: 0.2, 2: 0.5, 3: 1, 4: 1.3 };

/** A light that climbs and falls a glow step at a time: keys in time order, never two steps at once. */
class Track {
	private keys: [number, GlowStep][];
	constructor(start: GlowStep = 0) {
		this.keys = [[-Infinity, start]];
	}
	at(t: number): GlowStep {
		let step = this.keys[0][1];
		for (const [k, s] of this.keys) {
			if (k > t) break;
			step = s;
		}
		return step;
	}
	/** Steps from where it stands to `step`, one step every `dt` ms from `t`. */
	to(t: number, step: GlowStep, dt = 70): this {
		let s = this.keys[this.keys.length - 1][1];
		let at = t;
		while (s !== step) {
			s = (s + Math.sign(step - s)) as GlowStep;
			this.keys.push([at, s]);
			at += dt;
		}
		return this;
	}
}

/** A cell set, for the paths a flying box must clear. */
const key = (x: number, y: number) => `${x},${y}`;

/** The first peak in `peaks` (rows, highest first) that gives a clear arc that reads as an arc. */
function arcFor(from: Point, to: Point, peaks: number[], blocked: Set<string>, height = 1): CellArc {
	for (const peak of peaks) {
		try {
			return cellArc(from, to, { peak, top: 1, height, mask: (x, y) => blocked.has(key(x, y)) });
		} catch {
			// Too steep or blocked at this peak: try a lower one.
		}
	}
	throw new RangeError(`no arc from ${from.x},${from.y} to ${to.x},${to.y}`);
}

// ---------------------------------------------------------------------------------------------------
// Idle: one box, three lines.

const idle = new Beats<{ name: string }>();
const I_LOWER = idle.push(600, { name: 'lower' });
const I_LINE1 = idle.push(1300, { name: 'line 1' });
const I_LINE2 = idle.push(1600, { name: 'line 2' });
const I_LINE3 = idle.push(1400, { name: 'line 3' });
const I_FLARE = idle.push(600, { name: 'flare' });
idle.hold(1000, { name: 'held' });
idle.push(900, { name: 'rest' });
const I_FILE = idle.push(1000, { name: 'filed' });

export const PERIOD = idle.length;
/** At rest: the box on shelf 9 after the fold, label 9 lit. */
export const STILL = idle.held;

/** The box is lowered from the ceiling: it shows at row 1, reaches the shelf, the rope reels in. */
const DROP_FROM = I_LOWER + 100;
const DROP_TO = I_LOWER + 400;
/** Line 1: its post rises, drops, and the box slides four bays left. */
const L1_POST = I_LINE1 + 150;
const L1_DROP = L1_POST + 300;
const L1_SLIDE = L1_DROP + 150;
/** Line 2: the post rises, the mirror at 3 glints, the post shuts red, then drops. */
const L2_POST = I_LINE2 + 150;
const L2_GLINT = L2_POST + 300;
const L2_SHUT = L2_GLINT + 200;
const L2_DROP = L2_SHUT + 600;
/** Line 3: the mirror at 6 lights, the box arcs over it. */
const L3_LIGHT = I_LINE3 + 150;
const L3_ARC = L3_LIGHT + 250;
const L3_LAND = L3_ARC + 900;
const IDLE_ARC = cellArc({ x: bayX(3), y: SHELF }, { x: bayX(9), y: SHELF });

const idleBox = new Track().to(DROP_TO, 2, 90).to(L3_LAND, 3).to(I_FILE, 0, 100);
const idleLabel = new Track().to(L3_LAND + 50, 4).to(I_FLARE + 400, 2, 120).to(I_FILE, 0, 100);
const idleMirrors = [new Track(2).to(L2_GLINT, 3).to(L2_GLINT + 200, 2), new Track(2).to(L3_LIGHT, 3).to(L3_LAND + 300, 2)];

/** The box at idle time `t`, in core cells, or null while it is not on the shelf. */
function idleBoxAt(t: number): Point | null {
	if (t < DROP_FROM || t >= I_FILE + 300) return null;
	if (t < DROP_TO) return { x: bayX(7), y: 1 + Math.round(quadInOut((t - DROP_FROM) / (DROP_TO - DROP_FROM)) * (SHELF - 1)) };
	if (t < L1_SLIDE) return { x: bayX(7), y: SHELF };
	if (t < L3_ARC) return { x: Math.round(bayX(7) + (bayX(3) - bayX(7)) * quadInOut(clamp01((t - L1_SLIDE) / 700))), y: SHELF };
	return IDLE_ARC.at(quadInOut(clamp01((t - L3_ARC) / (L3_LAND - L3_ARC))));
}

/** The lowest row the rope reaches at `t`: it comes down with the box, then reels up. */
function ropeEnd(t: number): number {
	if (t < DROP_FROM) return 0;
	if (t < DROP_TO) return (idleBoxAt(t)?.y ?? 1) - 1;
	return SHELF - 1 - Math.floor(((t - DROP_TO) / 150) * (SHELF - 1));
}

// ---------------------------------------------------------------------------------------------------
// Hover: every shelf at once.

const hover = new Beats<{ name: string }>();
const H_OPEN = hover.push(700, { name: 'manual' });
const H_LINE1 = hover.push(2000, { name: 'line 1' });
const H_LINE2 = hover.push(2400, { name: 'line 2' });
const H_LINE3 = hover.push(2200, { name: 'line 3' });
const H_NEEDLE = hover.push(2000, { name: 'needle' });
hover.hold(400, { name: 'held' });
const H_DOWN = hover.push(250, { name: 'lights down' });
const H_BACK3 = hover.push(600, { name: 'line 3 back' });
const H_BACK2 = hover.push(500, { name: 'line 2 back' });
const H_BACK1 = hover.push(500, { name: 'line 1 back' });

export const HOVER = hover.length;
/** Under reduced motion, hovered: the needle on bay 7, its stack `5 9 1` and their labels lit. */
export const HOVER_STILL = hover.held;

/** Line 1: the post cuts, `789` turns violet and lifts two rows, the post drops, they slide, settle. */
const H1_POST = H_LINE1;
const H1_TINT = H_LINE1 + 300;
const H1_LIFT = H_LINE1 + 400;
const H1_DROP = H_LINE1 + 600;
const H1_SLIDE = H_LINE1 + 750;
const H1_SETTLE = H1_SLIDE + 1000;
/** Line 2: the post, `012` turns ice, three arcs, the post drops. */
const H2_POST = H_LINE2 + 150;
const H2_TINT = H_LINE2 + 450;
const H2_ARCS = H_LINE2 + 550;
const H2_DROP = H_LINE2 + 1800;
/** Line 3: the mirror at 6 lights, the stacks fold over it. */
const H3_LIGHT = H_LINE3 + 100;
const H3_FOLDS = H_LINE3 + 350;

type Stack = number[];
/** Where every box (by its number) stands after each line: bay and height (0 the bottom). */
function place3(stacks: Stack[]): Map<number, Point> {
	const at = new Map<number, Point>();
	stacks.forEach((stack, b) => stack.forEach((v, k) => at.set(v, { x: bayX(b), y: SHELF - k })));
	return at;
}
const START = place3([[0], [1], [2], [3], [4], [5], [6], [7], [8], [9]]);
const AFTER1 = place3([[0], [1], [2], [3, 7], [4, 8], [5, 9], [6], [], [], []]);
const AFTER2 = place3([[], [], [], [3, 7], [4, 8, 2], [5, 9, 1], [6, 0], [], [], []]);
const AFTER3 = place3([[], [], [], [], [], [], [6, 0], [5, 9, 1], [4, 8, 2], [3, 7]]);

/** Line 2's arcs, outermost highest, so they nest and never cross: box, start offset, flight ms. */
const FOLD2 = [
	{ v: 0, at: 0, dur: 1000, peaks: [1, 2, 3] },
	{ v: 1, at: 80, dur: 800, peaks: [2, 3, 4] },
	{ v: 2, at: 160, dur: 600, peaks: [3, 4, 5] }
].map((f) => {
	const blocked = new Set<string>([key(GATE_LOW, SHELF), key(GATE_LOW, SHELF - 1)]);
	for (const [v, p] of [...AFTER1, ...AFTER2]) if (v !== f.v) blocked.add(key(p.x, p.y));
	return { ...f, arc: arcFor(AFTER1.get(f.v)!, AFTER2.get(f.v)!, f.peaks, blocked) };
});

/** Line 3's folds: each stack of bays 3, 4 and 5 flies whole over the mirror at 6, outermost first. */
const FOLD3 = [
	{ bay: 3, at: 0, dur: 900, peaks: [1] },
	{ bay: 4, at: 300, dur: 800, peaks: [1] },
	{ bay: 5, at: 600, dur: 600, peaks: [2, 3] }
].map((f) => {
	const boxes = [...AFTER2].filter(([, p]) => p.x === bayX(f.bay)).map(([v]) => v);
	const top = Math.min(...boxes.map((v) => AFTER2.get(v)!.y));
	const blocked = new Set<string>();
	for (const [v, p] of [...AFTER2, ...AFTER3]) if (!boxes.includes(v)) blocked.add(key(p.x, p.y));
	const arc = arcFor({ x: bayX(f.bay), y: top }, { x: bayX(12 - f.bay), y: top }, f.peaks, blocked, boxes.length);
	return { ...f, boxes, top, arc };
});

/** The forward run ends here; the rewind plays it back from these moments to these. */
const LINE3_END = H3_FOLDS + Math.max(...FOLD3.map((f) => f.at + f.dur));
const LINE2_END = H2_ARCS + Math.max(...FOLD2.map((f) => f.at + f.dur));
const REWIND = [
	{ start: H_BACK3, dur: 600, from: LINE3_END, to: H3_FOLDS },
	{ start: H_BACK2, dur: 500, from: LINE2_END, to: H2_TINT - 50 },
	{ start: H_BACK1, dur: 500, from: H1_SETTLE, to: H1_TINT - 50 }
];

/** The needle's beat: it drops, the stack lights bottom up, the labels light. */
const NEEDLE_ROWS = 4;
const LIT = [5, 9, 1];
const stackLit = (v: number) => H_NEEDLE + 400 + 200 * LIT.indexOf(v);
const hoverLabels = LIT.map((_, i) => new Track().to(H_NEEDLE + 1100 + 300 * i, 2).to(H_DOWN, 0, 100));
const hoverMirror = new Track(2).to(H3_LIGHT, 3).to(LINE3_END + 150, 2);

interface Box {
	v: number;
	x: number;
	y: number;
	tone: Tone;
}

/** Every box of the band at forward time `T` (the rewind reads it at an earlier moment). */
function bandAt(T: number): Box[] {
	return Array.from({ length: 10 }, (_, v) => {
		let { x, y } = START.get(v)!;
		let tone: Tone = 'cool';
		// Line 1.
		if (v >= 7) {
			if (T >= H1_TINT) tone = 'violet';
			if (T >= H1_LIFT) y = SHELF - (T >= H1_LIFT + 100 ? 2 : 1);
			if (T >= H1_SLIDE) x = Math.round(START.get(v)!.x + (AFTER1.get(v)!.x - START.get(v)!.x) * quadInOut(clamp01((T - H1_SLIDE) / 800)));
			if (T >= H1_SETTLE - 100) y = AFTER1.get(v)!.y;
		}
		// Line 2.
		const fold = FOLD2.find((f) => f.v === v);
		if (fold) {
			if (T >= H2_TINT) tone = 'ice';
			if (T >= H2_ARCS + fold.at) ({ x, y } = fold.arc.at(quadInOut(clamp01((T - H2_ARCS - fold.at) / fold.dur))));
		}
		// Line 3.
		const stack = FOLD3.find((f) => f.boxes.includes(v));
		if (stack && T >= H3_FOLDS + stack.at) {
			const p = stack.arc.at(quadInOut(clamp01((T - H3_FOLDS - stack.at) / stack.dur)));
			x = p.x;
			y = p.y + (AFTER2.get(v)!.y - stack.top);
		}
		return { v, x, y, tone };
	});
}

/** The forward moment the band shows at hover time `h`: itself, or a moment the rewind plays back. */
function bandTime(h: number): number {
	if (h < H_BACK3) return Math.min(h, H_DOWN);
	const r = [...REWIND].reverse().find((s) => h >= s.start)!;
	// Linear: each flight played back keeps its own easing, only faster.
	return r.from + (r.to - r.from) * clamp01((h - r.start) / r.dur);
}

/** Which program line the cursor is on at hover time `h` (0 to 2). */
function hoverCursor(h: number): number {
	if (h >= H_BACK1) return 0;
	if (h >= H_BACK2) return 1;
	if (h >= H_LINE3) return 2;
	if (h >= H_LINE2) return 1;
	return 0;
}

/** The manual's frame at hover time `h`: it opens at the start and closes as the lights go down. */
function manualAt(h: number): string {
	const open = Math.min(MANUAL.length - 1, Math.floor(h / 100));
	const closing = h >= H_DOWN ? Math.min(MANUAL.length - 1, Math.floor((h - H_DOWN) / 50) + 1) : 0;
	return MANUAL[Math.max(0, open - closing)];
}

/** How many rows (0 to 2) of a gate post are up at `T`: it rises a row every `ms` from `rise`, and drops a row every `ms` from `drop`. */
function postRows(T: number, rise: number, drop: number, ms = 150): number {
	if (T < rise) return 0;
	if (T < drop) return Math.min(2, 1 + Math.floor((T - rise) / ms));
	return Math.max(0, 1 - Math.floor((T - drop) / ms));
}

// ---------------------------------------------------------------------------------------------------

/** A made up number for a scenery bay, so the warehouse looks stocked but not in a pattern. */
const hash = (i: number) => (((i * 73856093) ^ (i * 19349663 + 7)) >>> 0) % 7;

export function frame(t: number, grid: { cols: number; rows: number }, h: number | null) {
	const c = new Canvas(grid.cols, grid.rows);
	const { x: ox, y: oy } = place(grid, core);
	const at = (x: number, y: number, ch: string, tone?: Tone, glow?: GlowStep) => c.set(ox + x, oy + y, ch, tone, glow);
	const light = (x: number, y: number, ch: string, step: GlowStep, emitter: Tone) => c.light(ox + x, oy + y, ch, LEVEL[step], emitter);
	const inCore = (x: number) => x >= ox && x < ox + core.cols;

	// The warehouse goes on: the ceiling beam, shelving with dim boxes and labels, the floor.
	const drift = scroll(t, 44, { period: PERIOD, ms: 180 });
	for (let x = 0; x < grid.cols; x++) {
		const cx = x - ox;
		c.set(x, oy + CEILING, '_', inCore(x) ? 'dim' : 'line');
		c.set(x, oy + PLANK, '=', inCore(x) ? 'dim' : 'line');
		if (inCore(x)) continue;
		c.set(x, oy + EDGE, '_', 'line');
		if (wrap(cx, 2) !== 1) continue;
		const bay = (cx - 1) / 2;
		c.set(x, oy + LABEL, String(wrap(bay, 10)), 'line');
		for (let k = 0; k < hash(bay) % 4; k++) c.set(x, oy + SHELF - k, '#', 'line');
	}
	// Far off on the floor a forklift creeps by, behind the desk.
	for (let x = 0; x < grid.cols; x++) {
		if (inCore(x)) continue;
		const k = wrap(x - drift, 44);
		if (k < FORKLIFT.length) c.set(x, oy + EDGE - 1, FORKLIFT[k], 'dim');
	}

	// The shelf's labels, the desk, the printout, the manual, you under the lamp.
	for (let b = 0; b < 10; b++) at(bayX(b), LABEL, String(b), 'dim');
	for (let x = 0; x < core.cols; x++) at(x, EDGE, '=', 'dim');
	PROGRAM.forEach((line, i) => [...line].forEach((ch, k) => at(2 + k, DESK + i, ch, 'text')));
	[...(h === null ? MANUAL[0] : manualAt(h))].forEach((ch, k) => at(11 + k, DESK + 2, ch, 'text'));
	[...'_n_'].forEach((ch, k) => at(17 + k, DESK, ch, 'dim'));
	at(18, DESK + 1, 'o', 'text');
	[...'/|\\'].forEach((ch, k) => at(17 + k, DESK + 2, ch, 'text'));

	const post = (x: number, rows: number, tone: Tone) => {
		for (let k = 0; k < rows; k++) at(x, SHELF - k, '|', tone);
	};

	if (h === null) {
		// The cursor: line 1, then down a line as each starts, and back up as the box is filed.
		const line = t >= I_FILE + 500 ? 0 : t >= I_FILE + 400 ? 1 : t >= I_LINE3 ? 2 : t >= I_LINE2 ? 1 : 0;
		at(1, DESK + line, '>', 'cool');
		MIRRORS.forEach((x, i) => light(x, PLANK, '^', idleMirrors[i].at(t), 'mid'));

		post(GATE_HIGH, postRows(t, L1_POST, L1_DROP, 150), 'mid');
		const shut = t >= L2_SHUT && t < L2_DROP;
		post(GATE_LOW, postRows(t, L2_POST, L2_DROP, 175), shut ? 'red' : 'mid');

		for (let y = 1; y <= ropeEnd(t); y++) at(bayX(7), y, '|', 'line');
		const box = idleBoxAt(t);
		if (box) light(box.x, box.y, '#', idleBox.at(t), 'warm');
		if (shut) at(bayX(3), SHELF - 1, 'x', 'red');
		light(bayX(9), LABEL, '9', idleLabel.at(t), 'warm');
	} else {
		at(1, DESK + hoverCursor(h), '>', 'cool');
		MIRRORS.forEach((x, i) => light(x, PLANK, '^', i === 1 ? hoverMirror.at(h) : 2, 'mid'));
		post(GATE_HIGH, postRows(h, H1_POST, H1_DROP, 150), 'mid');
		post(GATE_LOW, postRows(h, H2_POST, H2_DROP, 150), 'mid');

		const T = bandTime(h);
		for (const box of bandAt(T)) {
			const lit = h < H_DOWN && LIT.includes(box.v) && h >= stackLit(box.v);
			if (lit) light(box.x, box.y, String(box.v), 2, 'warm');
			else at(box.x, box.y, String(box.v), box.tone);
		}
		LIT.forEach((v, i) => light(bayX(v), LABEL, String(v), hoverLabels[i].at(h), 'warm'));

		// The needle: drops onto bay 7 lit, brightens as it lands, and lifts again as the lights go down.
		const down = h < H_DOWN ? Math.floor((h - H_NEEDLE) / 75) : NEEDLE_ROWS - 1 - Math.floor((h - H_DOWN) / 50);
		const row = Math.min(NEEDLE_ROWS - 1, down);
		if (h >= H_NEEDLE && down >= 0) light(bayX(7), 1 + row, 'v', h < H_DOWN && row === NEEDLE_ROWS - 1 ? 3 : 2, 'warm');
	}
	return c.frame();
}

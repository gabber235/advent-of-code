/**
 * 2026, day 11, Sprawling Warehouse: the comic panel. One shelf of the endless warehouse, its bays
 * numbered `0` to `9`, and below it your desk under a hanging lamp, where you play the dead computer
 * with the program's printout (three lines, a cursor `>` on the one you are running) and the manual
 * `[M]` beside it. Each line either slides a number along the shelf (`a-4`) or folds it over a mirror
 * point `^` in the shelf plank (`6-a` folds over 3, `12-a` over 6); a gated line (`if>6`, `if<3`)
 * first raises a gate post between two bays, and only what stands on the open side moves.
 *
 * Idle (part 1): pi's box `#` is lowered onto bay 7 and you run it through the three lines. Line 1's
 * post rises right of 6, the box is on the open side: the post lifts like a shutter, the box leans
 * back, slides under it to 3, skids a cell past and settles, and the post comes down and sinks. Line
 * 2's post rises left of 3, the box stands on 3 itself, not below it: the mirror under it glints, the
 * post turns red and an `x` hangs over the box (the near miss). Line 3 has no gate: the mirror at 6
 * lights, the box leans back and arcs over it to 9, landing with a bounce. Label `9` flares; then the
 * box is filed away, its light stepping down, and the cursor runs back and waits left of line 1.
 *
 * Hover (part 2): the manual flops open and the program runs the other way, every shelf at once: a
 * band of numbered boxes `0` to `9`, one per bay. Line 1's post cuts it right of 6; `789` fades to
 * violet, lifts over the post, slides four bays left and settles on `345`; then the post sinks. Line
 * 2's post cuts it left of 3; `012` fades to ice and folds over 3 one box at a time, landing as
 * `2 1 0`. Line 3 folds every stack over 6, one stack at a time, outermost first. Every flight lifts
 * clear of the boxes it passes with a blank cell between them, so no two boxes ever touch in the air
 * (touching boxes read as one stack, or as one number). A warm needle drops over bay 7: its stack
 * `5 9 1` fades to warm, and the labels of the bays they came from light below it. Then the program
 * rewinds line by line, every flight played back at one and a half times its speed, and the manual
 * closes.
 *
 * The example is made up for the panel; nothing comes from a puzzle input. Checked by hand:
 *   idle, from 7: line 1 gate open (7 > 6), 7 - 4 = 3; line 2 gate shut (3 is not < 3); line 3 12 - 3 = 9.
 *   hover, the band 0 to 9, stacks bottom first: line 1 bays 3 [3,7], 4 [4,8], 5 [5,9]; line 2 adds
 *   2 to bay 4, 1 to bay 5, 0 to bay 6; line 3 bays 6 [6,0], 7 [5,9,1], 8 [4,8,2], 9 [3,7]. Bay 7
 *   holds 5, 9 and 1, each of which runs to 7.
 *
 * Core: 21 by 14 cells. Bay `b` at column 2b+1, the gate posts on the even columns between bays (14
 * right of 6, 6 left of 3), the mirror points at columns 7 and 13. Row 0 the ceiling beam, rows 1 to
 * 4 headroom for the flights, rows 5 to 7 the stacks (row 7 on the shelf), row 8 the shelf plank, row
 * 9 the bay labels, rows 10 to 12 the desk, row 13 its edge. Around the core, past the shelf's end
 * frames `H`, the warehouse goes on: other aisles with dim barrels `%` and lettered bays, and far off
 * on the floor a forklift backing and forth, kept two cells clear of the desk.
 *
 * Tones, one job each: shelving and labels `dim` (the scenery `line`); pi and all that is pi (the
 * box, the needle, the lit stack, a lit label) `warm`; the band `cool`, the piece line 1 slides
 * `violet`, the piece line 2 folds `ice`; gate posts and mirror points `mid`; a shut gate and its `x`
 * `red`; the printout, the manual and you `text`, the cursor `cool`. A box changing tone fades like a
 * glow: its old tone steps down to off, the new one steps up.
 *
 * | idle beat                                                                | ms           |
 * | the box is lowered on a rope onto bay 7, its light steps up              | 0 to 600     |
 * | line 1: the cursor steps onto it, post rises right of 6 (300), lifts     | 600 to 2550  |
 * |   (200), the box leans back (120), slides under it (700), skids and      |              |
 * |   settles (80); the post comes down (200) and sinks (200)                |              |
 * | line 2: cursor (150), post rises left of 3 (300), the mirror at 3 flares | 2550 to 4150 |
 * |   (270), post red, `x` over the box (600), post drops (350)              |              |
 * | line 3: cursor (150), mirror at 6 lights (150), the box leans back (120),| 4150 to 5650 |
 * |   arcs to 9 (900), lands and bounces a cell (100)                        |              |
 * | label 9 flares and settles, the box bright                               | 5650 to 6250 |
 * | held (`STILL` 6750)                                                      | 6250 to 7850 |
 * | filed: the box's light steps down and it is gone, the cursor runs back   | 7850 to 8850 |
 *
 * | hover beat (the flights' ms come from their lengths)                     | ms             |
 * | the manual flops open                                                    | 0 to 700       |
 * | line 1: post cuts the band (300), `789` fades violet (480), lifts over   | 700 to 3400    |
 * |   the post (300), leans back (120), slides 4 bays (880), lowers onto     |                |
 * |   `345` (200); the post sinks (500)                                      |                |
 * | line 2: post (300), `012` fades ice (480), folds over 3 one box at a     | 3400 to 6770   |
 * |   time, outermost first, 120 apart (630, 450, 450); the post drops       |                |
 * | line 3: mirror at 6 lights, the stacks fold over it one at a time,       | 6770 to 9290   |
 * |   outermost first, each lifting clear of the others (680, 500, 450)      |                |
 * | the needle drops on bay 7 (300); `5 9 1` fade warm bottom up, 200 apart; | 9290 to 11290  |
 * |   labels 5, 9, 1 light, 300 apart                                        |                |
 * | held (`HOVER_STILL` 11490)                                               | 11290 to 11690 |
 * | lights fade back, the needle lifts, the manual closes                    | 11690 to 12190 |
 * | rewind at 1.5x, a 200 ms rest after each: line 3 back (1250), line 2     | 12190 to 16990 |
 * |   back (1580), line 1 back (1370)                                        |                |
 */
import { Beats, Canvas, cellArc, clamp01, place, quadInOut, wrap, type GlowStep, type Point, type Tone } from '#lib/scene.js';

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
/** The other aisles' bay letters, so the scenery never carries on the core's numbers; no `H` (the shelf's end frame) or `I` (a post). */
const AISLE = 'ABCDEFGJKL';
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

/** How a box is drawn: its tone and glow step. */
interface Look {
	tone: Tone;
	step: GlowStep;
}
/**
 * A tone change, `u` ms after it starts: the old tone steps down to faint, the new one comes in faint
 * and steps up, a step every `FADE` ms. It never goes out to `dim` between, which would read as a blink,
 * and is slow enough that, played back at the rewind's speed, it still does not read as a flicker.
 */
const FADE = 160;
function fade(u: number, from: Tone, to: Tone): Look {
	if (u < 0 || from === to) return { tone: u < 0 ? from : to, step: 2 };
	const steps: Look[] = [
		{ tone: from, step: 1 },
		{ tone: to, step: 1 },
		{ tone: to, step: 2 }
	];
	return steps[Math.min(steps.length - 1, Math.floor(u / FADE))];
}

/** A cell set, for the boxes a flight must keep clear of. */
const key = (x: number, y: number) => `${x},${y}`;

/** A flight's cells, one per frame, start and end included. */
interface Flight {
	cells: Point[];
	at(t: number): Point;
}

/**
 * A box or a stack (`height` cells, from its top) lifted from one slot to another: straight up out of
 * its slot, an arc, straight down into the new one. Every cell of its footprint keeps a blank cell on
 * every side from the boxes in `near` (touching boxes read as one stack, or as one number), stays off
 * the cells in `solid`, and under the ceiling. The shortest, lowest clear path wins, so a flight with
 * room is a plain arc.
 */
function flight(from: Point, to: Point, height: number, near: Set<string>, solid = new Set<string>()): Flight {
	const blocked = (x: number, y: number) => {
		if (y <= CEILING || solid.has(key(x, y))) return true;
		for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (near.has(key(x + dx, y + dy))) return true;
		return false;
	};
	const clear = (p: Point) => Array.from({ length: height }, (_, k) => k).every((k) => !blocked(p.x, p.y + k));
	let best: { cells: Point[]; cost: number } | null = null;
	for (let rise = 0; rise <= 6; rise++)
		for (let drop = 0; drop <= 6; drop++) {
			const a = { x: from.x, y: from.y - rise };
			const b = { x: to.x, y: to.y - drop };
			const up = Array.from({ length: rise }, (_, k) => ({ x: from.x, y: from.y - 1 - k }));
			const down = Array.from({ length: drop }, (_, k) => ({ x: to.x, y: b.y + 1 + k }));
			if (a.y <= CEILING || b.y <= CEILING) continue;
			if (!up.every(clear) || (drop > 0 && !clear(b)) || !down.slice(0, -1).every(clear)) continue;
			let arc;
			try {
				arc = cellArc(a, b, { peak: Math.max(CEILING + 1, Math.min(a.y, b.y) - 1), top: CEILING + 1, height, mask: blocked });
			} catch {
				continue;
			}
			const cells = [{ ...from }, ...up, ...arc.cells.slice(1), ...down];
			const cost = cells.length + Math.min(from.y, to.y) - Math.min(...cells.map((c) => c.y));
			if (!best || cost < best.cost) best = { cells, cost };
		}
	if (!best) throw new RangeError(`no clear flight from ${from.x},${from.y} to ${to.x},${to.y}`);
	const { cells } = best;
	return {
		cells,
		at: (t) => ({ ...(t <= 0 ? from : t >= 1 ? to : cells[Math.round(t * (cells.length - 1))]) })
	};
}

/** A flight's length in ms: long enough to read as travel, a little longer per cell. */
const flightMs = (f: Flight) => Math.round(Math.min(900, Math.max(450, 45 * (f.cells.length - 1))) / 10) * 10;

// ---------------------------------------------------------------------------------------------------
// Idle: one box, three lines.

const idle = new Beats<{ name: string }>();
const I_LOWER = idle.push(600, { name: 'lower' });
const I_LINE1 = idle.push(1950, { name: 'line 1' });
const I_LINE2 = idle.push(1600, { name: 'line 2' });
const I_LINE3 = idle.push(1500, { name: 'line 3' });
const I_FLARE = idle.push(600, { name: 'flare' });
idle.hold(1000, { name: 'held' });
idle.push(600, { name: 'rest' });
const I_FILE = idle.push(1000, { name: 'filed' });

export const PERIOD = idle.length;
/** At rest: the box on shelf 9 after the fold, label 9 lit. */
export const STILL = idle.held;

/** The box is lowered from the ceiling: it shows at row 1, reaches the shelf, the rope reels in. */
const DROP_FROM = I_LOWER + 100;
const DROP_TO = I_LOWER + 400;
/** Line 1: its post rises and lifts like a shutter; the box leans back, slides under it, skids a cell past and settles; the post comes down and sinks. */
const L1_POST = I_LINE1 + 150;
const L1_OPEN = L1_POST + 300;
const L1_LEAN = L1_OPEN + 200;
const L1_SLIDE = L1_LEAN + 120;
const L1_SETTLE = L1_SLIDE + 780;
const L1_CLOSE = L1_SETTLE;
const L1_SINK = L1_CLOSE + 200;
/** Line 2: the post rises, the mirror at 3 glints, the post shuts red, then drops. */
const L2_POST = I_LINE2 + 150;
const L2_GLINT = L2_POST + 300;
const L2_SHUT = L2_GLINT + 200;
const L2_DROP = L2_SHUT + 600;
/** Line 3: the mirror at 6 lights, the box leans back and arcs over it, skids a cell past and settles. */
const L3_LIGHT = I_LINE3 + 150;
const L3_LEAN = L3_LIGHT + 150;
const L3_ARC = L3_LEAN + 120;
const L3_LAND = L3_ARC + 900;
/** Over the mirror at 6 from one cell left of bay 3 (the lean back) to bay 9. */
const IDLE_ARC = cellArc({ x: bayX(3) - 1, y: SHELF }, { x: bayX(9), y: SHELF });

const idleBox = new Track().to(DROP_TO, 2, 90).to(L3_LAND, 3).to(I_FILE, 0, 100);
const idleLabel = new Track().to(L3_LAND + 50, 4).to(I_FLARE + 400, 2, 120).to(I_FILE, 0, 100);
const idleMirrors = [new Track(2).to(L2_GLINT, 4).to(L2_GLINT + 200, 2), new Track(2).to(L3_LIGHT, 3).to(L3_LAND + 300, 2)];

/** The box at idle time `t`, in core cells, or null while it is not on the shelf. */
function idleBoxAt(t: number): Point | null {
	if (t < DROP_FROM || t >= I_FILE + 300) return null;
	if (t < DROP_TO) return { x: bayX(7), y: 1 + Math.round(quadInOut((t - DROP_FROM) / (DROP_TO - DROP_FROM)) * (SHELF - 1)) };
	if (t < L1_LEAN) return { x: bayX(7), y: SHELF };
	if (t < L1_SLIDE) return { x: bayX(7) + 1, y: SHELF };
	const from = bayX(7) + 1;
	const to = bayX(3) - 1;
	if (t < L1_SETTLE) return { x: Math.round(from + (to - from) * quadInOut(clamp01((t - L1_SLIDE) / 700))), y: SHELF };
	if (t < L3_LEAN) return { x: bayX(3), y: SHELF };
	// It lands hard (the eased arc reaches bay 9 about 100 ms before its end) and bounces a cell before it settles.
	if (t >= L3_LAND - 90 && t < L3_LAND + 10) return { x: bayX(9), y: SHELF - 1 };
	if (t < L3_LAND) return IDLE_ARC.at(quadInOut(clamp01((t - L3_ARC) / (L3_LAND - L3_ARC))));
	return { x: bayX(9), y: SHELF };
}

/** The rows line 1's post stands on at `t`: it rises from the plank, lifts two rows to let the box under, comes down, sinks. */
function idleGate1(t: number): number[] {
	const at = (top: number, rows = 2) => Array.from({ length: rows }, (_, k) => top + k);
	if (t < L1_POST) return [];
	if (t < L1_POST + 150) return [SHELF];
	if (t < L1_OPEN) return at(SHELF - 1);
	if (t < L1_OPEN + 100) return at(SHELF - 2);
	if (t < L1_CLOSE) return at(SHELF - 3);
	if (t < L1_CLOSE + 100) return at(SHELF - 2);
	if (t < L1_SINK) return at(SHELF - 1);
	if (t < L1_SINK + 100) return [SHELF];
	return [];
}

/** The lowest row the rope reaches at `t`: it comes down with the box, then reels up. */
function ropeEnd(t: number): number {
	if (t < DROP_FROM) return 0;
	if (t < DROP_TO) return (idleBoxAt(t)?.y ?? 1) - 1;
	return SHELF - 1 - Math.floor(((t - DROP_TO) / 150) * (SHELF - 1));
}

/** The idle cursor: its line and column. It waits left of line 1 and steps onto it as the line runs. */
function idleCursor(t: number): Point {
	const line = t >= I_FILE + 500 ? 0 : t >= I_FILE + 400 ? 1 : t >= I_LINE3 ? 2 : t >= I_LINE2 ? 1 : 0;
	return { x: t < I_LINE1 || t >= I_FILE + 650 ? 0 : 1, y: DESK + line };
}

// ---------------------------------------------------------------------------------------------------
// Hover: every shelf at once.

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

/** The boxes resting while flight `k` of `order` flies: the ones flown before it already landed. */
function resting(order: number[][], k: number, before: Map<number, Point>, after: Map<number, Point>): Set<string> {
	const near = new Set<string>();
	for (let v = 0; v < 10; v++) {
		const i = order.findIndex((boxes) => boxes.includes(v));
		if (i === k) continue;
		const p = i >= 0 && i < k ? after.get(v)! : before.get(v)!;
		near.add(key(p.x, p.y));
	}
	return near;
}

/** Line 2's flights, outermost first, one at a time; line 2's post stands in their way. */
const POST_LOW = new Set([SHELF - 2, SHELF - 1, SHELF].map((y) => key(GATE_LOW, y)));
const ORDER2 = [[0], [1], [2]];
const FLIGHTS2 = ORDER2.map(([v], k) => {
	const path = flight(AFTER1.get(v)!, AFTER2.get(v)!, 1, resting(ORDER2, k, AFTER1, AFTER2), POST_LOW);
	return { v, path, dur: flightMs(path) };
});

/** Line 3's flights: each stack of bays 3, 4 and 5 flies whole over the mirror at 6, outermost first, one at a time. */
const ORDER3 = [3, 4, 5].map((bay) => [...AFTER2].filter(([, p]) => p.x === bayX(bay)).map(([v]) => v));
const FLIGHTS3 = [3, 4, 5].map((bay, k) => {
	const boxes = ORDER3[k];
	const top = Math.min(...boxes.map((v) => AFTER2.get(v)!.y));
	const path = flight({ x: bayX(bay), y: top }, { x: bayX(12 - bay), y: top }, boxes.length, resting(ORDER3, k, AFTER2, AFTER3));
	return { boxes, top, path, dur: flightMs(path) };
});

/** Flights one after another, a short gap between: each one's start (from 0) and the end of the last. */
const GAP = 120;
function schedule<F extends { dur: number }>(flights: F[], from: number) {
	let at = from;
	const out = flights.map((f) => {
		const start = at;
		at += f.dur + GAP;
		return { ...f, start };
	});
	return { flights: out, end: at - GAP };
}

const hover = new Beats<{ name: string }>();
const H_OPEN = hover.push(700, { name: 'manual' });
const H_LINE1 = hover.push(2700, { name: 'line 1' });
/** Line 1: the post cuts, `789` fades violet and lifts over it, leans back, slides, settles, lowers onto `345`; the post sinks. */
const H1_POST = H_LINE1;
const H1_TINT = H_LINE1 + 300;
const H1_LIFT = H_LINE1 + 800;
const H1_LEAN = H_LINE1 + 1100;
const H1_SLIDE = H1_LEAN + 120;
const H1_SETTLE = H1_SLIDE + 880;
const H1_LOWER = H1_SETTLE + 100;
const H1_DROP = H1_LOWER + 200;
const H1_END = H1_LOWER + 100;
/** Line 2: the post, `012` fades ice, the flights one at a time, the post drops. */
const H2_POST_AT = 150;
const H2_TINT_AT = 450;
const L2 = schedule(FLIGHTS2, 1000);
const H_LINE2 = hover.push(L2.end + 200 + 300 + 100, { name: 'line 2' });
const H2_POST = H_LINE2 + H2_POST_AT;
const H2_TINT = H_LINE2 + H2_TINT_AT;
const FOLD2 = L2.flights.map((f) => ({ ...f, start: H_LINE2 + f.start }));
const H2_DROP = H_LINE2 + L2.end + 200;
/** Line 3: the mirror at 6 lights, the stacks fold over it one at a time. */
const L3 = schedule(FLIGHTS3, 350);
const H_LINE3 = hover.push(L3.end + 300, { name: 'line 3' });
const H3_LIGHT = H_LINE3 + 100;
const FOLD3 = L3.flights.map((f) => ({ ...f, start: H_LINE3 + f.start }));
const H_NEEDLE = hover.push(2000, { name: 'needle' });
hover.hold(400, { name: 'held' });
const H_DOWN = hover.push(500, { name: 'lights down' });

/** The forward run ends here; the rewind plays each line back from these moments to these, at 1.5x, with a rest after. */
const LINE3_END = H_LINE3 + L3.end;
const LINE2_END = H_LINE2 + L2.end;
const BACK_SPEED = 1.5;
const BACK_REST = 200;
const REWIND = [
	{ from: LINE3_END, to: FOLD3[0].start, name: 'line 3 back' },
	{ from: LINE2_END, to: H2_TINT - 50, name: 'line 2 back' },
	{ from: H1_END, to: H1_TINT - 50, name: 'line 1 back' }
].map((r) => {
	const dur = Math.round((r.from - r.to) / BACK_SPEED / 10) * 10;
	return { ...r, dur, start: hover.push(dur + BACK_REST, { name: r.name }) };
});
const [H_BACK3, H_BACK2, H_BACK1] = REWIND.map((r) => r.start);

export const HOVER = hover.length;
/** Under reduced motion, hovered: the needle on bay 7, its stack `5 9 1` and their labels lit. */
export const HOVER_STILL = hover.held;

/** The needle's beat: it drops, the stack fades warm bottom up, the labels light. */
const NEEDLE_ROWS = 4;
const LIT = [5, 9, 1];
const stackLit = (v: number) => H_NEEDLE + 400 + 200 * LIT.indexOf(v);
const hoverLabels = LIT.map((_, i) => new Track().to(H_NEEDLE + 1100 + 300 * i, 2).to(H_DOWN, 0, 100));
const hoverMirror = new Track(2).to(H3_LIGHT, 3).to(LINE3_END + 150, 2);

interface Box extends Look {
	v: number;
	x: number;
	y: number;
}

/** Line 1's piece at forward time `T`: how far it has slid (columns) and its row. */
function line1At(T: number, v: number): Point {
	const x0 = START.get(v)!.x;
	const x1 = AFTER1.get(v)!.x;
	let x = x0;
	if (T >= H1_LEAN) x = x0 + 1;
	if (T >= H1_SLIDE) x = Math.round(x0 + 1 + (x1 - 1 - (x0 + 1)) * quadInOut(clamp01((T - H1_SLIDE) / 800)));
	if (T >= H1_SETTLE) x = x1;
	let y = SHELF;
	if (T >= H1_LIFT) y = SHELF - 1 - Math.min(2, Math.floor((T - H1_LIFT) / 100));
	if (T >= H1_LOWER) y = AFTER1.get(v)!.y - (T >= H1_LOWER + 100 ? 0 : 1);
	return { x, y };
}

/** Every box of the band at forward time `T` (the rewind reads it at an earlier moment). */
function bandAt(T: number): Box[] {
	return Array.from({ length: 10 }, (_, v) => {
		let { x, y } = START.get(v)!;
		let look: Look = { tone: 'cool', step: 2 };
		// Line 1.
		if (v >= 7) {
			look = fade(T - H1_TINT, 'cool', 'violet');
			({ x, y } = line1At(T, v));
		}
		// Line 2.
		const fold = FOLD2.find((f) => f.v === v);
		if (fold) {
			look = fade(T - H2_TINT, 'cool', 'ice');
			if (T >= fold.start) ({ x, y } = fold.path.at(quadInOut(clamp01((T - fold.start) / fold.dur))));
		}
		// Line 3.
		const stack = FOLD3.find((f) => f.boxes.includes(v));
		if (stack && T >= stack.start) {
			const p = stack.path.at(quadInOut(clamp01((T - stack.start) / stack.dur)));
			x = p.x;
			y = p.y + (AFTER2.get(v)!.y - stack.top);
		}
		return { v, x, y, ...look };
	});
}

/** The forward moment the band shows at hover time `h`: itself, or a moment the rewind plays back. */
function bandTime(h: number): number {
	if (h < H_BACK3) return Math.min(h, H_DOWN);
	const r = [...REWIND].reverse().find((s) => h >= s.start)!;
	// Linear: each flight played back keeps its own easing, only faster.
	return r.from + (r.to - r.from) * clamp01((h - r.start) / r.dur);
}

/** How a box of the band looks at hover time `h`: the needle's stack fades to warm and back. */
function boxLook(box: Box, h: number): Look {
	if (!LIT.includes(box.v) || h < stackLit(box.v) || h >= H_BACK3) return box;
	return h < H_DOWN ? fade(h - stackLit(box.v), box.tone, 'warm') : fade(h - H_DOWN, 'warm', box.tone);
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

/** A made up count for a scenery bay, so the warehouse looks stocked but not in a pattern. */
const hash = (i: number) => (((i * 73856093) ^ (i * 19349663 + 7)) >>> 0) % 7;

/**
 * The forklift's column (its left cell) at `t`, or null when no scenery side has room: it backs and
 * forth along the floor of the roomier side, two cells clear of the core, once each way per loop.
 */
function forklift(t: number, grid: { cols: number }, ox: number): number | null {
	const left = { from: 0, to: ox - 3 };
	const right = { from: ox + core.cols + 2, to: grid.cols - 1 };
	const lane = right.to - right.from >= left.to - left.from ? right : left;
	const travel = lane.to - lane.from + 1 - FORKLIFT.length;
	if (travel < 2) return null;
	const u = (t % PERIOD) / PERIOD;
	return lane.from + Math.round(travel * (1 - Math.abs(2 * u - 1)));
}

export function frame(t: number, grid: { cols: number; rows: number }, h: number | null) {
	const c = new Canvas(grid.cols, grid.rows);
	const { x: ox, y: oy } = place(grid, core);
	const at = (x: number, y: number, ch: string, tone?: Tone, glow?: GlowStep) => c.set(ox + x, oy + y, ch, tone, glow);
	const light = (x: number, y: number, ch: string, step: GlowStep, emitter: Tone) => c.light(ox + x, oy + y, ch, LEVEL[step], emitter);
	const inCore = (x: number) => x >= ox && x < ox + core.cols;

	// The warehouse goes on past the shelf's end frames: the ceiling beam, other aisles with dim barrels and lettered bays, the floor.
	for (let x = 0; x < grid.cols; x++) {
		const cx = x - ox;
		c.set(x, oy + CEILING, '_', inCore(x) ? 'dim' : 'line');
		c.set(x, oy + PLANK, '=', inCore(x) ? 'dim' : 'line');
		if (inCore(x)) continue;
		c.set(x, oy + EDGE, '_', 'line');
		if (cx === -1 || cx === core.cols) {
			for (let y = CEILING + 1; y <= LABEL; y++) c.set(x, oy + y, 'H', 'dim');
			continue;
		}
		if (wrap(cx, 2) !== 1) continue;
		const bay = (cx - 1) / 2;
		c.set(x, oy + LABEL, AISLE[wrap(bay, 10)], 'line');
		for (let k = 0; k < hash(bay) % 4; k++) c.set(x, oy + SHELF - k, '%', 'line');
	}
	const fork = forklift(t, grid, ox);
	if (fork !== null) [...FORKLIFT].forEach((ch, k) => c.set(fork + k, oy + EDGE - 1, ch, 'dim'));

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
		const cursor = idleCursor(t);
		at(cursor.x, cursor.y, '>', 'cool');
		MIRRORS.forEach((x, i) => light(x, PLANK, '^', idleMirrors[i].at(t), 'mid'));
		// The glint at 3 runs along the plank beside the mirror, since the box stands over it and its label under it.
		const glint = idleMirrors[0].at(t);
		for (const d of [1, 2]) {
			const step = Math.min(2, glint - 1 - d);
			if (step > 0) for (const x of [MIRRORS[0] - d, MIRRORS[0] + d]) at(x, PLANK, '=', 'mid', step as GlowStep);
		}

		for (const y of idleGate1(t)) at(GATE_HIGH, y, '|', 'mid');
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

		for (const box of bandAt(bandTime(h))) {
			const look = boxLook(box, h);
			light(box.x, box.y, String(box.v), look.step, look.tone);
		}
		LIT.forEach((v, i) => light(bayX(v), LABEL, String(v), hoverLabels[i].at(h), 'warm'));

		// The needle: drops onto bay 7 lit, brightens as it lands, and lifts again as the lights go down.
		const down = h < H_DOWN ? Math.floor((h - H_NEEDLE) / 75) : NEEDLE_ROWS - 1 - Math.floor((h - H_DOWN) / 50);
		const row = Math.min(NEEDLE_ROWS - 1, down);
		if (h >= H_NEEDLE && down >= 0) light(bayX(7), 1 + row, 'v', h < H_DOWN && row === NEEDLE_ROWS - 1 ? 3 : 2, 'warm');
	}
	return c.frame();
}

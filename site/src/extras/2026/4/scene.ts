/**
 * 2026, day 4, Perilous Pier: the comic panel. Three containers stand on a storm wet quay, each
 * wearing a barcode with scoured stripes (`?`). The port's printer hangs from a gantry beam and works
 * each barcode the way the day's code does: it holds a row of slots (its pattern), rides along the
 * strip one chunk of that many stripes at a time, and for each stripe skips it (scoured), copies it
 * into an empty slot (the letter rises into the slot), or checks it against a full one (both flash).
 * A dot stays under each stripe it has read, so the trail shows how far a try got. On a clash an `x`
 * stamps under the stripe, the printer jolts, its ink drains and it rides back to the strip's start
 * one slot wider. When it reaches the end clean it sweeps back, inks every gap and a `+k` floats up.
 * Between strips it forgets everything: its ink drains and it starts again with one slot.
 *
 * Idle (part 1): the three barcodes one after another; a near miss or two before each holds.
 * Hover (part 2): copies of the three strips lift into the lane above the roofs and join into one
 * ribbon; the same search needs four slots, with two slots failing only on the very last stripe.
 *
 * The barcodes are made up for the panel; nothing comes from a puzzle input. Checked by hand:
 *
 * | strip               | slots | ends                                              |
 * | A `? ? y b`         | 1     | `y` learns, `b` clashes: miss on stripe 4         |
 * |                     | 2     | holds `[yb]`, inks `ybyb`, `+2`                   |
 * | B `y ? y`           | 1     | holds `[y]`, inks `yyy`, `+1`                     |
 * | C `b y r`           | 1     | `b` learns, `y` clashes: miss on stripe 2         |
 * |                     | 2     | `r` clashes with `b`: miss on stripe 3            |
 * |                     | 3     | holds `[byr]`, `+3`                               |
 * | ribbon A B C        | 1     | `b` clashes on stripe 4                           |
 * | `??yby?ybyr`        | 2     | `[yb]` holds through 9 stripes; `r` clashes on 10 |
 * |                     | 3     | `y` clashes with `b` on stripe 7                  |
 * |                     | 4     | holds `[yryb]`, inks `yrybyrybyr`, `+4`           |
 *
 * Core: 21 by 14 cells. Top to bottom: the gantry beam, the hanger, the printer, three lane rows,
 * the containers (roof, bars, letters, panel, floor), the quay and two rows of water. Around it the
 * yard goes on: the beam, more containers in dim steel, the quay, the water, and spray in the sky.
 *
 * Each container has its own steel: A `deep`, B `violet`, C `orchid`, all apart from the printer's `mid`. A lifted copy keeps its bars in
 * that steel, so the joined ribbon shows which stripes came from which container; the letters keep
 * their ink tones. The ribbon's bars ride on the top lane row, its letters below them, and its trail
 * and stamps on the third lane row.
 *
 * | motion                                                         | ms (idle, hover)     |
 * | the printer glides to the next chunk (ease out)                | 120 to 320 by length |
 * |                                                                | 100 to 260           |
 * | a stripe: skip, learn (the letter rises into its slot), match  | 100, 270, 180        |
 * |   (it rises from the row right above the roof, through the     |                      |
 * |   three lane rows, in 0.75 of a learn: about 70 ms a row)      |                      |
 * | clash: `x` stamps under the stripe, the printer knocked back   | 380; 360, held 760   |
 * | grow: ink and trail drain, the printer rides back to the       | 260 or the glide,    |
 * |   strip's start, the right bracket pushes out one cell         | 220 or the glide     |
 * | hold: slots and trail flare                                    | 260, 260             |
 * | ink a gap, sweeping back from the end: a drop falls through    | 130, 130             |
 * |   the lane rows to the row above the roof (0.7), it lights     |                      |
 * | `+k` floats up one row (after 100, 260) and fades              | 520, 800             |
 * | idle start: a rest; after each hold and its inking: a rest     | 60; 160, C 240       |
 * | between strips: standing, the printer drains and pulls in      | 120 + 220            |
 * |   (120), then glides to the next one                           |                      |
 * | idle end: the printer forgets and runs home (120 + 480); from  | 100 + 700            |
 * |   100 spray gusts across the lane rows below, each inked gap   |                      |
 * |   blinks back to `?`                                           |                      |
 * | hover start: copies lift (90 ms apart), marks drop, they join  | 480 + 640            |
 * | hover end: the ribbon reels off to the right, printer home     | 680                  |
 *
 * | loop  | tries                                                     | ms    |
 * | idle  | rest, A 1 miss, A 2 holds, B 1 holds, C 1 miss, C 2 miss, | 9990  |
 * |       | C 3 holds, then home under the gust                       |       |
 * | hover | lift, join, ribbon 1 miss, 2 near miss, 3 miss, 4 holds,  | 10470 |
 * |       | reel off                                                  |       |
 */
import { Canvas } from '#lib/scene.js';
import type { Tone } from '#lib/replay/surface/ascii.js';

type Ink = 'r' | 'y' | 'g' | 'b';
type Stripe = Ink | null;

const INK: Record<Ink, Tone> = { r: 'red', y: 'warm', g: 'cool', b: 'ice' };
/** Each container's own steel, carried by its strip's copy in the joined ribbon (its bars). */
const STEEL: Tone[] = ['deep', 'violet', 'orchid'];

/** The made up barcodes, one per container; `null` is a scoured stripe. */
const STRIPS: Stripe[][] = [
	[null, null, 'y', 'b'],
	['y', null, 'y'],
	['b', 'y', 'r']
];
/** Each container's left wall, in core cells. */
const BOX_X = [0, 8, 15];
/** Where the joined ribbon starts in the lane. */
const RIBBON_X = 5;

// Rows of the core, top to bottom.
const BEAM = 0;
const HANG = 1;
const HEAD = 2;
const LANE = 3;
const LANE2 = 4;
/** Under the ribbon in hover: its trail and stamps. Empty air above the roofs in idle. */
const LANE3 = 5;
const ROOF = 6;
/**
 * The lowest open row over a tape's stripes, where a copy starts its rise and a drop of ink lands:
 * right above a container's roof, or right above the ribbon's bars (the printer's own row, so the
 * ribbon has no lane to cross).
 */
const lowLane = (tape: Tape) => (tape.row === LETTERS ? ROOF - 1 : tape.row - 2);
const BARS = 7;
const LETTERS = 8;
const PANEL = 9;
const FLOOR = 10;
const QUAY = 11;
const WATER = 12;

/** A barcode as the printer reads it: where each stripe sits, and its row. */
interface Tape {
	key: string;
	xs: number[];
	row: number;
	inks: Stripe[];
	/** The steel each stripe came from. */
	steel: Tone[];
}
const TAPES: Tape[] = STRIPS.map((inks, s) => ({
	key: 'ABC'[s],
	xs: inks.map((_, i) => BOX_X[s] + 1 + i),
	row: LETTERS,
	inks,
	steel: inks.map(() => STEEL[s])
}));
/** The joined ribbon: letters on the lower lane row, each under a bar in its container's steel. */
const RIBBON: Tape = {
	key: 'R',
	xs: STRIPS.flat().map((_, i) => RIBBON_X + i),
	row: LANE2,
	inks: STRIPS.flat(),
	steel: TAPES.flatMap((t) => t.steel)
};

interface State {
	/** The printer's left bracket. */
	px: number;
	k: number;
	slots: Stripe[];
	/** Inked gaps, by `key:i`. */
	inked: Record<string, Ink>;
	/** The try under way: its tape and how many of its stripes the printer has read so far. */
	run: { tape: Tape; upto: number } | null;
}

type Beat = { start: number; dur: number; st: State } & (
	| { kind: 'glide'; to: number; k1: number; clear: boolean }
	| { kind: 'check'; tape: Tape; i: number; slot: number; res: 'skip' | 'learn' | 'match' }
	| { kind: 'clash'; tape: Tape; i: number; slot: number }
	| { kind: 'grow'; to: number }
	| { kind: 'hold' }
	| { kind: 'ink'; tape: Tape; i: number; slot: number }
	| { kind: 'rest' | 'lift' | 'join' | 'reel' }
);
type BeatData = Beat extends infer B ? (B extends Beat ? Omit<B, 'start' | 'dur' | 'st'> : never) : never;

interface Effect {
	kind: 'x' | 'tally';
	start: number;
	end: number;
	x: number;
	y: number;
	text?: string;
	/** Rows a tally rises through, one per `step` ms. */
	rise?: number;
	step?: number;
}

interface Timing {
	skip: number;
	learn: number;
	match: number;
	clash: (k: number, i: number) => number;
	grow: number;
	hold: number;
	ink: number;
	glide: (cells: number) => number;
}

const IDLE_TIMING: Timing = {
	skip: 100,
	learn: 270,
	match: 180,
	clash: () => 380,
	grow: 260,
	hold: 260,
	ink: 130,
	glide: (n) => Math.min(320, Math.max(120, 90 + 40 * n))
};
const HOVER_TIMING: Timing = {
	skip: 70,
	learn: 150,
	match: 120,
	// Two slots fail only on the ribbon's last stripe: the near miss, held longest.
	clash: (k, i) => (k === 2 && i === RIBBON.inks.length - 1 ? 760 : 360),
	grow: 220,
	hold: 260,
	ink: 130,
	glide: (n) => Math.min(260, Math.max(100, 70 + 30 * n))
};

/** Lays the beats of a loop end to end, keeping the state each beat starts from. */
class Timeline {
	beats: Beat[] = [];
	effects: Effect[] = [];
	at = 0;
	constructor(public st: State) {}

	push(dur: number, data: BeatData) {
		const st = { ...this.st, slots: [...this.st.slots], inked: { ...this.st.inked } };
		this.beats.push({ ...data, start: this.at, dur, st } as Beat);
		this.at += dur;
	}

	/** Rides the printer to `to`; between tapes (`clear`) it forgets its pattern and goes back to `k1` slots. */
	glide(to: number, dur: number, k1 = this.st.k, clear = false) {
		if (to === this.st.px && k1 === this.st.k && !clear) return;
		this.push(dur, { kind: 'glide', to, k1, clear });
		this.st.px = to;
		if (clear || k1 !== this.st.k) [this.st.k, this.st.slots] = [k1, new Array<Stripe>(k1).fill(null)];
	}

	/** The day's search on one tape, from the printer's slots as they are; returns when it holds. */
	measure(tape: Tape, T: Timing) {
		const n = tape.inks.length;
		const chunkX = (c: number, k: number) => tape.xs[c * k] - 1;
		for (;;) {
			const k = this.st.k;
			let clashed = false;
			this.st.run = { tape, upto: 0 };
			for (let c = 0; c * k < n && !clashed; c++) {
				this.glide(chunkX(c, k), T.glide(Math.abs(chunkX(c, k) - this.st.px)));
				for (let j = 0; j < k && c * k + j < n; j++) {
					const i = c * k + j;
					const ink = tape.inks[i];
					const have = this.st.slots[j];
					if (!ink) this.push(T.skip, { kind: 'check', tape, i, slot: j, res: 'skip' });
					else if (have === null) {
						this.push(T.learn, { kind: 'check', tape, i, slot: j, res: 'learn' });
						this.st.slots[j] = ink;
					} else if (have === ink) this.push(T.match, { kind: 'check', tape, i, slot: j, res: 'match' });
					else {
						// It grows back at the strip's start, so the wider printer never hangs past the last
						// container (on a 21 cell panel C's third slot would leave the panel).
						const dur = T.clash(k, i);
						const back = chunkX(0, k + 1);
						const grow = Math.max(T.grow, T.glide(Math.abs(back - this.st.px)));
						this.effects.push({ kind: 'x', start: this.at, end: this.at + dur + grow, x: tape.xs[i], y: tape.row + 1 });
						this.push(dur, { kind: 'clash', tape, i, slot: j });
						this.push(grow, { kind: 'grow', to: back });
						[this.st.px, this.st.k, this.st.slots, this.st.run] = [back, k + 1, new Array<Stripe>(k + 1).fill(null), null];
						clashed = true;
						break;
					}
					this.st.run = { tape, upto: i + 1 };
				}
			}
			if (clashed) continue;
			this.push(T.hold, { kind: 'hold' });
			this.st.run = null;
			// It sweeps back from the end, inking every gap on the way.
			for (let c = Math.ceil(n / k) - 1; c >= 0; c--) {
				const gaps = [...Array(k).keys()].filter((j) => c * k + j < n && !tape.inks[c * k + j]).reverse();
				if (!gaps.length) continue;
				this.glide(chunkX(c, k), T.glide(Math.abs(chunkX(c, k) - this.st.px)));
				for (const j of gaps) {
					this.push(T.ink, { kind: 'ink', tape, i: c * k + j, slot: j });
					this.st.inked[`${tape.key}:${c * k + j}`] = this.st.slots[j]!;
				}
			}
			return k;
		}
	}
}

const HOME = TAPES[0].xs[0] - 1;
const GUST_MS = 700;
const GUST_DELAY = 100;
/** How long an inked gap blinks back and forth once the gust reaches it. */
const BLINK = 100;
const HOME_MS = 600;
/** Leaving a strip, the printer first forgets (drains, pulls in), standing still, before it glides. */
const FORGET_MS = 120;
/** A tally's life in idle: gone before the next strip's first copy rises. */
const TALLY_MS = 520;
/** The rest after a strip's hold and inking; C's, the last, is longer: `STILL` sits in its middle. */
const HELD_MS = 160;
const LAST_HELD_MS = 240;
const fresh = (): State => ({ px: HOME, k: 1, slots: [null], inked: {}, run: null });

/**
 * Idle: a rest, the three barcodes in turn, then the printer runs home while a gust of spray crosses
 * the lanes below it and scours the inked gaps (printer on the head row, spray on the lane rows, so
 * they never cross).
 */
function idleLoop() {
	const tl = new Timeline(fresh());
	let gust = 0;
	let held = 0;
	tl.push(60, { kind: 'rest' });
	TAPES.forEach((tape, s) => {
		const k = tl.measure(tape, IDLE_TIMING);
		const x = BOX_X[s] + Math.floor((tape.inks.length + 2) / 2) - 1;
		tl.effects.push({ kind: 'tally', start: tl.at, end: tl.at + TALLY_MS, x, y: LANE2, text: `+${k}`, rise: 1, step: 100 });
		const rest = s < 2 ? HELD_MS : LAST_HELD_MS;
		held = tl.at + rest / 2;
		tl.push(rest, { kind: 'rest' });
		if (s < 2) tl.glide(TAPES[s + 1].xs[0] - 1, FORGET_MS + 220, 1, true);
		else {
			// The gust sets off once the printer has forgotten, and its front reaches C after `+3` is gone.
			gust = tl.at + GUST_DELAY;
			tl.glide(HOME, HOME_MS, 1, true);
			tl.push(GUST_DELAY + GUST_MS - HOME_MS, { kind: 'rest' });
		}
	});
	return Object.assign(tl, { gust, held });
}

const LIFT_MS = 480;
const JOIN_MS = 640;
/** When the joining copies start to slide, once the break marks have dropped. */
const JOIN_SLIDE = 180;

/** Hover: the strips lift and join, the ribbon is searched, then it reels away. */
function hoverLoop() {
	const tl = new Timeline(fresh());
	tl.push(LIFT_MS, { kind: 'lift' });
	tl.push(JOIN_MS, { kind: 'join' });
	tl.st.px = RIBBON.xs[0] - 1;
	const k = tl.measure(RIBBON, HOVER_TIMING);
	// `+4` floats up from the lane just past the ribbon's end to the printer's row, two rows clear of
	// the gantry beam (one row up from the printer's row would sit against the beam).
	const x = RIBBON.xs[RIBBON.xs.length - 1] + 2;
	tl.effects.push({ kind: 'tally', start: tl.at, end: tl.at + 800, x, y: LANE, text: `+${k}`, rise: 1, step: 260 });
	const held = tl.at + 400;
	tl.push(800, { kind: 'rest' });
	tl.push(680, { kind: 'reel' });
	return Object.assign(tl, { held });
}

const IDLE = idleLoop();
const HOVERING = hoverLoop();

export const core = { cols: 21, rows: 14 };
export const PERIOD = IDLE.at;
export const HOVER = HOVERING.at;
/**
 * At rest: the middle of the rest after C holds, so it moves with that beat when timings change: the
 * printer holds `[byr]`, all three barcodes are inked, `+3` has risen to the lane under the printer.
 */
export const STILL = IDLE.held;
/**
 * Under reduced motion, hovered: the middle of the rest after four slots hold; back at the ribbon's
 * start after inking, the ribbon is inked, `+4` stands past its end.
 */
export const HOVER_STILL = HOVERING.held;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const easeOut = (x: number) => 1 - (1 - clamp01(x)) ** 3;
const easeIn = (x: number) => clamp01(x) ** 2;
const easeInOut = (x: number) => {
	const u = clamp01(x);
	return u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2;
};
/** A repeating pattern, shifted, read at column `x`. */
const at = (pattern: string, x: number) => pattern[((x % pattern.length) + pattern.length) % pattern.length];
/** A whole number of pattern lengths per idle loop, so the scenery meets itself at the loop's end. */
const drift = (t: number, length: number, ms: number) => Math.floor((t / PERIOD) * length * Math.max(1, Math.round(PERIOD / (length * ms))));

/** What the printer and the stripes look like at one moment. */
interface View {
	px: number;
	k: number;
	slots: { ch: string; tone: Tone }[];
	brackets: Tone;
	/** Stripe tones that differ from rest, by `key:i`. */
	stripe: Record<string, Tone>;
	/** Gaps taking their ink at this moment, by `key:i`. */
	fill: Record<string, Ink>;
	/** Extra marks drawn over everything, in core cells. */
	marks: { x: number; y: number; ch: string; tone: Tone }[];
	/** The dots under the stripes read so far in this try. */
	read: { x: number; y: number; tone: Tone }[];
}

function slotsOf(st: State): View['slots'] {
	return st.slots.map((s) => (s ? { ch: s, tone: INK[s] } : { ch: '_', tone: 'line' }));
}

/** Draws the beat playing at `u` ms into it. */
function view(beat: Beat): (u: number) => View {
	const st = beat.st;
	return (u) => {
		const v: View = { px: st.px, k: st.k, slots: slotsOf(st), brackets: 'mid', stripe: {}, fill: {}, marks: [], read: [] };
		// A trail of dots under the stripes this try has read so far: how far the run got.
		if (st.run) for (let i = 0; i < st.run.upto; i++) v.read.push({ x: st.run.tape.xs[i], y: st.run.tape.row + 1, tone: 'mid' });
		const p = u / beat.dur;
		switch (beat.kind) {
			case 'glide': {
				v.px = st.px + (beat.to - st.px) * easeOut(p);
				if (beat.clear || beat.k1 !== st.k) {
					// Standing still, the ink drains and the brackets pull in a cell at a time; only then
					// does it glide, so the right bracket never steps back against the move.
					v.px = st.px + (beat.to - st.px) * easeOut((u - FORGET_MS) / (beat.dur - FORGET_MS));
					v.slots = v.slots.map((s) => (s.ch === '_' ? s : u < 50 ? { ch: s.ch, tone: 'dim' } : { ch: '_', tone: 'line' }));
					const k = u < 60 ? st.k : Math.max(beat.k1, st.k - 1 - Math.floor((u - 60) / 30));
					v.k = k;
					v.slots = v.slots.slice(0, k);
					while (v.slots.length < k) v.slots.push({ ch: '_', tone: 'line' });
				}
				break;
			}
			case 'check': {
				const key = `${beat.tape.key}:${beat.i}`;
				const ink = beat.tape.inks[beat.i];
				const slot = v.slots[beat.slot];
				if (beat.res === 'skip') {
					if (slot.ch === '_') slot.tone = 'ice';
				} else if (beat.res === 'match') {
					if (p < 0.6) [slot.tone, v.stripe[key]] = ['hot', 'hot'];
				} else {
					// The stripe lights; its letter's copy rises up the open lane rows over the roofs (it
					// never cuts through the container) and lands bright in its slot. The rise takes most
					// of the beat, so each lane row holds the copy for about 70 ms (idle). It starts on the
					// row right above the roof, so it leaves the stripe without a jump.
					const low = lowLane(beat.tape);
					const lanes = low - HEAD;
					if (p < 0.35) v.stripe[key] = 'hot';
					const rise = (p - 0.1) / 0.75;
					if (rise < 0) v.slots[beat.slot] = { ch: '_', tone: 'ice' };
					else if (rise < 1 && lanes > 0) {
						v.marks.push({ x: beat.tape.xs[beat.i], y: low - Math.floor(rise * lanes), ch: ink!, tone: INK[ink!] });
						v.slots[beat.slot] = { ch: '_', tone: 'ice' };
					} else v.slots[beat.slot] = { ch: ink!, tone: p < 0.92 ? 'hot' : INK[ink!] };
				}
				break;
			}
			case 'clash': {
				// A jolt knocks the printer a cell back; it stays there and rides on back in the grow.
				if (u >= 90) v.px -= 1;
				break;
			}
			case 'grow': {
				// The ink and the trail drain, the printer rides back to the strip's start, and the right
				// bracket pushes out one cell.
				v.slots = v.slots.map((s) => (s.ch === '_' ? s : u < 70 ? { ch: s.ch, tone: 'dim' } : { ch: '_', tone: 'line' }));
				v.read = u < 70 ? v.read.map((d) => ({ ...d, tone: 'dim' })) : [];
				// It goes on from where the clash knocked it, one cell back; every clash comes after the
				// first chunk, so the strip's start is always at least that far back.
				v.px = st.px - 1 + (beat.to - st.px + 1) * easeOut(p);
				if (p >= 0.55) {
					v.k = st.k + 1;
					v.slots.push({ ch: '_', tone: 'line' });
				}
				break;
			}
			case 'hold': {
				const tone: Tone = p < 0.35 ? 'hot' : p < 0.7 ? 'warm' : 'mid';
				v.brackets = tone;
				if (p < 0.5) v.slots = v.slots.map((s) => ({ ch: s.ch, tone: 'hot' }));
				// The trail of a clean run lights with the printer, then is gone.
				v.read = p < 0.7 ? v.read.map((d) => ({ ...d, tone })) : [];
				break;
			}
			case 'ink': {
				const key = `${beat.tape.key}:${beat.i}`;
				const x = beat.tape.xs[beat.i];
				v.slots[beat.slot] = { ch: v.slots[beat.slot].ch, tone: 'hot' };
				// A drop of ink falls through every lane row down to the one right above the roof, then
				// the stripe takes it.
				const rows = lowLane(beat.tape) - HEAD;
				if (rows > 0 && p < 0.7) {
					const y = HEAD + 1 + Math.min(rows - 1, Math.floor((p / 0.7) * rows));
					v.marks.push({ x, y, ch: "'", tone: INK[st.slots[beat.slot]!] });
				}
				if (p >= 0.62) [v.stripe[key], v.fill[key]] = ['hot', st.slots[beat.slot]!];
				break;
			}
			case 'join':
				v.px = st.px + (RIBBON.xs[0] - 1 - st.px) * easeInOut((u - JOIN_SLIDE) / (JOIN_MS - JOIN_SLIDE));
				break;
			case 'reel': {
				v.px = st.px + (HOME - st.px) * easeOut(p);
				v.slots = v.slots.map((s) => (p < 0.15 ? { ch: s.ch, tone: 'dim' } : { ch: '_', tone: 'line' }));
				const k = p < 0.25 ? st.k : Math.round(st.k + (1 - st.k) * easeOut((p - 0.25) / 0.6));
				v.k = k;
				v.slots = v.slots.slice(0, k);
				break;
			}
		}
		return v;
	};
}

const CONTAINER_SKIN = (n: number) => ['.' + '-'.repeat(n) + '.', null, null, '[' + ' '.repeat(n) + ']', "'" + '-'.repeat(n) + "'"];

export function frame(t: number, grid: { cols: number; rows: number }, hover: number | null) {
	const canvas = new Canvas(grid.cols, grid.rows);
	const ox = Math.floor((grid.cols - core.cols) / 2);
	const oy = Math.floor((grid.rows - core.rows) / 2);
	const set = (x: number, y: number, ch: string, tone: Tone) => canvas.set(ox + x, oy + y, ch, tone);
	const left = -ox;
	const right = grid.cols - ox;

	// Sky: spray drifting in from the sea, one cell a step, rows alternating.
	const SPRAY = "  .     '      .   ,     ";
	for (let y = -oy; y < BEAM; y++) {
		const shift = drift(t, SPRAY.length, 380) * (y % 2 ? 1 : -1);
		for (let x = left; x < right; x++) {
			const ch = at(SPRAY, x - shift + y * 5);
			if (ch !== ' ') set(x, y, ch, 'dim');
		}
	}

	// The gantry beam and the quay run the whole width.
	for (let x = left; x < right; x++) {
		set(x, BEAM, '=', 'line');
		set(x, QUAY, '=', 'line');
	}

	// Water: two rows of ripples in the core, more below, drifting opposite ways. (VT323 draws `~`
	// as a zigzag that reads as a letter at this size, so the ripples are dashes.)
	const WAVES = ' --   -  ---    - .  ';
	for (let y = WATER; y < grid.rows - oy; y++) {
		const shift = drift(t, WAVES.length, 420) * (y % 2 ? 1 : -1);
		for (let x = left; x < right; x++) {
			const ch = at(WAVES, x - shift + y * 7);
			if (ch !== ' ') set(x, y, ch, ch === '.' ? 'dim' : y === WATER ? 'cool' : 'line');
		}
	}

	// The yard goes on beyond the core: more containers, worn blank, in dim steel.
	const container = (x0: number, n: number, tone: Tone) =>
		CONTAINER_SKIN(n).forEach((row, dy) => {
			if (row) canvas.sprite(ox + x0, oy + ROOF + dy, [row], tone);
			else {
				set(x0, ROOF + dy, '[', tone);
				set(x0 + n + 1, ROOF + dy, ']', tone);
			}
		});
	// Only whole containers: a panel edge never cuts one.
	for (let x0 = BOX_X[0] - 7; x0 >= left; x0 -= 7) {
		container(x0, 3, 'line');
		for (let i = 0; i < 3; i++) set(x0 + 1 + i, BARS, ':', 'dim');
	}
	for (let x0 = BOX_X[2] + 7; x0 + 4 < right; x0 += 7) {
		container(x0, 3, 'line');
		for (let i = 0; i < 3; i++) set(x0 + 1 + i, BARS, ':', 'dim');
	}

	// Which beat is playing, and how far into it.
	const tl = hover === null ? IDLE : HOVERING;
	const time = hover === null ? t : hover;
	const beat = tl.beats.find((b) => time < b.start + b.dur) ?? tl.beats[tl.beats.length - 1];
	const u = time - beat.start;
	const v = view(beat)(u);
	const inked = beat.st.inked;

	// The gust: a front of spray crosses the lanes; inked gaps flicker back to scoured as it passes.
	const sweep = right - left + 16;
	const gu = t - IDLE.gust;
	// Once it has passed, every inked gap stays scoured until the loop starts over.
	const front = hover === null && gu >= 0 ? left - 4 + sweep * (Math.min(gu, GUST_MS) / GUST_MS) : null;
	const shown = (tape: Tape, i: number): Stripe => {
		const ink = tape.inks[i] ?? inked[`${tape.key}:${i}`] ?? v.fill[`${tape.key}:${i}`] ?? null;
		if (front === null || tape.inks[i] || !ink) return ink;
		// Time since the front passed this stripe: scoured, a last blink of ink, scoured for good.
		const since = ((front - tape.xs[i]) * GUST_MS) / sweep;
		return since < 0 || (since > BLINK && since < 2 * BLINK) ? ink : null;
	};

	// The three containers and their barcodes.
	TAPES.forEach((tape, s) => {
		container(BOX_X[s], tape.inks.length, STEEL[s]);
		tape.inks.forEach((_, i) => {
			const ink = hover === null ? shown(tape, i) : tape.inks[i];
			const tone = v.stripe[`${tape.key}:${i}`] ?? (ink ? INK[ink] : 'dim');
			set(tape.xs[i], BARS, ink ? '|' : ':', tone);
			set(tape.xs[i], LETTERS, ink ?? '?', tone);
		});
	});

	// Hover: the strips' copies rise, join into one ribbon, and finally reel away.
	if (hover !== null) {
		const letter = (ink: Stripe, tone?: Tone) => ({ ch: ink ?? '?', tone: tone ?? (ink ? INK[ink] : 'dim') });
		// A copy is two rows like its strip: bars in its container's steel over the letters.
		const copy = (tape: Tape, i: number, x: number, y: number, ink: Stripe, tone?: Tone) => {
			set(x, y - 1, ink ? '|' : ':', tape.steel[i]);
			const l = letter(ink, tone);
			set(x, y, l.ch, l.tone);
		};
		if (beat.kind === 'lift' || beat.kind === 'join') {
			TAPES.forEach((tape, s) => {
				// Each strip lights, then its copy peels up off the roof into the lane: the copy skips the
				// container's own rows, so no roof or bar is ever cut.
				const rise = beat.kind === 'lift' ? (u - s * 90) / 300 : 1;
				if (rise <= 0) return;
				if (rise < 0.4) {
					tape.inks.forEach((ink, i) => {
						set(tape.xs[i], BARS, ink ? '|' : ':', 'hot');
						set(tape.xs[i], LETTERS, ink ?? '?', 'hot');
					});
					return;
				}
				const y = rise < 0.7 ? LANE3 : LANE2;
				const slide = beat.kind === 'join' ? easeInOut((u - JOIN_SLIDE) / (JOIN_MS - JOIN_SLIDE)) : 0;
				const dx = Math.round(slide * (RIBBON.xs[0] + TAPES.slice(0, s).reduce((n, t) => n + t.inks.length, 0) - tape.xs[0]));
				tape.inks.forEach((ink, i) => copy(tape, i, tape.xs[i] + dx, y, ink));
				// The line breaks ride up with the copies, then drop away before they join.
				const mark = s === 0 ? tape.xs[tape.inks.length - 1] + 1 : s === 2 ? tape.xs[0] - 1 : null;
				if (mark === null) return;
				const fall = beat.kind === 'join' ? u / 260 : 0;
				if (fall < 1) set(mark, y + (fall > 0.45 ? 1 : 0), '¦', fall > 0.45 ? 'dim' : 'line');
			});
		} else {
			const off = beat.kind === 'reel' ? Math.round(easeIn(u / beat.dur) * (right - RIBBON_X + 1)) : 0;
			RIBBON.inks.forEach((_, i) => {
				const ink = RIBBON.inks[i] ?? inked[`R:${i}`] ?? v.fill[`R:${i}`] ?? null;
				copy(RIBBON, i, RIBBON.xs[i] + off, LANE2, ink, v.stripe[`R:${i}`]);
			});
		}
	}

	// The printer: brackets around its slots, hung from the beam.
	const px = Math.round(v.px);
	set(px, HEAD, '[', v.brackets);
	v.slots.forEach((s, j) => set(px + 1 + j, HEAD, s.ch, s.tone));
	set(px + v.k + 1, HEAD, ']', v.brackets);
	const cx = px + Math.floor((v.k + 1) / 2);
	set(cx - 1, HANG, '_', 'mid');
	set(cx, HANG, '|', 'mid');
	set(cx + 1, HANG, '_', 'mid');

	for (const d of v.read) set(d.x, d.y, '.', d.tone);
	for (const m of v.marks) set(m.x, m.y, m.ch, m.tone);

	// Stamps and tallies.
	for (const e of tl.effects) {
		if (time < e.start || time >= e.end) continue;
		const a = time - e.start;
		if (e.kind === 'x') {
			const fade = e.end - time < 110;
			set(e.x, e.y, a < 60 ? '*' : 'x', a < 60 ? 'hot' : fade ? 'dim' : 'text');
		} else {
			const y = e.y - Math.min(e.rise!, Math.floor(a / e.step!));
			const left = e.end - time;
			const tone: Tone = a < 300 ? 'hot' : left < 120 ? 'dim' : left < 260 ? 'mid' : 'warm';
			[...e.text!].forEach((ch, d) => set(e.x + d, y, ch, tone));
		}
	}

	// The gust's spray, last, over the lanes.
	if (front !== null) {
		const GUST = "',  ' ,'  ,";
		for (let d = 0; d < GUST.length; d++) {
			const x = Math.round(front) - d;
			const ch = GUST[d];
			if (ch === ' ') continue;
			set(x, LANE + (d % 2), ch, d < 3 ? 'ice' : 'dim');
		}
	}

	return canvas.frame();
}

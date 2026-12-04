/**
 * 2026, day 4, Perilous Pier: the comic panel. Three containers stand on a storm wet quay, each
 * wearing a barcode with scoured stripes (`?`). The port's printer hangs from a gantry beam and works
 * each barcode the way the day's code does: it holds a row of slots (its pattern), rides along the
 * strip one chunk of that many stripes at a time, and for each stripe skips it (scoured), copies it
 * into an empty slot (the letter rises into the slot), or checks it against a full one (both flash).
 * On a clash an `x` stamps under the stripe, the printer jolts, its ink drains and it grows one slot
 * wider. When it reaches the end clean it sweeps back, inks every gap and a `+k` floats up.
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
 * | C `b y r`           | 1     | `y` clashes with `b`: miss on stripe 2            |
 * |                     | 2     | `r` clashes with `b`: miss on stripe 3            |
 * |                     | 3     | holds `[byr]`, `+3`                               |
 * | ribbon A B C        | 1     | `b` clashes on stripe 4                           |
 * | `??yby?ybyr`        | 2     | `[yb]` holds through 9 stripes; `r` clashes on 10 |
 * |                     | 3     | `y` clashes with `b` on stripe 7                  |
 * |                     | 4     | holds `[yryb]`, inks `yrybyrybyr`, `+4`           |
 *
 * Core: 21 by 13 cells. Top to bottom: the gantry beam, the hanger, the printer, two lane rows, the
 * containers (roof, bars, letters, panel, floor), the quay and two rows of water. Around it the yard
 * goes on: the beam, more containers in dim steel, the quay, the water, and spray in the sky.
 *
 * | motion                                                         | ms (idle, hover)     |
 * | the printer glides to the next chunk (ease out)                | 120 to 320 by length |
 * | a stripe: skip, learn (the letter rises into its slot), match  | 110, 220, 180        |
 * |                                                                | 80, 150, 120         |
 * | clash: `x` stamps under the stripe, printer jolts a cell back  | 420; 400, held 760   |
 * | grow: slot ink drains, the right bracket pushes out one cell   | 260, 220             |
 * | hold: slots flare                                              | 300, 280             |
 * | ink a gap: a drop falls, the stripe lights                     | 140, 130             |
 * | `+k` floats up two rows (idle) or one (hover) and fades        | 700, 1100            |
 * | idle start: a rest                                             | 300                  |
 * | idle end: the printer runs home and drains (800), then spray   | 800 + 800            |
 * |   gusts across and each inked gap blinks back to `?`           |                      |
 * | hover start: copies lift (90 ms apart), marks drop, they join  | 520 + 720            |
 * | hover end: the ribbon reels off to the right, printer home     | 760                  |
 *
 * | loop  | tries                                                     | ms    |
 * | idle  | rest, A 1 miss, A 2 holds, B 1 holds, C 1 miss, C 2 miss, | 11140 |
 * |       | C 3 holds, then home and the gust                         |       |
 * | hover | lift, join, ribbon 1 miss, 2 near miss, 3 miss, 4 holds,  | 12230 |
 * |       | reel off                                                  |       |
 */
import { Canvas } from '#lib/scene.js';
import type { Tone } from '#lib/replay/surface/ascii.js';

type Ink = 'r' | 'y' | 'g' | 'b';
type Stripe = Ink | null;

const INK: Record<Ink, Tone> = { r: 'red', y: 'warm', g: 'cool', b: 'ice' };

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
const ROOF = 5;
const BARS = 6;
const LETTERS = 7;
const PANEL = 8;
const FLOOR = 9;
const QUAY = 10;
const WATER = 11;

/** A barcode as the printer reads it: where each stripe sits, and its row. */
interface Tape {
	key: string;
	xs: number[];
	row: number;
	inks: Stripe[];
}
const TAPES: Tape[] = STRIPS.map((inks, s) => ({ key: 'ABC'[s], xs: inks.map((_, i) => BOX_X[s] + 1 + i), row: LETTERS, inks }));
const RIBBON: Tape = { key: 'R', xs: STRIPS.flat().map((_, i) => RIBBON_X + i), row: LANE, inks: STRIPS.flat() };

interface State {
	/** The printer's left bracket. */
	px: number;
	k: number;
	slots: Stripe[];
	/** Inked gaps, by `key:i`. */
	inked: Record<string, Ink>;
}

type Beat = { start: number; dur: number; st: State } & (
	| { kind: 'glide'; to: number; k1: number }
	| { kind: 'check'; tape: Tape; i: number; slot: number; res: 'skip' | 'learn' | 'match' }
	| { kind: 'clash'; tape: Tape; i: number; slot: number }
	| { kind: 'grow' }
	| { kind: 'hold' }
	| { kind: 'ink'; tape: Tape; i: number; slot: number }
	| { kind: 'rest' | 'gust' | 'lift' | 'join' | 'reel' }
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
	skip: 110,
	learn: 220,
	match: 180,
	clash: () => 420,
	grow: 260,
	hold: 300,
	ink: 140,
	glide: (n) => Math.min(320, Math.max(120, 90 + 40 * n))
};
const HOVER_TIMING: Timing = {
	skip: 80,
	learn: 150,
	match: 120,
	// Two slots fail only on the ribbon's last stripe: the near miss, held longest.
	clash: (k, i) => (k === 2 && i === RIBBON.inks.length - 1 ? 760 : 400),
	grow: 220,
	hold: 280,
	ink: 130,
	glide: (n) => Math.min(280, Math.max(110, 80 + 30 * n))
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

	glide(to: number, dur: number, k1 = this.st.k) {
		if (to === this.st.px && k1 === this.st.k) return;
		this.push(dur, { kind: 'glide', to, k1 });
		this.st.px = to;
		if (k1 !== this.st.k) [this.st.k, this.st.slots] = [k1, new Array<Stripe>(k1).fill(null)];
	}

	/** The day's search on one tape, from the printer's slots as they are; returns when it holds. */
	measure(tape: Tape, T: Timing, endOnLast = false) {
		const n = tape.inks.length;
		const chunkX = (c: number, k: number) => tape.xs[c * k] - 1;
		for (;;) {
			const k = this.st.k;
			let clashed = false;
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
						const dur = T.clash(k, i);
						this.effects.push({ kind: 'x', start: this.at, end: this.at + dur + T.grow, x: tape.xs[i], y: tape.row + 1 });
						this.push(dur, { kind: 'clash', tape, i, slot: j });
						this.push(T.grow, { kind: 'grow' });
						[this.st.k, this.st.slots] = [k + 1, new Array<Stripe>(k + 1).fill(null)];
						clashed = true;
						break;
					}
				}
			}
			if (clashed) continue;
			this.push(T.hold, { kind: 'hold' });
			const chunks = Math.ceil(n / k);
			for (let c = 0; c < chunks; c++) {
				const gaps = [...Array(k).keys()].filter((j) => c * k + j < n && !tape.inks[c * k + j]);
				if (!gaps.length) continue;
				this.glide(chunkX(c, k), T.glide(Math.abs(chunkX(c, k) - this.st.px)));
				for (const j of gaps) {
					this.push(T.ink, { kind: 'ink', tape, i: c * k + j, slot: j });
					this.st.inked[`${tape.key}:${c * k + j}`] = this.st.slots[j]!;
				}
			}
			if (endOnLast) this.glide(chunkX(chunks - 1, k), T.glide(Math.abs(chunkX(chunks - 1, k) - this.st.px)));
			return k;
		}
	}
}

const HOME = TAPES[0].xs[0] - 1;
const GUST_MS = 800;
/** How long an inked gap blinks back and forth once the gust reaches it. */
const BLINK = 100;
const fresh = (): State => ({ px: HOME, k: 1, slots: [null], inked: {} });

/** Idle: a rest, the three barcodes in turn, then home and a gust of spray that scours the inked gaps. */
function idleLoop() {
	const tl = new Timeline(fresh());
	tl.push(300, { kind: 'rest' });
	TAPES.forEach((tape, s) => {
		const k = tl.measure(tape, IDLE_TIMING);
		const x = BOX_X[s] + Math.floor((tape.inks.length + 2) / 2) - 1;
		tl.effects.push({ kind: 'tally', start: tl.at, end: tl.at + 700, x, y: LANE2, text: `+${k}`, rise: 2, step: 250 });
		tl.push(300, { kind: 'rest' });
		if (s < 2) tl.glide(TAPES[s + 1].xs[0] - 1, 300, 1);
		else tl.glide(HOME, 800, 1);
	});
	tl.push(GUST_MS, { kind: 'gust' });
	return tl;
}

/** Hover: the strips lift and join, the ribbon is searched, then it reels away. */
function hoverLoop() {
	const tl = new Timeline(fresh());
	tl.push(520, { kind: 'lift' });
	tl.push(720, { kind: 'join' });
	tl.st.px = RIBBON.xs[0] - 1;
	const k = tl.measure(RIBBON, HOVER_TIMING, true);
	tl.effects.push({ kind: 'tally', start: tl.at, end: tl.at + 1100, x: RIBBON_X + 2, y: HEAD, text: `+${k}`, rise: 1, step: 260 });
	tl.push(1100, { kind: 'rest' });
	tl.push(760, { kind: 'reel' });
	return tl;
}

const IDLE = idleLoop();
const HOVERING = hoverLoop();

export const core = { cols: 21, rows: 13 };
export const PERIOD = IDLE.at;
export const HOVER = HOVERING.at;
/** At rest: C has just held, all three barcodes inked, `+3` rising under the printer. */
export const STILL = IDLE.effects.filter((e) => e.kind === 'tally')[2].start + 270;
/** Under reduced motion, hovered: four slots hold, the ribbon is inked, `+4` stands over it. */
export const HOVER_STILL = HOVERING.effects.filter((e) => e.kind === 'tally')[0].start + 500;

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
}

function slotsOf(st: State): View['slots'] {
	return st.slots.map((s) => (s ? { ch: s, tone: INK[s] } : { ch: '_', tone: 'line' }));
}

/** Draws the beat playing at `u` ms into it. */
function view(beat: Beat): (u: number) => View {
	const st = beat.st;
	return (u) => {
		const v: View = { px: st.px, k: st.k, slots: slotsOf(st), brackets: 'mid', stripe: {}, fill: {}, marks: [] };
		const p = u / beat.dur;
		switch (beat.kind) {
			case 'glide': {
				v.px = st.px + (beat.to - st.px) * easeOut(p);
				if (beat.k1 !== st.k) {
					// The ink drains first, then the brackets pull in.
					v.slots = v.slots.map((s) => (s.ch === '_' ? s : p < 0.18 ? { ch: s.ch, tone: 'dim' } : { ch: '_', tone: 'line' }));
					const k = p < 0.3 ? st.k : Math.round(st.k + (beat.k1 - st.k) * easeOut((p - 0.3) / 0.6));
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
					// never cuts through the container) and lands bright in its slot.
					const low = Math.min(beat.tape.row - 1, LANE2);
					const lanes = low - HEAD;
					if (p < 0.45) v.stripe[key] = 'hot';
					const rise = (p - 0.25) / 0.4;
					if (rise < 0) v.slots[beat.slot] = { ch: '_', tone: 'ice' };
					else if (rise < 1 && lanes > 0) {
						const y = low - Math.floor(rise * (lanes + 1));
						if (y > HEAD) v.marks.push({ x: beat.tape.xs[beat.i], y, ch: ink!, tone: INK[ink!] });
						v.slots[beat.slot] = y > HEAD ? { ch: '_', tone: 'ice' } : { ch: ink!, tone: 'hot' };
					} else v.slots[beat.slot] = { ch: ink!, tone: p < 0.9 ? 'hot' : INK[ink!] };
				}
				break;
			}
			case 'clash': {
				// A jolt: the printer jumps a cell back and swings home.
				if (u >= 90 && u < 230) v.px -= 1;
				break;
			}
			case 'grow': {
				v.slots = v.slots.map((s) => (s.ch === '_' ? s : u < 70 ? { ch: s.ch, tone: 'dim' } : { ch: '_', tone: 'line' }));
				if (u >= 140) {
					v.k = st.k + 1;
					v.slots.push({ ch: '_', tone: 'line' });
				}
				break;
			}
			case 'hold': {
				const tone: Tone = p < 0.35 ? 'hot' : p < 0.7 ? 'warm' : 'mid';
				v.brackets = tone;
				if (p < 0.5) v.slots = v.slots.map((s) => ({ ch: s.ch, tone: 'hot' }));
				break;
			}
			case 'ink': {
				const key = `${beat.tape.key}:${beat.i}`;
				const x = beat.tape.xs[beat.i];
				v.slots[beat.slot] = { ch: v.slots[beat.slot].ch, tone: 'hot' };
				// A drop of ink falls through the lane rows above the stripe, then the stripe takes it.
				const rows = beat.tape.row - HEAD - 1;
				if (rows > 0 && p < 0.55) {
					const y = HEAD + 1 + Math.min(rows - 1, Math.floor((p / 0.55) * Math.min(rows, 2)));
					v.marks.push({ x, y, ch: "'", tone: INK[st.slots[beat.slot]!] });
				}
				if (p >= 0.45) [v.stripe[key], v.fill[key]] = ['hot', st.slots[beat.slot]!];
				break;
			}
			case 'join':
				v.px = st.px + (RIBBON.xs[0] - 1 - st.px) * easeInOut((u - 200) / 520);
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
	for (let x0 = BOX_X[0] - 7; x0 + 5 > left; x0 -= 7) {
		container(x0, 3, 'line');
		for (let i = 0; i < 3; i++) set(x0 + 1 + i, BARS, ':', 'dim');
	}
	for (let x0 = BOX_X[2] + 7; x0 < right; x0 += 7) {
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
	const front = beat.kind === 'gust' ? left - 4 + sweep * (u / beat.dur) : null;
	const shown = (tape: Tape, i: number): Stripe => {
		const ink = tape.inks[i] ?? inked[`${tape.key}:${i}`] ?? v.fill[`${tape.key}:${i}`] ?? null;
		if (front === null || tape.inks[i] || !ink) return ink;
		// Time since the front passed this stripe: scoured, a last blink of ink, scoured for good.
		const since = ((front - tape.xs[i]) * beat.dur) / sweep;
		return since < 0 || (since > BLINK && since < 2 * BLINK) ? ink : null;
	};

	// The three containers and their barcodes.
	TAPES.forEach((tape, s) => {
		container(BOX_X[s], tape.inks.length, 'mid');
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
				const y = rise < 0.7 ? LANE2 : LANE;
				const slide = beat.kind === 'join' ? easeInOut((u - 200) / 520) : 0;
				const dx = Math.round(slide * (RIBBON.xs[0] + TAPES.slice(0, s).reduce((n, t) => n + t.inks.length, 0) - tape.xs[0]));
				tape.inks.forEach((ink, i) => {
					const { ch, tone } = letter(ink);
					set(tape.xs[i] + dx, y, ch, tone);
				});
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
				const { ch, tone } = letter(ink, v.stripe[`R:${i}`]);
				set(RIBBON.xs[i] + off, LANE, ch, tone);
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

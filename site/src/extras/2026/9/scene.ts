/**
 * 2026, day 9, Peaceful Parlor: the comic panel. Behind the parlor counter a pencil sketch of the soft
 * serve machine's burnt mainboard lies on a notepad, the way the day's code reads it: tiles that
 * survived, blank burnt tiles (`·`) and pads (`[#]`). The soft serve machine stands top left, two
 * glum Elves wait at the counter top right.
 *
 * Idle (part 1): the pencil is two ticks on the sheet's margins (`v` on the binding, `>` on the sheet's
 * left side) that slide to a blank tile, and a bracket `[ ]` that draws in on it. Where the edges, the
 * pads and the neighbours that point in leave one shape, those constraints pulse and the shape clicks in
 * (`ice`, centre first, then its arms, flaring in its own tone); where two or more still fit, their
 * middle cells flicker in turn inside the bracket and it gives up, red with a `?`. A miss in the middle, the corner `F`, the
 * `-` over the pad, a near miss (`-` or `7`), the `J`, then three fast hits. Six tiles worked out and
 * seven blanks left, the page tears off bottom up and a fresh copy of the sketch is underneath.
 * Hover (part 2): a spark (`*`) runs the traces from the top. Laying `|` and `7` closes a small loop
 * too soon: it flares, the traces off it go dark, magic smoke puffs from the machine, the two wrong
 * tiles turn red, the spark backs out down them to the open end and they step out. An `F` lays in, and
 * the spark runs round the right side, the pencil laying each blank's shape (`violet`) just before it
 * arrives, until it meets its tail. A fast lap lights every tile; the machine shudders, drops a cone
 * and swirls soft serve into it; the Elves cheer and one reaches its arm out, carries the cone back and
 * eats it in three bites. The page tears off (the Elves startled, then glum at the fresh copy); the copy
 * underneath holds the part 1 board.
 *
 * The board is made up for the panel; nothing comes from a puzzle input. 6 by 4 tiles (`#` a pad,
 * `.` burnt):
 *   sketch   after part 1   one loop
 *   .-...7   F--..7         F----7
 *   L7#...   L7#...         L7#F7|
 *   F..J..   FJFJ..         FJFJ||
 *   L-J#..   L-J#LJ         L-J#LJ
 * Part 1 forces six tiles and stalls on seven, each still open to two shapes or more. Of the fills,
 * `(3,0)=7, (3,1)=|` closes the left half as a loop on its own and leaves the right half a second
 * loop: the hover's near miss. Only the fill on the right makes one loop.
 *
 * Core: 21 by 12 cells. Rows 0 to 2 the machine (cols 0 to 8, nozzle `Y` at col 4) and the Elves (cols
 * 11 to 20); row 3 the counter top (cols 13 to 20) and, in the hover, the swirl; row 4 the cone; row 5
 * the notepad's binding with the column tick; rows 6 to 9 the board (a tile 3 cells by 1 row, cols 2
 * to 19, `:` sides at 1 and 20), the row tick standing in for the left `:` on its row; row 10 the
 * sheet's torn edge; row 11 the counter's front. Col 0 stays clear beside the sheet. Around it the
 * parlor goes on: shelves of tubs above, windows with snow drifting down at the sides (their frames a
 * blank column off the core), a checkered floor below, all quiet.
 *
 * Tones, one job each: surviving traces `mid`; tiles worked out in part 1 `ice`; tiles laid in part 2
 * `violet`; blanks and scenery `dim`; pads, sheet and the quiet machine `line`; the machine awake (while
 * it smokes, shudders and swirls) `cool`, through `mid`; pencil ticks, bracket, flickering shapes and
 * Elves `text`; misses, wrong tiles and the smoke they cause `red`; the spark `warm`, its tip `spark`;
 * the cone `hot`; the swirl `orchid`. A tile flares by its glow step in its own tone, never in `warm`.
 *
 * | idle beat                                                          | ms           |
 * | rest on the fresh sketch, ticks on (5,3)                           | 0 to 300     |
 * | (4,1): slide 300, bracket 100, three shapes 180 each, red 260,     | 300 to 1600  |
 * |   bracket fades 100                                                |              |
 * | (0,0): slide 300, bracket 100, edges and arms pulse 300, `F` 400   | 1600 to 2700 |
 * | (2,0): slide 250, bracket 100, pad and top edge pulse 250, `-` 350 | 2700 to 3650 |
 * | (3,0): slide 250, bracket 100, `-` `7` `-` `7` 170 each, red 220,  | 3650 to 5000 |
 * |   fade 100                                                         |              |
 * | (1,2): slide 300, bracket 100, `F` and `7` pulse 250, `J` 350      | 5000 to 6000 |
 * | (2,2) `F`, (4,3) `L`, (5,3) `J`: slide 150, bracket 60, click 240  | 6000 to 7350 |
 * | held (`STILL` 7650)                                                | 7350 to 7950 |
 * | the page tears off bottom up: tug 200, curl climbs 120 a row,      | 7950 to 9150 |
 * |   over the binding 200, thrown off 100, rest 100                   |              |
 *
 * | hover beat                                                         | ms            |
 * | the spark lights on (1,0): faint, lit, bright                      | 0 to 400      |
 * | it runs left and down the traces to the open end at (3,2)          | 400 to 1600   |
 * | `|` lays into (3,1), `7` into (3,0), the spark climbs and runs     | 1600 to 2200  |
 * |   back to its tail: a small loop closes                            |               |
 * | the small loop flares                                              | 2200 to 2550  |
 * | the traces off it go dark; smoke puffs; the wrong tiles turn red   | 2550 to 3200  |
 * | the spark backs out down the red tiles to (3,2), the dark traces   | 3150 to 3550  |
 * |   come back, the wrong tiles dim and step out                      |               |
 * | the pencil moves to (3,1) and `F` lays in                          | 3450 to 3900  |
 * | the spark runs round the right side, the pencil laying each blank  | 3900 to 5500  |
 * |   ahead of it, then going home                                     |               |
 * | it meets its tail; a fast lap lights every tile and settles        | 5500 to 6100  |
 * | the machine wakes and shudders twice                               | 6100 to 6500  |
 * | a cone drops, a swirl curls into it, the Elves cheer, spoons up    | 6500 to 7300  |
 * | held (`HOVER_STILL` 7650)                                          | 7300 to 8000  |
 * | an Elf's arm reaches 450, carries the cone back 550, three bites   | 8000 to 9600  |
 * |   450, the hand goes home 150                                      |               |
 * | the page tears off as in idle (Elves startled, then glum); the     | 9600 to 10800 |
 * |   copy holds the part 1 board                                      |               |
 */
import { Beats, Canvas, cellGlow, place, quadInOut, scroll, wrap, type Point, type Tone } from '#lib/scene.js';

export const core = { cols: 21, rows: 12 };

/** The made up board, row by row: a shape letter, `#` a pad, `.` burnt. */
const SKETCH = ['.-...7', 'L7#...', 'F..J..', 'L-J#..'];
const P1 = ['F--..7', 'L7#...', 'FJFJ..', 'L-J#LJ'];
const LOOP = ['F----7', 'L7#F7|', 'FJFJ||', 'L-J#LJ'];
const W = 6;
const H = 4;

/** A tile's three cells. */
const GLYPH: Record<string, string> = { '-': '---', '|': ' | ', F: ' .-', '7': '-. ', L: " '-", J: "-' ", '#': '[#]', '.': ' · ' };

/** Core layout. */
const BX = 2;
const BY = 6;
const BINDING = 5;
const EDGE = 10;
const FRONT = 11;
/** The sheet's sides; col 0 stays clear, so nothing on the sheet touches the window frame. */
const LEFT = 1;
const RIGHT = 20;
/** The row tick slides down the sheet's left side, standing in for its `:` on the row it marks. */
const LANE = LEFT;
/** The left Elf's first column (the right Elf stands 5 further on). */
const ELF = 11;
const NOZZLE: Point = { x: 4, y: 2 };

/** Glow levels, one per step. */
const FAINT = 0.2;
const LIT = 0.5;
const BRIGHT = 0.9;
const FLARE = 1.2;

type Tile = readonly [number, number];
const key = ([i, j]: Tile) => `${i},${j}`;
const centre = ([i, j]: Tile): Point => ({ x: BX + 3 * i + 1, y: BY + j });

type SetCell = (x: number, y: number, ch: string, tone: Tone, level?: number) => void;
/** A light with its halo rings on the blank cells around it (`Canvas.light`), in core cells. */
type Light = (x: number, y: number, ch: string, level: number, tone: Tone) => void;

/** How a tile is drawn: its shape, tone and glow level; `centre` draws only its middle cell, as it draws in. */
interface Look {
	shape: string;
	tone: Tone;
	level?: number;
	centre?: boolean;
}

/** The look of every tile of a board as the sketch tones it: survivors `mid`, part 1 tiles `ice`. */
function looksOf(board: readonly string[]): Look[][] {
	return board.map((row, j) =>
		[...row].map((shape, i) => {
			if (shape === '#') return { shape, tone: 'line' as Tone };
			if (shape === '.') return { shape, tone: 'dim' as Tone };
			return { shape, tone: (SKETCH[j][i] === '.' ? 'ice' : 'mid') as Tone };
		})
	);
}

function drawTile(set: SetCell, [i, j]: Tile, look: Look) {
	const cells = GLYPH[look.shape];
	for (let d = 0; d < 3; d++) {
		if (look.centre && d !== 1) continue;
		const ch = cells[d];
		if (ch !== ' ') set(BX + 3 * i + d, BY + j, ch, look.tone, look.level);
	}
}

/** One row of the page: its sides and tiles, or its torn bottom edge; `left` tones the left side (pulsing as an edge). */
function drawPageRow(set: SetCell, y: number, looks: Look[][], left: Tone = 'line') {
	if (y === EDGE) {
		set(LEFT, y, "'", 'line');
		for (let x = LEFT + 1; x < RIGHT; x++) set(x, y, '~', 'line');
		set(RIGHT, y, "'", 'line');
		return;
	}
	const j = y - BY;
	set(LEFT, y, ':', left);
	set(RIGHT, y, ':', 'line');
	for (let i = 0; i < W; i++) drawTile(set, [i, j], looks[j][i]);
}

/**
 * The page tearing off, `u` ms in (1200 in all): a tug at the bottom corner, a curl climbing a row
 * every 120 ms with the fresh page under it, the curl folding over the binding and thrown off.
 */
const TEAR = 1200;
function drawTear(set: SetCell, u: number, old: Look[][], fresh: Look[][]) {
	const climb = u - 200;
	/** The curl's row: below the page while it tugs, 10 up to 6 as it climbs, then over the binding. */
	const curl = climb < 0 ? EDGE + 1 : climb < 600 ? EDGE - Math.floor(climb / 120) : null;
	for (let y = BY; y <= EDGE; y++) {
		if (curl !== null && y === curl) {
			set(LEFT, y, '\\', 'dim');
			for (let x = LEFT + 1; x < RIGHT; x++) set(x, y, '~', 'dim');
			set(RIGHT, y, '/', 'dim');
		} else drawPageRow(set, y, curl === null || y > curl ? fresh : old);
	}
	if (climb < 0) {
		// The tug: the bottom right corner lifts.
		if (u >= 60) set(RIGHT, EDGE, ',', 'line');
		if (u >= 130) {
			set(RIGHT - 1, EDGE, '.', 'line');
			set(RIGHT, EDGE, '/', 'line');
		}
	} else if (climb >= 600 && climb < 800) {
		set(LEFT, BINDING - 1, '\\', 'dim');
		for (let x = LEFT + 1; x < RIGHT; x++) set(x, BINDING - 1, '~', 'dim');
		set(RIGHT, BINDING - 1, '/', 'dim');
	} else if (climb >= 800 && climb < 900) for (let x = 6; x <= 15; x++) set(x, BINDING - 1, '~', 'dim');
}

// ---- The parlor ----

const MACHINE = ['.-------.', '|[o] ~~ |', "'---Y---'"];

function drawMachine(set: SetCell, dx = 0, tone: Tone = 'line') {
	MACHINE.forEach((row, y) => [...row].forEach((ch, x) => ch !== ' ' && set(x + dx, y, ch, tone)));
}

/** The Elves: hats, faces, arms (`'|'` glum, `\|/` spoons up). */
function drawElves(set: SetCell, face: string, arms: string) {
	for (const x of [ELF, ELF + 5]) {
		set(x + 1, 0, '/', 'text');
		set(x + 2, 0, '\\', 'text');
		[...`(${face})`].forEach((ch, d) => set(x + d, 1, ch, 'text'));
		[...arms].forEach((ch, d) => set(x + 1 + d, 2, ch, 'text'));
	}
	// The counter top starts under the left Elf's body, leaving room for its hand and a cell of air
	// between the hand and the counter.
	for (let x = ELF + 2; x <= RIGHT; x++) set(x, 3, '=', 'line');
}

function drawSheet(set: SetCell) {
	for (let x = LEFT; x <= RIGHT; x++) set(x, BINDING, 'o', 'line');
	for (let x = 0; x < core.cols; x++) set(x, FRONT, '=', 'line');
}

/** The pencil: the column tick on the binding and the row tick in the lane left of the sheet. */
function drawTicks(set: SetCell, x: number, y: number) {
	set(x, BINDING, 'v', 'text');
	set(LANE, y, '>', 'text');
}

// ---- Idle ----

type Hint = { tile: Tile } | { edge: 'top' | 'left' | 'bottom' };
interface Try {
	tile: Tile;
	slide: number;
	bracket: number;
	/** A hit: the constraints that pulse, how long, then the shape clicking in. */
	hints?: Hint[];
	hint?: number;
	place?: number;
	/** A miss: the shapes that flicker in turn, each `flick` ms, then the bracket red and fading. */
	shapes?: string[];
	flick?: number;
	red?: number;
	fade?: number;
}

const TRIES: Try[] = [
	{ tile: [4, 1], slide: 300, bracket: 100, shapes: ['-', '|', 'F'], flick: 180, red: 260, fade: 100 },
	{ tile: [0, 0], slide: 300, bracket: 100, hints: [{ edge: 'top' }, { edge: 'left' }, { tile: [1, 0] }, { tile: [0, 1] }], hint: 300, place: 400 },
	{ tile: [2, 0], slide: 250, bracket: 100, hints: [{ edge: 'top' }, { tile: [2, 1] }], hint: 250, place: 350 },
	{ tile: [3, 0], slide: 250, bracket: 100, shapes: ['-', '7', '-', '7'], flick: 170, red: 220, fade: 100 },
	{ tile: [1, 2], slide: 300, bracket: 100, hints: [{ tile: [0, 2] }, { tile: [1, 1] }], hint: 250, place: 350 },
	{ tile: [2, 2], slide: 150, bracket: 60, place: 240 },
	{ tile: [4, 3], slide: 150, bracket: 60, place: 240 },
	{ tile: [5, 3], slide: 150, bracket: 60, place: 240 }
];
const HOME: Tile = [5, 3];

type IdleKind = 'rest' | 'try' | 'hold' | 'tear';
const idle = new Beats<{ kind: IdleKind; n: number }>();
idle.push(300, { kind: 'rest', n: -1 });
const tryLength = (t: Try) =>
	t.slide + t.bracket + (t.shapes ? t.shapes.length * t.flick! + t.red! + t.fade! : (t.hint ?? 0) + t.place!);
const TRY_AT = TRIES.map((t, n) => idle.push(tryLength(t), { kind: 'try', n }));
idle.hold(600, { kind: 'hold', n: -1 });
idle.push(TEAR, { kind: 'tear', n: -1 });

export const PERIOD = idle.length;
/** At rest: part 1 done, six tiles worked out, seven blanks left. */
export const STILL = idle.held;

/** A shape clicking in, `u` ms into a click of `ms`: centre first, faint; then whole, climbing to a flare and settling. */
function clickLook(shape: string, tone: Tone, u: number, ms: number): Look {
	const k = u / ms;
	if (k < 0.2) return { shape, tone, level: FAINT, centre: true };
	if (k < 0.4) return { shape, tone, level: LIT };
	if (k < 0.6) return { shape, tone, level: BRIGHT };
	if (k < 0.8) return { shape, tone, level: FLARE };
	if (k < 1) return { shape, tone, level: BRIGHT };
	return { shape, tone };
}

function drawIdle(set: SetCell, t: number) {
	const { beat, u } = idle.beatAt(t);
	const looks = looksOf(SKETCH);
	// Every hit placed so far.
	TRIES.forEach((tr, n) => {
		if (!tr.place) return;
		const placeAt = TRY_AT[n] + tr.slide + tr.bracket + (tr.hint ?? 0);
		const [i, j] = tr.tile;
		if (t >= placeAt && beat.kind !== 'tear') looks[j][i] = clickLook(P1[j][i], 'ice', t - placeAt, tr.place);
		else if (t >= placeAt) looks[j][i] = { shape: P1[j][i], tone: 'ice' };
	});

	drawSheet(set);
	let tick = HOME;
	let from = HOME;
	let slideK = 1;
	/** Cells to pulse, and the bracket over the tile tried. */
	const pulse: Hint[] = [];
	let bracket: { tile: Tile; tone: Tone; shown: number; inside?: string } | null = null;

	if (beat.kind === 'try') {
		const tr = TRIES[beat.n];
		tick = tr.tile;
		from = beat.n === 0 ? HOME : TRIES[beat.n - 1].tile;
		slideK = quadInOut(u / tr.slide);
		const b = u - tr.slide;
		if (b >= 0) {
			const shown = b < tr.bracket / 2 ? 1 : 2;
			const after = b - tr.bracket;
			if (tr.shapes) {
				const flicks = tr.shapes.length * tr.flick!;
				if (after < 0) bracket = { tile: tr.tile, tone: 'text', shown };
				else if (after < flicks) bracket = { tile: tr.tile, tone: 'text', shown: 2, inside: tr.shapes[Math.floor(after / tr.flick!)] };
				else if (after < flicks + tr.red!) bracket = { tile: tr.tile, tone: 'red', shown: 2, inside: '?' };
				else if (after < flicks + tr.red! + tr.fade!) bracket = { tile: tr.tile, tone: 'dim', shown: 2, inside: '?' };
			} else {
				const hint = tr.hint ?? 0;
				if (after < hint) {
					bracket = { tile: tr.tile, tone: 'text', shown: 2 };
					if (after < hint * 0.7) pulse.push(...(tr.hints ?? []));
				} else if (after < 0) bracket = { tile: tr.tile, tone: 'text', shown };
			}
		}
	}

	// The constraints pulsing: tiles step up to bright in their own tone, edges and pads to `mid`.
	const [ti] = tick;
	for (const h of pulse)
		if ('tile' in h) {
			const [i, j] = h.tile;
			const look = looks[j][i];
			looks[j][i] = look.shape === '#' ? { ...look, tone: 'mid' } : { ...look, level: BRIGHT };
		}

	if (beat.kind === 'tear') drawTear(set, u, looks, looksOf(SKETCH));
	else for (let y = BY; y <= EDGE; y++) drawPageRow(set, y, looks, pulse.some((h) => 'edge' in h && h.edge === 'left') ? 'mid' : 'line');

	for (const h of pulse)
		if ('edge' in h && h.edge === 'top') for (let d = 0; d < 3; d++) set(BX + 3 * ti + d, BINDING, 'o', 'mid');

	if (bracket) {
		const x = BX + 3 * bracket.tile[0];
		const y = BY + bracket.tile[1];
		// The bracket keeps its two cells; a shape being tried shows only its middle cell inside it.
		const inside = bracket.inside;
		set(x, y, '[', bracket.tone);
		if (bracket.shown > 1) set(x + 2, y, ']', bracket.tone);
		if (inside) set(x + 1, y, inside === '?' ? '?' : GLYPH[inside][1], bracket.tone);
	}

	const cx = Math.round(centre(from).x + (centre(tick).x - centre(from).x) * slideK);
	const cy = Math.round(centre(from).y + (centre(tick).y - centre(from).y) * slideK);
	drawTicks(set, cx, cy);
	drawMachine(set);
	drawElves(set, 'u_u', "'|'");
}

// ---- Hover ----

/** The cells a spark passes along a run of tiles: arm cells where it crosses sideways, the centres. */
function cellPath(tiles: readonly Tile[]): Point[] {
	const cells: Point[] = [];
	tiles.forEach((tile, n) => {
		const c = centre(tile);
		const prev = tiles[n - 1];
		const next = tiles[n + 1];
		if (prev && prev[1] === tile[1]) cells.push({ x: c.x + Math.sign(prev[0] - tile[0]), y: c.y });
		cells.push(c);
		if (next && next[1] === tile[1]) cells.push({ x: c.x + Math.sign(next[0] - tile[0]), y: c.y });
	});
	return cells;
}

const tileOf = (p: Point): Tile => [Math.floor((p.x - BX) / 3), p.y - BY];

interface Run {
	tiles: Tile[];
	cells: Point[];
	start: number;
	end: number;
}
const run = (tiles: Tile[], start: number, end: number): Run => ({ tiles, cells: cellPath(tiles), start, end });

/** Left and down from the top to the open end. */
const R1 = run([[1, 0], [0, 0], [0, 1], [1, 1], [1, 2], [0, 2], [0, 3], [1, 3], [2, 3], [2, 2], [3, 2]], 400, 1600);
/** The wrong turn: up the `|` and the `7`, back to the tail. */
const RW = run([[3, 2], [3, 1], [3, 0], [2, 0], [1, 0]], 1800, 2200);
/** The current backing out of the wrong turn: from the tail down the red tiles to the open end. */
const RB = run([[1, 0], [2, 0], [3, 0], [3, 1], [3, 2]], 3150, 3400);
/** Round the right side and home. */
const R2 = run([[3, 2], [3, 1], [4, 1], [4, 2], [4, 3], [5, 3], [5, 2], [5, 1], [5, 0], [4, 0], [3, 0], [2, 0], [1, 0]], 3900, 5500);
/** The whole loop from the tail, the way the spark went: the order of the fast lap. */
const LAP: Tile[] = [...R1.tiles, ...R2.tiles.slice(1, -1)];
const SMALL = new Set([...R1.tiles, ...RW.tiles].map(key));
const OFF = [[5, 0], [4, 3], [5, 3]] as Tile[];

/** When a run's spark reaches its cell `k`. */
const reach = (r: Run, k: number) => r.start + ((r.end - r.start) * k) / (r.cells.length - 1);
const firstReach = (r: Run, tile: Tile) => reach(r, r.cells.findIndex((c) => key(tileOf(c)) === key(tile)));

/** The tiles laid in part 2: shape, when they lay in, and (for the wrong ones) when they turn red and go. */
interface Laid {
	tile: Tile;
	shape: string;
	at: number;
	ms: number;
	red?: number;
	gone?: number;
}
const LAID: Laid[] = [
	{ tile: [3, 1], shape: '|', at: 1600, ms: 200, red: 2750, gone: 3550 },
	{ tile: [3, 0], shape: '7', at: 1700, ms: 200, red: 2750, gone: 3550 },
	{ tile: [3, 1], shape: 'F', at: 3600, ms: 300 },
	...R2.tiles
		.filter(([i, j]) => P1[j][i] === '.' && !(i === 3 && j === 1))
		.map((tile) => ({ tile, shape: LOOP[tile[1]][tile[0]], at: firstReach(R2, tile) - 200, ms: 200 }))
];

const TRAIL = 180;
const FLARE_AT = 2250;
const FLARE_END = 2550;
const LAP_AT = 5500;
const LAP_STEP = 20;
const LAP_MS = 180;
const DARK_AT = 2550;
const BACK_AT = 3300;
/** When the wrong tiles step down from red, 100 ms before they go. */
const RED_DIM = 3450;

type HoverKind = 'current' | 'shudder' | 'swirl' | 'hold' | 'eat' | 'tear';
const hover = new Beats<{ kind: HoverKind }>();
hover.push(6100, { kind: 'current' });
const SHUDDER = hover.push(400, { kind: 'shudder' });
const SWIRL = hover.push(800, { kind: 'swirl' });
hover.hold(700, { kind: 'hold' });
const EAT = hover.push(1600, { kind: 'eat' });
const HOVER_TEAR = hover.push(TEAR, { kind: 'tear' });

export const HOVER = hover.length;
/** Under reduced motion, hovered: one loop, every tile lit, the cone full and the Elves cheering. */
export const HOVER_STILL = hover.held;

/** The spark's head now: its cell, glyph, tone and glow level. */
function sparkAt(h: number): { at: Point; tone: Tone; level?: number; behind?: Point } | null {
	const along = (r: Run) => {
		const k = Math.min(r.cells.length - 1, Math.floor(((h - r.start) / (r.end - r.start)) * (r.cells.length - 1)));
		return { at: r.cells[k], tone: 'spark' as Tone, behind: k > 0 ? r.cells[k - 1] : undefined };
	};
	const ramp = (u: number) => (u < 0 ? 0 : u < 100 ? FAINT : u < 220 ? LIT : BRIGHT);
	const tail = centre([1, 0]);
	const end = centre([3, 2]);
	if (h < R1.start) return h < 60 ? null : { at: tail, tone: 'warm', level: ramp(h - 60) };
	if (h < R1.end) return along(R1);
	if (h < RW.start) return { at: end, tone: 'warm', level: BRIGHT };
	if (h < RW.end) return along(RW);
	if (h < RB.start) return { at: tail, tone: 'warm', level: h >= 2350 && h < 2450 ? FLARE : BRIGHT };
	if (h < RB.end) return along(RB);
	if (h < R2.start) return { at: end, tone: 'warm', level: BRIGHT };
	if (h < R2.end) return along(R2);
	if (h < LAP_AT + 100) return { at: tail, tone: 'warm', level: FLARE };
	return null;
}

function hoverLooks(h: number): Look[][] {
	const looks = looksOf(P1);
	for (const l of LAID) {
		const [i, j] = l.tile;
		if (h < l.at || (l.gone !== undefined && h >= l.gone)) continue;
		if (l.gone === undefined && LAID.some((o) => o !== l && key(o.tile) === key(l.tile) && o.at > l.at && h >= o.at)) continue;
		const u = h - l.at;
		let look: Look = u < l.ms * 0.35 ? { shape: l.shape, tone: 'violet', level: FAINT, centre: true } : { shape: l.shape, tone: 'violet' };
		if (l.red !== undefined && h >= l.red) look = { shape: l.shape, tone: h >= l.gone! - 100 ? 'dim' : 'red' };
		looks[j][i] = look;
	}
	// The small loop flares once it closes.
	if (h >= FLARE_AT && h < FLARE_END)
		for (const k of SMALL) {
			const [i, j] = k.split(',').map(Number);
			if (looks[j][i].shape === '.' || looks[j][i].tone === 'red') continue;
			looks[j][i] = { ...looks[j][i], level: h >= 2350 && h < 2450 ? FLARE : BRIGHT };
		}
	// Off the small loop no current runs: the traces step down to dark and back up.
	for (const [i, j] of OFF) {
		const look = looks[j][i];
		if (h < DARK_AT || h >= BACK_AT + 100) continue;
		// `ice` passes through `mid` both ways, so it never jumps two steps.
		const via = look.tone === 'ice' && (h < DARK_AT + 100 || h >= BACK_AT);
		looks[j][i] = { ...look, tone: via ? 'mid' : h < BACK_AT ? 'dim' : look.tone };
	}
	// The lap: each tile steps up to bright in its own tone and settles.
	LAP.forEach(([i, j], k) => {
		const u = h - LAP_AT - k * LAP_STEP;
		if (u >= 0 && u < LAP_MS) looks[j][i] = { ...looks[j][i], level: BRIGHT };
	});
	return looks;
}

/** Whether a cell is still glowing from the spark passing it. */
function trailed(h: number, p: Point): boolean {
	for (const r of [R1, RW, RB, R2]) {
		const k = r.cells.findIndex((c) => c.x === p.x && c.y === p.y);
		if (k < 0) continue;
		const at = reach(r, k);
		// Behind the wrong turn the trace stays lit until the small loop flares; backing out, it goes
		// out before the red tiles dim.
		const until = r === RW ? Math.max(at + TRAIL, FLARE_AT) : r === RB ? Math.min(at + TRAIL, RED_DIM) : at + TRAIL;
		if (h >= at && h < until) return true;
	}
	return false;
}

/** The swirl curling out of the nozzle into the cone, `u` ms into the swirl: its glyph and glow level. */
const SWIRL_FRAMES: [number, string, number][] = [
	[200, ',', FAINT],
	[350, 'o', LIT],
	[500, '@', BRIGHT],
	[600, '@', FLARE],
	[700, '@', BRIGHT]
];
/**
 * The left Elf's reach: the hand's cells from beside the Elf down to the cone, each with the arm glyph
 * it leaves behind once the hand has passed, so the hand stays on its arm all the way.
 */
const REACH: [Point, string][] = [
	[{ x: ELF, y: 3 }, '/'],
	[{ x: ELF - 1, y: 4 }, '/'],
	[{ x: ELF - 2, y: 4 }, '_'],
	[{ x: ELF - 3, y: 4 }, '_'],
	[{ x: ELF - 4, y: 4 }, '_'],
	[{ x: ELF - 5, y: 4 }, '_'],
	[{ x: ELF - 6, y: 4 }, '_']
];
/** The reach takes 450 ms, the carry back 550, three bites 450, the hand goes home 150. */
const REACH_MS = 450;
const CARRY_MS = 550;
const BITES_MS = 450;
/** Where the hand holds the cone to eat it (under the face, the cone a cell clear of it and of the machine). */
const EAT_POSE = 0;
const CONE: Tone = 'hot';
const SMOKE: Tone = 'red';

/** The Elves' mood: glum, cheering once the swirl lands, startled as the page tears, glum at the fresh sketch. */
function mood(h: number): { face: string; arms: string } {
	const glum = { face: 'u_u', arms: "'|'" };
	const happy = { face: '^o^', arms: '\\|/' };
	if (h >= HOVER_TEAR) {
		const u = h - HOVER_TEAR;
		return u < 500 ? happy : u < 1000 ? { face: 'o_o', arms: "'|'" } : glum;
	}
	if (h < SWIRL + 400) return glum;
	return h < SWIRL + 500 ? { face: '^o^', arms: "'|'" } : happy;
}

/** The left Elf's arm reaching to cell `k` of `REACH`: its shoulder lowered, the arm, the hand (`c`). */
function drawArm(set: SetCell, k: number): Point {
	set(ELF + 1, 2, '_', 'text');
	for (let n = 0; n < k; n++) set(REACH[n][0].x, REACH[n][0].y, REACH[n][1], 'text');
	const p = REACH[k][0];
	set(p.x, p.y, 'c', 'text');
	return p;
}

/** The cone: dropped from the nozzle, filled by the swirl, then carried off by an Elf's arm and eaten. */
function drawCone(set: SetCell, light: Light, h: number) {
	if (h < SWIRL || h >= HOVER_TEAR) return;
	if (h < EAT) {
		const u = h - SWIRL;
		set(NOZZLE.x, u < 100 ? 3 : 4, 'V', CONE);
		let top: [string, number] | null = null;
		for (const [at, ch, level] of SWIRL_FRAMES) if (u >= at) top = [ch, level];
		if (top) light(NOZZLE.x, 3, top[0], top[1], 'orchid');
		return;
	}
	const u = h - EAT;
	const last = REACH.length - 1;
	if (u < REACH_MS) {
		set(NOZZLE.x, 4, 'V', CONE);
		light(NOZZLE.x, 3, '@', BRIGHT, 'orchid');
		drawArm(set, Math.round(quadInOut(u / REACH_MS) * last));
	} else if (u < REACH_MS + CARRY_MS) {
		const k = Math.round(last - quadInOut((u - REACH_MS) / CARRY_MS) * (last - EAT_POSE));
		const p = drawArm(set, k);
		set(p.x - 1, p.y, 'V', CONE);
		light(p.x - 1, p.y - 1, '@', LIT, 'orchid');
	} else if (u < REACH_MS + CARRY_MS + BITES_MS) {
		const bite = Math.floor((u - REACH_MS - CARRY_MS) / 150);
		const p = drawArm(set, EAT_POSE);
		set(p.x - 1, p.y, bite < 2 ? 'V' : 'v', CONE);
		if (bite < 2) light(p.x - 1, p.y - 1, bite === 0 ? 'o' : '.', LIT, 'orchid');
	} else if (u < REACH_MS + CARRY_MS + BITES_MS + 75) drawArm(set, 0);
}

/** The magic smoke: a puff rising from the machine's side while the small loop shorts it. */
function drawSmoke(set: SetCell, h: number) {
	const u = h - 2600;
	if (u < 0 || u >= 600) return;
	const puff: [number, number, string][] = u < 150 ? [[9, 2, '.']] : u < 300 ? [[9, 1, 'o']] : u < 450 ? [[9, 0, 'O']] : [[10, 0, '°']];
	for (const [x, y, ch] of puff) set(x, y, ch, SMOKE);
}

/** The machine is quiet `line`, and wakes to `cool` (through `mid`) while it is the focus: smoke, shudder, swirl. */
function machineTone(h: number): Tone {
	for (const [a, b] of [
		[2550, 3250],
		[SHUDDER - 100, SWIRL + 800]
	])
		if (h >= a && h < b) return h < a + 80 || h >= b - 80 ? 'mid' : 'cool';
	return 'line';
}

/** The pencil's stops in the hover: each tile as it lays in (arriving as it lays), then home before the lap. */
const STOPS: { tile: Tile; at: number; ms: number }[] = [
	...[...LAID].sort((a, b) => a.at - b.at).map((l) => ({ tile: l.tile, at: l.at, ms: 150 })),
	{ tile: HOME, at: LAP_AT, ms: 250 }
];
function pencilAt(h: number): Point {
	let pos = centre(HOME);
	let prev = -Infinity;
	for (const s of STOPS) {
		const start = Math.max(prev, s.at - s.ms);
		if (h < start) break;
		const to = centre(s.tile);
		if (h < s.at) {
			const k = quadInOut((h - start) / (s.at - start));
			return { x: Math.round(pos.x + (to.x - pos.x) * k), y: Math.round(pos.y + (to.y - pos.y) * k) };
		}
		pos = to;
		prev = s.at;
	}
	return pos;
}

function drawHover(set: SetCell, light: Light, h: number) {
	const looks = hoverLooks(h);
	drawSheet(set);
	if (h >= HOVER_TEAR) drawTear(set, h - HOVER_TEAR, looks, looksOf(P1));
	else for (let y = BY; y <= EDGE; y++) drawPageRow(set, y, looks);

	// The current's trail, then the spark on top.
	if (h < LAP_AT + LAP_MS)
		for (let y = BY; y < EDGE; y++)
			for (let i = 0; i < W; i++)
				for (let d = 0; d < 3; d++) {
					const p = { x: BX + 3 * i + d, y };
					if (!trailed(h, p)) continue;
					const look = looks[y - BY][i];
					const ch = GLYPH[look.shape][d];
					if (ch !== ' ' && look.shape !== '.') set(p.x, p.y, ch, look.tone, Math.max(look.level ?? 0, BRIGHT));
				}
	const spark = sparkAt(h);
	if (spark) {
		if (spark.behind) set(spark.behind.x, spark.behind.y, '+', 'warm');
		set(spark.at.x, spark.at.y, '*', spark.tone, spark.level);
	}

	const pencil = pencilAt(h);
	drawTicks(set, pencil.x, pencil.y);
	const shake = h >= SHUDDER && h < SWIRL && Math.floor((h - SHUDDER) / 100) % 2 === 0 ? 1 : 0;
	drawMachine(set, shake, machineTone(h));
	drawSmoke(set, h);
	const m = mood(h);
	drawElves(set, m.face, m.arms);
	drawCone(set, light, h);
}

// ---- Around the core ----

const hash = (x: number, y: number) => (((x + 101) * 73856093) ^ ((y + 37) * 19349663)) >>> 0;
const TUB = ' (_) ';
const SNOW = 9;

function scenery(canvas: Canvas, t: number, ox: number, oy: number) {
	const drift = scroll(t, SNOW, { period: PERIOD, ms: 340 });
	for (let y = 0; y < canvas.rows; y++)
		for (let x = 0; x < canvas.cols; x++) {
			const cx = x - ox;
			const cy = y - oy;
			if (cx >= 0 && cx < core.cols && cy >= 0 && cy < core.rows) continue;
			if (cy < 0) {
				// Shelves of tubs above the counter.
				const row = wrap(cy, 3);
				if (row === 2) canvas.set(x, y, '=', 'line');
				else if (row === 1) {
					const ch = TUB[wrap(cx + (cy % 2) * 2, TUB.length)];
					if (ch !== ' ') canvas.set(x, y, ch, 'dim');
				}
			} else if (cy === FRONT) canvas.set(x, y, '=', 'line');
			else if (cy > FRONT) {
				// A checkered floor.
				if (wrap(Math.floor(cx / 2) + cy, 2) === 0) canvas.set(x, y, ':', 'line');
			} else {
				// Windows beside the core, snow drifting down behind the panes; a blank column keeps the
				// frame off the core's edges.
				const out = cx < 0 ? -cx : cx - core.cols + 1;
				if (out === 1) continue;
				if (wrap(out - 2, 7) === 0) canvas.set(x, y, '|', 'line');
				else if (cy === 0 || cy === FRONT - 1) canvas.set(x, y, '_', 'line');
				else if (hash(x, 0) % 2 === 0 && wrap(cy - drift - (hash(x, 1) % SNOW), SNOW) === 0) canvas.set(x, y, hash(x, 2) % 3 ? '.' : '*', 'dim');
			}
		}
}

export function frame(t: number, grid: { cols: number; rows: number }, hoverAt: number | null) {
	const canvas = new Canvas(grid.cols, grid.rows);
	const { x: ox, y: oy } = place(grid, core);
	scenery(canvas, t, ox, oy);
	const set: SetCell = (x, y, ch, tone, level) => {
		if (level === undefined) canvas.set(ox + x, oy + y, ch, tone);
		else {
			const g = cellGlow(level, tone);
			canvas.set(ox + x, oy + y, ch, g.tone, g.step);
		}
	};
	const light: Light = (x, y, ch, level, tone) => canvas.light(ox + x, oy + y, ch, level, tone);
	if (hoverAt === null) drawIdle(set, t);
	else drawHover(set, light, hoverAt);
	return canvas.frame();
}

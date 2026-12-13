import { easeInOut, within } from '#lib/replay/index.js';
import type { StageStep } from '#lib/replay/stage/index.js';

/**
 * Day 12's run read back from its steps: the rooms the parse found, every room's card in the ledger
 * (the door table it holds, and the row the code is writing for the next level), and the floor plan as
 * it stands at each step (the flood or search on it, the spot the code holds, the walker). Every
 * renderer draws from `worldAt`, so seeking to any step shows the same picture.
 */

/** The four sides in the code's order (`Direction.entries`): ↑ → ↓ ←. */
export const SIDES = ['Up', 'Right', 'Down', 'Left'] as const;
export const ARROWS = ['↑', '→', '↓', '←'] as const;
/** A step one block over toward each side. */
export const DELTA: readonly [number, number][] = [
	[0, -1],
	[1, 0],
	[0, 1],
	[-1, 0]
];

/** A room of the schematic: its letter and its two squares (null on the developer's input, except `T`'s letter). */
export interface Room {
	name: string | null;
	recursive: string[] | null;
	mundane: string[] | null;
	size: number;
}

/** A door table value: steps on an example, digit count on the developer's input; null where no way joins the two doors. */
export type Cell = number | null;
/** A row of a card (`from` to each `to`), or `hidden` (`T`'s last row on the developer's input). */
export type Row = readonly Cell[] | 'hidden';

/** A room's card: the table of the level below (`cur`, by `from`), and the rows written for the level being worked out. */
export interface Card {
	cur: readonly (Row | undefined)[];
	/** The level `cur` holds, or -1 while it is empty. */
	level: number;
	pending: readonly (Row | undefined)[];
}

/** A door spot of the recursive board: a block and the side of it the door is on. */
export interface Spot {
	bx: number;
	by: number;
	side: number;
}

export interface World {
	index: number;
	line: number;
	rooms: Room[];
	/** Rooms whose header has been read (79), and whose card is made (84). */
	titled: number;
	carded: number;
	/** The parse has keyed the cards (85). */
	keyed: boolean;
	/** The level being worked out, -1 before `levelZero`. */
	level: number;
	/** The room whose table is being worked out, by index, or -1. */
	room: number;
	/** The side the current flood or search starts from, or -1. */
	from: number;
	cards: Card[];
	/** Level 0: every tile the flood reached with its distance (an example's whole flood at once, or `T`'s so far). */
	tiles: { x: number; y: number; d: number }[];
	/** The tile `T`'s flood reads now, and the floor tiles it reaches from it. */
	point: { x: number; y: number; d: number } | null;
	next: { x: number; y: number }[];
	/** `T`'s flood on the developer's input: how far out each door was reached, in tenths. */
	reach: (number | null)[] | null;
	/** Level 1 and up: the spots the search reached, each with its cost as a share of the farthest (0 to 1). */
	spots: (Spot & { p: number })[];
	/** The developer's input: each block's heat in tenths, or null where the search never came. */
	heat: (number | null)[] | null;
	/** The detailed search: the spots settled so far with their cost, the one held now, its arcs and its hop. */
	settled: (Spot & { cost: number })[];
	spot: (Spot & { cost: number; letter: string }) | null;
	inside: { side: number; cost: number }[];
	hop: { bx: number; by: number } | null | undefined;
	/** The row just written (96 or 121), landing in the card. */
	row: Row | null;
	/** The detailed flood or search runs now. */
	detail: boolean;
	/** The walker's route across `T` (door spots, with their costs on an example). */
	walk: (Spot & { cost: number | null })[];
	answer: number | null;
	done: boolean;
}

const num = (v: unknown): number | null => (typeof v === 'number' ? v : null);
const side = (v: unknown): number => SIDES.indexOf(v as (typeof SIDES)[number]);
const cells = (v: unknown): Cell[] => (Array.isArray(v) ? v.map(num) : []);
const rowOf = (v: unknown): Row => (v === null ? 'hidden' : cells(v));

/** A step that opens a level: 136 for every `nextLevel`, and `levelZero`'s body (127) for level 0. */
export const opensLevel = (s: StageStep): boolean => s.line === 136 || (s.line === 127 && typeof s.data.level === 'number');

const EMPTY_ROWS:readonly (Row | undefined)[] = [undefined, undefined, undefined, undefined];

function start(rooms: Room[]): World {
	return {
		index: -1,
		line: 0,
		rooms,
		titled: 0,
		carded: 0,
		keyed: false,
		level: -1,
		room: -1,
		from: -1,
		cards: rooms.map(() => ({ cur: EMPTY_ROWS, level: -1, pending: EMPTY_ROWS })),
		tiles: [],
		point: null,
		next: [],
		reach: null,
		spots: [],
		heat: null,
		settled: [],
		spot: null,
		inside: [],
		hop: undefined,
		row: null,
		detail: false,
		walk: [],
		answer: null,
		done: false
	};
}

/** Every room the parse reads, in order (the steps at 84). */
function readRooms(steps: readonly StageStep[]): Room[] {
	const out: Room[] = [];
	for (const s of steps) {
		if (s.line !== 84) continue;
		const strings = (v: unknown) => (Array.isArray(v) ? v.map(String) : null);
		out.push({ name: typeof s.data.name === 'string' ? s.data.name : null, recursive: strings(s.data.recursive), mundane: strings(s.data.mundane), size: num(s.data.size) ?? 5 });
	}
	return out;
}

/** Commits every card's written rows as its table: the level the code just returned becomes `below`. */
function commit(w: World, level: number) {
	w.cards = w.cards.map((c) => (c.pending.some((r) => r !== undefined) ? { cur: c.pending, level, pending: EMPTY_ROWS } : c));
}

function writeRow(w: World, room: number, from: number, row: Row) {
	const c = w.cards[room];
	if (!c) return;
	const pending = c.pending.slice();
	pending[from] = row;
	w.cards = w.cards.slice();
	w.cards[room] = { ...c, pending };
}

function fold(w0: World, s: StageStep, i: number): World {
	const w: World = { ...w0, index: i, line: s.line, row: null, point: null, next: [], inside: [], hop: undefined };
	const d = s.data;
	switch (opensLevel(s) ? 136 : s.line) {
		case 79:
			w.titled++;
			break;
		case 84:
			w.carded++;
			break;
		case 85:
			w.keyed = true;
			break;
		case 136:
			if (w.level >= 0) commit(w, w.level);
			w.level = num(d.level) ?? w.level + 1;
			w.room = -1;
			w.from = -1;
			w.tiles = [];
			w.spots = [];
			w.heat = null;
			w.reach = null;
			w.settled = [];
			w.spot = null;
			break;
		case 127:
		case 132: {
			w.room++;
			w.from = -1;
			w.tiles = [];
			w.spots = [];
			w.heat = null;
			w.reach = null;
			w.settled = [];
			w.spot = null;
			w.detail = false;
			// The developer's other rooms: their whole table lands in one step.
			if (Array.isArray(d.table)) {
				const c = w.cards[w.room];
				if (c) {
					w.cards = w.cards.slice();
					w.cards[w.room] = { ...c, pending: d.table.map(rowOf) };
				}
			}
			break;
		}
		case 92:
			w.from = side(d.from);
			w.detail = d.detail === true;
			w.tiles = Array.isArray(d.flood) ? (d.flood as number[][]).map(([x, y, dd]) => ({ x, y, d: dd })) : [];
			w.reach = Array.isArray(d.reach) ? cells(d.reach) : null;
			break;
		case 93: {
			const p = d.point as [number, number];
			const dist = num(d.d) ?? 0;
			w.point = { x: p[0], y: p[1], d: dist };
			w.next = ((d.next as [number, number][]) ?? []).map(([x, y]) => ({ x, y }));
			if (!w.tiles.some((t) => t.x === p[0] && t.y === p[1])) w.tiles = [...w.tiles, w.point];
			break;
		}
		case 96:
		case 121:
			w.row = rowOf(d.row);
			writeRow(w, w.room, side(d.from), w.row);
			break;
		case 119: {
			w.from = side(d.from);
			w.detail = d.detail === true;
			w.settled = [];
			w.spot = null;
			const flat = Array.isArray(d.spots) ? (d.spots as number[]) : [];
			const spots: (Spot & { p: number })[] = [];
			for (let k = 0; k + 3 < flat.length; k += 4) spots.push({ bx: flat[k], by: flat[k + 1], side: flat[k + 2], p: flat[k + 3] / 100 });
			w.spots = spots;
			w.heat = Array.isArray(d.heat) ? cells(d.heat) : null;
			break;
		}
		case 106: {
			const sp = d.spot as [number, number, number];
			const cost = num(d.cost) ?? 0;
			w.spot = { bx: sp[0], by: sp[1], side: sp[2], cost, letter: String(d['room.recursive[spot.block]'] ?? '') };
			w.settled = [...w.settled, { bx: sp[0], by: sp[1], side: sp[2], cost }];
			break;
		}
		case 110:
			w.inside = ((d.inside as [number, number][]) ?? []).map(([sd, cost]) => ({ side: sd, cost }));
			break;
		case 112:
			w.inside = w0.inside;
			w.hop = Array.isArray(d.next) ? { bx: Number(d.next[0]), by: Number(d.next[1]) } : null;
			break;
		case 137:
			commit(w, w.level);
			w.from = -1;
			w.spots = [];
			w.heat = null;
			w.settled = [];
			w.spot = null;
			w.detail = false;
			w.room = w.rooms.findIndex((r) => r.name === 'T');
			w.walk = ((d.walk as number[][]) ?? []).map((a) => ({ bx: a[0], by: a[1], side: a[2], cost: a.length > 3 ? a[3] : null }));
			w.answer = num(d["level['T']!![Direction.Left, Direction.Right]"]);
			w.done = true;
			break;
	}
	// A step inside the detailed search keeps the spot it holds.
	if (s.line === 110 || s.line === 112) w.spot = w0.spot;
	return w;
}

/** Every step's world, folded once per run. */
const kept = new WeakMap<readonly StageStep[], World[]>();

export function worldsOf(steps: readonly StageStep[]): World[] {
	let out = kept.get(steps);
	if (!out) {
		out = [];
		let w = start(readRooms(steps));
		steps.forEach((s, i) => {
			w = fold(w, s, i);
			out!.push(w);
		});
		kept.set(steps, out);
	}
	return out;
}

/** The world as it stands after step `index` (before the first step, the empty schematic). */
export function worldAt(steps: readonly StageStep[], index: number): World {
	const all = worldsOf(steps);
	if (index < 0 || all.length === 0) return all[0] ? { ...start(all[0].rooms) } : start([]);
	return all[Math.min(index, all.length - 1)];
}

/**
 * The return step, as shares of its move: the stage makes room for the result until `WALK_FROM` (the
 * kit's glide), the walker crosses `T` until `WALK`, then `T`'s ← → cell lifts out of the ledger and
 * lands in the result at `LAND`, which flares and holds.
 */
export const WALK_FROM = 0.32;
export const WALK = 0.72;
export const LAND = 0.88;
/**
 * On a phone the result is a column beside the plan, and a column open while the walker crosses left
 * the board small beside an empty box. There the plan and the ledger hold their places and sizes while
 * the walker crosses (from `WALK_FROM_NARROW` to `OPEN`), and the column opens as it arrives, from
 * `OPEN` to `WALK`, when the result's frame starts to draw.
 */
export const WALK_FROM_NARROW = 0.04;
export const OPEN = 0.62;
/** How far a phone's result column has opened, `t` through the return step. */
export const opened = (t: number) => easeInOut(within(t, OPEN, WALK - OPEN));
/** The answer's type in the result's narrow column on a phone, where it stands without `part 1 =`. */
export const RESULT_NARROW = 18;

/** The index of room `T`, the root room the answer is asked of. */
export const rootOf = (w: World) => w.rooms.findIndex((r) => r.name === 'T');

/**
 * Each room's tone on an example, one per letter so a block reads as its room at a glance: `T` ice,
 * then violet, deep and rose (`T` and `t` differ only by case, so they get clearly different tones).
 */
const TONES = ['--cool-b', '--violet-a', '--cool-c', '--red-b', '--cool-mid', '--violet-b', '--cool-a', '--red-a'];
export function toneOf(rooms: readonly Room[], letter: string | null): string {
	const order = [...rooms.filter((r) => r.name === 'T'), ...rooms.filter((r) => r.name !== 'T')];
	const i = order.findIndex((r) => r.name === letter);
	return TONES[(i < 0 ? 0 : i) % TONES.length];
}

/**
 * How the schematic text lays out in the input's body (`titled(size).body`): per room a column with
 * its header, its letters and its walls, `ROWS` lines with a gap between blocks, centred. Each char is
 * centred on its point. The ledger reads it too, to drop each room's squares from where they print.
 */
const INPUT_ROWS = 13;
const INPUT_WIDE = 10;
/**
 * On a phone (`beside`) a room's two squares stand side by side under its header: half the lines, so
 * the band's short height no longer squeezes the type to 9 px; the width sets it there.
 */
const BESIDE_ROWS = 7.4;
const BESIDE_WIDE = 11;
export function inputLayout(body: { y: number; w: number; h: number }, rooms: number, beside = false) {
	const n = Math.max(1, rooms);
	const rows = beside ? BESIDE_ROWS : INPUT_ROWS;
	// Columns stand a char and a half apart on a phone, two on a wide stage.
	const wide = beside ? BESIDE_WIDE + 1.5 : INPUT_WIDE + 2;
	const tall = Math.min(20, (body.h - 8) / (rows + 0.6));
	/**
	 * On a phone the band is too narrow for every room at a readable size (four rooms came out at 10 px),
	 * so the rooms stand in pages, as many whole rooms a page as the band's height lets the type be, and
	 * the sheet slides a page across as the code reads on (`inputScroll`). A wide stage shows them all.
	 */
	const perPage = beside ? Math.max(1, Math.min(n, Math.floor((body.w - 12) / (wide * 0.5 * tall)))) : n;
	const size = Math.max(9, Math.min(tall, (body.w - 12) / (perPage * wide * 0.5)));
	const ch = size * 0.5;
	const colW = wide * ch;
	const left = (body.w - perPage * colW) / 2 + ch;
	const top = body.y + (body.h - (rows + 0.6) * size) / 2 + size * 0.55;
	return { size, ch, colW, left, top, beside, perPage, pages: Math.ceil(n / perPage), pageW: body.w };
}
/** Where room `room`'s column starts, the sheet scrolled `scroll` pages across. */
export function roomX(lay: ReturnType<typeof inputLayout>, room: number, scroll = 0): number {
	const page = Math.floor(room / lay.perPage);
	return lay.left + (room - page * lay.perPage) * lay.colW + (page - scroll) * lay.pageW;
}
/** The page the room `room` stands on. */
export const pageOf = (lay: ReturnType<typeof inputLayout>, room: number) => Math.min(lay.pages - 1, Math.floor(Math.max(0, room) / lay.perPage));
/**
 * Where a block (0 header, 1 letters, 2 walls) starts in its room's column, in lines and chars,
 * `apart` of the way through `.blocks()`: the gaps at its blank lines widen as the blocks come apart.
 */
export function inputBlockAt(beside: boolean, block: number, apart: number): { row: number; col: number } {
	if (block === 0) return { row: 0, col: 0 };
	if (!beside) return { row: block === 1 ? 1.2 + 0.4 * apart : 6.4 + 0.8 * apart, col: 1.5 };
	return { row: 1.2 + 0.4 * apart, col: block === 1 ? 0 : 5.6 + 0.4 * apart };
}
/**
 * The box one room's square (block 1 or 2) prints in, once the blocks stand apart: `n` chars square.
 * The sheet stands at the room's own page then (the code is reading that room).
 */
export function inputSquare(lay: ReturnType<typeof inputLayout>, room: number, block: number, n: number) {
	const at = inputBlockAt(lay.beside, block, 1);
	return { x: roomX(lay, room, pageOf(lay, room)) + (at.col - 0.5) * lay.ch, y: lay.top + (at.row - 0.5) * lay.size, w: n * lay.ch, h: n * lay.size };
}

/** The ruler under the board: its height in px. */
export const RULER = 22;

/**
 * Where the plan draws its square board in a box of `w` by `h` (under the title band): as large as fits
 * above the ruler, centred. On a phone (`narrow`) the ruler stands in the title band instead, so the
 * board takes the whole body. The ledger reads it too, to fly each door's number from the right spot.
 */
export function boardBox(w: number, h: number, narrow = false, band = 24): { x: number; y: number; s: number; rulerTop: boolean } {
	// A phone's box that is narrower than it is tall (the result's column beside it) has room under
	// the board, and its title band none to spare: the ruler goes back under the board there.
	const rulerTop = narrow && h - band - RULER - 10 < w - 12;
	const ruler = rulerTop ? 0 : RULER;
	const s = Math.max(40, Math.min(w - 12, h - band - ruler - (rulerTop ? 6 : 10)));
	return { x: (w - s) / 2, y: band + (h - band - ruler - s) / 2, s, rulerTop };
}

/** Where the door on `side` of an `n` wide square sits (`middleOfSide`). */
export function doorAt(n: number, sideIx: number): { x: number; y: number } {
	const last = n - 1;
	const mid = Math.floor(n / 2);
	return [
		{ x: mid, y: 0 },
		{ x: last, y: mid },
		{ x: mid, y: last },
		{ x: 0, y: mid }
	][sideIx];
}

/** A value written short for a narrow cell: 19472200 as 19.5M. */
export function short(v: number): string {
	if (v < 10_000) return String(v);
	const units = ['K', 'M', 'G', 'T', 'P'];
	let x = v;
	let u = -1;
	while (x >= 1000 && u < units.length - 1) {
		x /= 1000;
		u++;
	}
	return `${x >= 100 ? Math.round(x) : Math.round(x * 10) / 10}${units[u]}`;
}

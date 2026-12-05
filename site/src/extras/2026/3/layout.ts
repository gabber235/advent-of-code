/**
 * Where things stand inside the day's actors, shared so one actor can find another's parts: a letter
 * of the input, a cell of the map, a chip of the tree list. Every function is pure and in actor px.
 */
import { fitCells } from '#lib/replay/index.js';
import type { Pos } from './survey';

/** Height of an actor's title row. */
export const LABEL = 24;
/**
 * The void around the map, in cells: left, right and below (the code never looks above row 0). One
 * cell holds every peg v2 drives off the map; v1's pegs further out stand at its edge with an arrow.
 */
export const BAND = 1;
/** The share of a move a quick step (a letter read, a chip lifted) plays in, so it ends before a step as short as the pace floor does. */
export const QUICK = 0.6;
/** A flight (a letter into its cell, a chip into the list) takes this share of the move. */
export const FLIGHT = 0.85;
/**
 * The slowest pace of a flight a viewer can follow, in ms per px of its way (a thrown thing peaks near
 * three times its average speed on its eased arc). A letter or chip whose move is too short for its
 * way (a fast stretch of a ramp) does not fly; it lands in place, so nothing crosses the stage in a
 * frame or two.
 */
export const FLIGHT_MS_PER_PX = 1;
/** Whether a flight of `px` fits in `share` of a move of `ms`. */
export const canFly = (ms: number, share: number, px: number) => ms * share >= px * FLIGHT_MS_PER_PX;

export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
/** The local time of a part of a move that runs from `start` to `start + span` of the whole. */
export const within = (t: number, start: number, span: number) => clamp01((t - start) / span);
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

export interface Box {
	w: number;
	h: number;
}

export interface MapBox {
	/** Cells across and down, the void band included. */
	cols: number;
	rows: number;
	/** One cell in px, a whole number so the pixels stay crisp. */
	cell: number;
	/** The top left of the drawn board (void band included) in the actor's box. */
	x0: number;
	y0: number;
	width: number;
	height: number;
	/** The centre of map cell `p` in the actor's box. */
	at(p: Pos): { x: number; y: number };
}

/** The board for a `w` by `h` map (cells or blocks) in an actor box, under its title row. */
export function mapBox(w: number, h: number, box: Box): MapBox {
	const cols = w + 2 * BAND;
	const rows = h + BAND;
	const fit = fitCells(Math.max(1, box.w - 8), Math.max(1, box.h - LABEL - 6), cols, rows, { max: 64 });
	const x0 = Math.round((box.w - fit.width) / 2);
	const y0 = Math.round(LABEL + (box.h - LABEL - fit.height) / 2);
	return {
		cols,
		rows,
		cell: fit.cell,
		x0,
		y0,
		width: fit.width,
		height: fit.height,
		at: (p) => ({ x: x0 + (p.x + BAND + 0.5) * fit.cell, y: y0 + (p.y + 0.5) * fit.cell })
	};
}

export interface TextBox {
	size: number;
	at(x: number, y: number): { x: number; y: number };
}

/** The input text: `cols` by `rows` letters, as large as fits under the title (at most `max` px). */
export function textBox(cols: number, rows: number, box: Box, max = 30): TextBox {
	const size = Math.max(6, Math.min(max, (box.w - 12) / Math.max(1, cols), (box.h - LABEL - 8) / Math.max(1, rows)));
	const x0 = (box.w - cols * size) / 2;
	const y0 = LABEL + (box.h - LABEL - rows * size) / 2;
	return { size, at: (x, y) => ({ x: x0 + (x + 0.5) * size, y: y0 + (y + 0.5) * size }) };
}

export interface ChipBox {
	cols: number;
	/** A chip's size: twice as wide as tall, so `x,y` and its count fit. */
	w: number;
	h: number;
	at(i: number): { x: number; y: number };
}

/**
 * `n` chips in a column box under its title: the layout with the largest chips, filled in reading
 * order. The shape comes from the whole list (`total`), so the block keeps its shape while it grows.
 */
export function chipBox(total: number, box: Box, maxH = 30): ChipBox {
	const n = Math.max(1, total);
	const bodyW = Math.max(1, box.w - 12);
	const bodyH = Math.max(1, box.h - LABEL - 8);
	let best = { cols: 1, h: 0 };
	for (let cols = 1; cols <= n; cols++) {
		const rows = Math.ceil(n / cols);
		const h = Math.min(maxH, bodyW / cols / 2.1, bodyH / rows / 1.15);
		if (h > best.h + 0.01) best = { cols, h };
	}
	const h = Math.max(6, best.h);
	const w = h * 2.1;
	const rows = Math.ceil(n / best.cols);
	const gapY = h * 0.15;
	const x0 = (box.w - best.cols * w) / 2;
	const y0 = LABEL + 4 + (bodyH - rows * h * 1.15) / 2;
	return { cols: best.cols, w: w * 0.9, h, at: (i) => ({ x: x0 + ((i % best.cols) + 0.5) * w, y: y0 + Math.floor(i / best.cols) * (h + gapY) + h / 2 }) };
}

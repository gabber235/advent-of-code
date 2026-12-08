import { ADVANCE, TITLE, titled } from '#lib/replay/stage/index.js';

/** The names the parse gives the input's three values, in line order. */
export const NAMES = ['seed', 'start', 'length'] as const;

/**
 * Where the input's lines stand, in the input actor's px: the largest type the three lines fit at, the
 * first character's centre (`left`, `top`) and the step between characters and lines. Shared by the
 * input and the card, whose values fly out of the input's lines.
 */
export function inputLayout(box: { w: number; h: number }, lines: readonly string[]) {
	const body = titled(box, TITLE).body;
	const widest = Math.max(1, ...lines.map((l) => l.length + NAMES[0].length));
	const size = Math.max(11, Math.min(26, (body.h - 4) / Math.max(1, lines.length) / 1.05, (body.w - 16) / (widest * ADVANCE.pixel)));
	const ch = size * ADVANCE.pixel;
	return { size, ch, line: size * 1.05, left: body.x + 10 + ch / 2, top: body.y + (body.h - lines.length * size * 1.05) / 2 + size * 0.55 };
}

/**
 * Where the `Pass` card puts its fields, in the card's px: written like the constructor call,
 * `Pass(seed, start, length)`, the seed as a row of cells. Shared by the card, the ribbon (whose seed
 * cells slide down out of the card's) and the tray (whose slots start as the card's `length`).
 */
export interface CardLayout {
	font: number;
	ch: number;
	y: number;
	/** The left edge of `Pass(`, of the seed's first cell, a seed cell's size. */
	x: number;
	seedX: number;
	cell: number;
	/** Where the `start` and `length` values start, and each name before them. */
	startName: number;
	startX: number;
	lengthName: number;
	lengthX: number;
	close: number;
}

export function cardLayout(size: { w: number; h: number }, seed: number, start: string, length: string): CardLayout {
	const y = size.h / 2;
	// Characters the line needs besides the cells: `Pass(` `seed ` `, start ` value `, length ` value `)`.
	const chars = 5 + 5 + 8 + Math.max(2, start.length) + 9 + Math.max(1, length.length) + 1;
	let font = Math.max(12, Math.min(22, size.h * 0.55));
	let cell = Math.max(12, Math.min(26, size.h * 0.62));
	const need = () => chars * font * ADVANCE.pixel + seed * cell + 16;
	while (need() > size.w && (font > 12 || cell > 12)) {
		font = Math.max(12, font - 1);
		cell = Math.max(12, cell - 1);
	}
	const ch = font * ADVANCE.pixel;
	const x = Math.max(6, (size.w - need()) / 2 + 8);
	const seedX = x + 10 * ch;
	const startName = seedX + seed * cell + 2;
	const startX = startName + 8 * ch;
	const lengthName = startX + Math.max(2, start.length) * ch;
	const lengthX = lengthName + 9 * ch;
	const close = lengthX + Math.max(1, length.length) * ch;
	return { font, ch, y, x, seedX, cell, startName, startX, lengthName, lengthX, close };
}

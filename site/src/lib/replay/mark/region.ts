/**
 * Region's pure part: the outline of a set of cells, as closed loops of cell corners (the outer edge and
 * any holes), and its perimeter in cell edges.
 */
import type { Point } from '../motion/motion';

const k = (x: number, y: number) => `${x},${y}`;
const SIDES = [
	[1, 0],
	[-1, 0],
	[0, 1],
	[0, -1]
] as const;

/** How many cell edges border a cell outside the region. */
export function perimeter(cells: readonly Point[]): number {
	const set = new Set(cells.map((c) => k(c.x, c.y)));
	let n = 0;
	for (const { x, y } of cells) for (const [dx, dy] of SIDES) if (!set.has(k(x + dx, y + dy))) n++;
	return n;
}

/**
 * The region's boundary as loops of corner points (cell (x, y) spans corners x to x + 1, y to y + 1),
 * each loop listing only its turning corners, clockwise on screen around the filled cells.
 */
export function outline(cells: readonly Point[]): Point[][] {
	const set = new Set(cells.map((c) => k(c.x, c.y)));
	// Directed edges with the region on their right (screen y down), by start corner.
	const edges = new Map<string, Point[]>();
	const add = (ax: number, ay: number, bx: number, by: number) => {
		const list = edges.get(k(ax, ay));
		if (list) list.push({ x: bx, y: by });
		else edges.set(k(ax, ay), [{ x: bx, y: by }]);
	};
	for (const { x, y } of cells) {
		if (!set.has(k(x, y - 1))) add(x, y, x + 1, y);
		if (!set.has(k(x + 1, y))) add(x + 1, y, x + 1, y + 1);
		if (!set.has(k(x, y + 1))) add(x + 1, y + 1, x, y + 1);
		if (!set.has(k(x - 1, y))) add(x, y + 1, x, y);
	}
	const loops: Point[][] = [];
	for (const [startKey, ends] of edges) {
		const [sx, sy] = startKey.split(',').map(Number);
		while (ends.length) {
			const corners: Point[] = [];
			let cur = ends.pop()!;
			let dir = { x: cur.x - sx, y: cur.y - sy };
			const out = dir;
			while (!(cur.x === sx && cur.y === sy)) {
				const options = edges.get(k(cur.x, cur.y))!;
				// Where two cells touch only at a corner, turn right, so each loop stays on its own cells.
				const right = options.findIndex((o) => o.x - cur.x === -dir.y && o.y - cur.y === dir.x);
				const next = options.splice(Math.max(0, right), 1)[0];
				const turn = { x: next.x - cur.x, y: next.y - cur.y };
				if (turn.x !== dir.x || turn.y !== dir.y) corners.push(cur);
				cur = next;
				dir = turn;
			}
			// The start is a corner unless the loop runs straight through it.
			if (out.x !== dir.x || out.y !== dir.y) corners.unshift({ x: sx, y: sy });
			loops.push(corners);
		}
	}
	return loops;
}

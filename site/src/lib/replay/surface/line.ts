/**
 * A straight line between two cells on a character grid, the part 2026 days 1 and 3 each rasterized by
 * hand (docs/extras/postmortems/2026-03-story.md: a rope, a beam, a frame's side). Every cell on the
 * way gets one glyph for the step that reaches it: `-` along a row, `|` down a column, `\` and `/` on a
 * diagonal step, so a shallow line reads `--\---\--` and keeps one cell per column. The line is the
 * same whichever end it is drawn from, so a line that grows from one end never reflows the cells it has.
 */
import type { Point } from '../motion/motion';

export interface LineCell {
	x: number;
	y: number;
	ch: string;
}

/** The glyph for a step of (`dx`, `dy`) cells, y growing downward. */
export function stepGlyph(dx: number, dy: number): string {
	if (dy === 0) return '-';
	if (dx === 0) return '|';
	return Math.sign(dx) === Math.sign(dy) ? '\\' : '/';
}

/**
 * The cells from `from` to `to`, both included, in order from `from`: one per column on a line wider
 * than tall, one per row on a taller one. A single cell takes `-`.
 */
export function asciiLine(from: Point, to: Point): LineCell[] {
	const a = { x: Math.round(from.x), y: Math.round(from.y) };
	const b = { x: Math.round(to.x), y: Math.round(to.y) };
	// Walk from the left end (the upper end when vertical), so both directions give the same cells.
	const flip = b.x < a.x || (b.x === a.x && b.y < a.y);
	const [p, q] = flip ? [b, a] : [a, b];
	const dx = q.x - p.x;
	const dy = q.y - p.y;
	const n = Math.max(Math.abs(dx), Math.abs(dy));
	const points = Array.from({ length: n + 1 }, (_, i) => ({ x: p.x + Math.round((dx * i) / (n || 1)), y: p.y + Math.round((dy * i) / (n || 1)) }));
	const cells = points.map((pt, i) => {
		const prev = points[i - 1];
		const next = points[i + 1];
		const [sx, sy] = prev ? [pt.x - prev.x, pt.y - prev.y] : next ? [next.x - pt.x, next.y - pt.y] : [1, 0];
		return { x: pt.x, y: pt.y, ch: stepGlyph(sx, sy) };
	});
	return flip ? cells.reverse() : cells;
}

/** The first `share` (0 to 1) of a line from `from`, for a line drawn in like a beam: whole cells only. */
export function lineShare(cells: readonly LineCell[], share: number): LineCell[] {
	return cells.slice(0, Math.round(Math.max(0, Math.min(1, share)) * cells.length));
}

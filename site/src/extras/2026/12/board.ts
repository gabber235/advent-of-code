import { easeInOut, pixelLine, within, type Painter } from '#lib/replay/index.js';
import type { ActorView } from '#lib/replay/stage/index.js';
import { slotRects } from '#lib/replay/stage/layout.js';
import { DELTA, OPEN, WALK, WALK_FROM, WALK_FROM_NARROW, doorAt, rootOf, toneOf, type Spot, type World } from './model';
import script from './staging';

/**
 * The floor plan as cells, for `Plan.svelte`'s canvases. Level 0 is one room's tiles, `n` by `n`.
 * From level 1 on, the board is the room's recursive square of `n` by `n` blocks, each `m` cells wide:
 * on an example a block is a whole room drawn small (level 1: its letter's walls and floor, so the
 * board is the real floor plan; level 2 and up: its letter's own square of letters, one tone each, the
 * nesting dolls); on the developer's input a block is a plain stone square of 3 by 3 cells, a centre
 * and four doors. A door spot of the search is the door cell on that side of its block.
 */
export interface Board {
	/** The room whose plan shows, by index. */
	room: number;
	level: number;
	n: number;
	m: number;
	cols: number;
	example: boolean;
	/** Level 0 before its first room: an empty sheet. */
	blank: boolean;
}

export function boardOf(w: World): Board {
	const example = w.rooms.every((r) => !!r.recursive && !!r.mundane);
	const n = w.rooms[0]?.size ?? 5;
	const m = example ? n : 3;
	const level = Math.max(0, w.level);
	const room = w.done ? Math.max(0, rootOf(w)) : Math.max(0, w.room);
	return { room, level, n, m, cols: level === 0 ? n : n * m, example, blank: level === 0 && w.room < 0 && !w.done };
}

/** Two boards draw the same picture. */
export const sameBoard = (a: Board, b: Board) => a.room === b.room && a.level === b.level && (a.level > 0) === (b.level > 0) && a.blank === b.blank;

/** The cell of a door spot on a recursive board. */
export function spotCell(b: Board, s: Spot): { x: number; y: number } {
	const d = doorAt(b.m, s.side);
	return { x: s.bx * b.m + d.x, y: s.by * b.m + d.y };
}

/** The cell of a room's outer door on `side`: a tile at level 0, a door spot from level 1 on. */
export function outerCell(b: Board, side: number): { x: number; y: number } {
	if (b.level === 0) return doorAt(b.n, side);
	const blk = doorAt(b.n, side);
	return spotCell(b, { bx: blk.x, by: blk.y, side });
}

/**
 * How far along its route the walker is, `t` through the return step. It waits at the left door while
 * the stage makes room for the result (the kit's glide, the first `WALK_FROM` of the step), then
 * crosses and stops by `WALK`, before the result arrives.
 */
export const walkShare = (t: number, narrow = false) => (narrow ? easeInOut(within(t, WALK_FROM_NARROW, OPEN - WALK_FROM_NARROW)) : easeInOut(within(t, WALK_FROM, WALK - WALK_FROM)));

/**
 * A phone's return (`opened` in `model.ts`): where an actor stands while the result's column is still
 * shut, relative to the box the stage glides it through (its `x`, `y`), and at what size. It starts in
 * the box it had before the step (its `slot` among the slots the levels use) and moves to its new box
 * as the column opens (`k`); the stage's own glide, early in the step, is undone until then.
 */
export function heldFrame(view: ActorView, slot: string, k: number): { x: number; y: number; w: number; h: number } | null {
	const shown = view.place(view.actor.id);
	const was = slotRects(script.slots, ['side', 'main'], view.stage.w, view.stage.h)[slot];
	if (!shown || !was) return null;
	const to = view.rect;
	const mix = (a: number, b: number) => a + (b - a) * k;
	return { x: mix(was.x, to.x) - shown.x, y: mix(was.y, to.y) - shown.y, w: mix(was.w, to.w), h: mix(was.h, to.h) };
}

/**
 * The cells of an arc across one block from door cell `a` to door cell `b`: a curve bowed in toward
 * the block's centre `c` (for doors on facing sides, bowed toward `bow`), whole cells, `a` first.
 */
export function arcCells(a: { x: number; y: number }, b: { x: number; y: number }, c: { x: number; y: number }, bow: { x: number; y: number }): { x: number; y: number }[] {
	const facing = a.x === b.x || a.y === b.y;
	const ctrl = facing ? { x: c.x + bow.x, y: c.y + bow.y } : c;
	const n = Math.max(4, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 2));
	const out: { x: number; y: number }[] = [];
	let last = { x: a.x, y: a.y };
	for (let i = 1; i <= n; i++) {
		const u = i / n;
		const p = {
			x: Math.round((1 - u) * (1 - u) * a.x + 2 * u * (1 - u) * ctrl.x + u * u * b.x),
			y: Math.round((1 - u) * (1 - u) * a.y + 2 * u * (1 - u) * ctrl.y + u * u * b.y)
		};
		for (const q of pixelLine(last.x, last.y, p.x, p.y)) if (!out.some((o) => o.x === q.x && o.y === q.y)) out.push(q);
		last = p;
	}
	// `pixelLine` walks from either end; keep the order from `a`.
	return out.sort((p, q) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y));
}

/** A path with its corners cut twice (Chaikin), ends kept. */
export function rounded(pts: { x: number; y: number }[]): { x: number; y: number }[] {
	let out = pts;
	for (let pass = 0; pass < 2; pass++) {
		const next = [out[0]];
		for (let i = 0; i + 1 < out.length; i++) {
			const a = out[i];
			const b = out[i + 1];
			next.push({ x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25 }, { x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75 });
		}
		next.push(out[out.length - 1]);
		out = next;
	}
	return out;
}

/** A point `k` of the way along a path of straight legs, by length. */
export function along(points: readonly { x: number; y: number }[], k: number): { x: number; y: number; leg: number; f: number } {
	if (points.length < 2) return { ...(points[0] ?? { x: 0, y: 0 }), leg: 0, f: 0 };
	const legs = points.slice(1).map((q, i) => Math.hypot(q.x - points[i].x, q.y - points[i].y));
	const total = legs.reduce((a, b) => a + b, 0) || 1;
	let rest = Math.max(0, Math.min(1, k)) * total;
	for (let i = 0; i < legs.length; i++) {
		if (rest <= legs[i] || i === legs.length - 1) {
			const f = legs[i] > 0 ? Math.min(1, rest / legs[i]) : 1;
			return { x: points[i].x + (points[i + 1].x - points[i].x) * f, y: points[i].y + (points[i + 1].y - points[i].y) * f, leg: i, f };
		}
		rest -= legs[i];
	}
	return { ...points[points.length - 1], leg: legs.length - 1, f: 1 };
}

/**
 * A painter that keeps only the rows above `limit` (`above`) or from it down (`!above`), and leaves the
 * clearing to its owner: two plans share one canvas while a new one draws in row by row over the old,
 * so the glow runs across the seam instead of stopping at a cut.
 */
function rows(p: Painter, limit: number, above: boolean): Painter {
	const keep = (y: number) => (above ? y < limit : y >= limit);
	return {
		...p,
		clear: () => {},
		cell: (x, y, c) => {
			if (keep(y)) p.cell(x, y, c);
		},
		rect: (x, y, w, h, c) => {
			const y0 = above ? y : Math.max(y, limit);
			const y1 = above ? Math.min(y + h, limit) : y + h;
			if (y1 > y0) p.rect(x, y0, w, y1 - y0, c);
		},
		line: (x0, y0, x1, y1, c) => {
			for (const q of pixelLine(x0, y0, x1, y1)) if (keep(q.y)) p.cell(q.x, q.y, c);
		}
	};
}

/**
 * A board painter on a canvas of single px: each board cell is `q` px square, and the board stands
 * `pad` px in from every side, so the phosphor bloom around its edge cells fades out inside the canvas
 * instead of stopping at its edge.
 */
export function inset(p: Painter, q: number, pad: number): Painter {
	const cols = (p.cols - 2 * pad) / q;
	const rect = (x: number, y: number, w: number, h: number, c: string) => p.rect(x * q + pad, y * q + pad, w * q, h * q, c);
	return {
		cols,
		rows: (p.rows - 2 * pad) / q,
		clear: () => p.clear(),
		cell: (x, y, c) => rect(x, y, 1, 1, c),
		rect,
		line: (x0, y0, x1, y1, c) => {
			for (const k of pixelLine(x0, y0, x1, y1)) rect(k.x, k.y, 1, 1, c);
		},
		grid: () => {
			throw new Error('the board painter draws cells, not grids');
		},
		alpha: (v) => p.alpha(v)
	};
}

/**
 * A new plan drawing in over the old one like a beam writing rows: the share `k` of its rows (whole
 * rows) is the new plan, the rest still the old. `old` null draws
 * the new plan in over a dark screen (the plan's entrance).
 */
export function paintBeam(p: Painter, w: World, t: number, old: World | null, k: number, narrow = false, oldMarks = 1) {
	const cols = boardOf(w).cols;
	const limit = Math.round(cols * Math.max(0, Math.min(1, k)));
	p.clear();
	if (old) paintWorld(rows(p, limit, false), old, 1, narrow, oldMarks);
	paintWorld(rows(p, limit, true), w, t, narrow);
}

/** A cool tone for how far out a flood or search came: near in `--cool-a`, far in `--cool-mid`. */
const far = (p: number) => (p < 0.5 ? '--cool-a' : '--cool-mid');

/** Draws the share `k` of a straight line of cells. */
function lineShare(p: Painter, a: { x: number; y: number }, b: { x: number; y: number }, k: number, color: string) {
	const cells = pixelLine(a.x, a.y, b.x, b.y);
	const n = Math.round(cells.length * Math.max(0, Math.min(1, k)));
	for (let i = 0; i < n; i++) p.cell(cells[i].x, cells[i].y, color);
}

/**
 * The developer's plan has no letters or walls to show, so each level's blocks take a tone of their
 * own (level 0's room is stone), stepping round three: the plan the camera pulls back from reads apart
 * from the one it lands in, and the middle block keeps the tones of the plans nested inside it.
 */
const LEVEL_TONES = ['--cool-c', '--violet-a', '--red-b'];
export const levelTone = (level: number) => (level <= 0 ? '--line' : LEVEL_TONES[(level - 1) % LEVEL_TONES.length]);

/** The ground: walls and floor at level 0, the blocks from level 1 on. */
function ground(p: Painter, w: World, b: Board) {
	const room = w.rooms[b.room];
	if (b.level === 0) {
		if (b.example && room?.mundane) {
			room.mundane.forEach((line, y) => [...line].forEach((ch, x) => p.cell(x, y, ch === '#' ? '--line' : '--dim')));
			return;
		}
		// The developer's room: a bare square, its edge stone and its four doorways open.
		p.rect(0, 0, b.n, b.n, '--dim');
		p.rect(0, 0, b.n, 1, '--line');
		p.rect(0, b.n - 1, b.n, 1, '--line');
		p.rect(0, 0, 1, b.n, '--line');
		p.rect(b.n - 1, 0, 1, b.n, '--line');
		for (let s = 0; s < 4; s++) {
			const d = doorAt(b.n, s);
			p.cell(d.x, d.y, '--dim');
		}
		return;
	}
	const mid = Math.floor(b.n / 2);
	for (let by = 0; by < b.n; by++) {
		for (let bx = 0; bx < b.n; bx++) {
			const x0 = bx * b.m;
			const y0 = by * b.m;
			if (!b.example || !room?.recursive) {
				if (bx === mid && by === mid) {
					// The block the last level's whole plan shrank into: a ring in that level's tone around a
					// cell in the tone of the level before it, the plans nested one inside the other.
					for (let y = 0; y < b.m; y++) for (let x = 0; x < b.m; x++) p.cell(x0 + x, y0 + y, levelTone(b.level - 1));
					p.cell(x0 + 1, y0 + 1, b.level >= 2 ? levelTone(b.level - 2) : '--dim');
					continue;
				}
				// A plain room of stone in this level's tone: its middle and its four doorways, which line up
				// with the neighbours'.
				p.alpha(0.6);
				p.cell(x0 + 1, y0 + 1, levelTone(b.level));
				for (let s = 0; s < 4; s++) {
					const d = doorAt(b.m, s);
					p.cell(x0 + d.x, y0 + d.y, levelTone(b.level));
				}
				p.alpha(1);
				continue;
			}
			const letter = room.recursive[by]?.[bx] ?? '';
			const inner = w.rooms.find((r) => r.name === letter);
			if (b.level === 1 && inner?.mundane) {
				const tone = toneOf(w.rooms, letter);
				inner.mundane.forEach((line, y) =>
					[...line].forEach((ch, x) => {
						if (ch === '#') p.cell(x0 + x, y0 + y, '--line');
						else {
							p.alpha(0.3);
							p.cell(x0 + x, y0 + y, tone);
							p.alpha(1);
						}
					})
				);
			} else if (inner?.recursive) {
				p.alpha(0.4);
				inner.recursive.forEach((line, y) => [...line].forEach((ch, x) => p.cell(x0 + x, y0 + y, toneOf(w.rooms, ch))));
				p.alpha(1);
			}
		}
	}
}

/**
 * The whole plan at world `w`, `t` of the way through the move into its step (1 at rest): the ground,
 * then what the code has done on it so far.
 */
export function paintWorld(canvas: Painter, w: World, t: number, narrow = false, marks = 1) {
	let p = canvas;
	const b = boardOf(w);
	p.clear();
	// `levelZero` opens before it reads a room: the plan is an empty sheet, its edge ruled, until the
	// first room's walls draw in on its own step.
	if (b.blank) {
		p.alpha(0.25);
		p.rect(0, 0, b.n, b.n, '--dim');
		p.alpha(0.9);
		p.rect(0, 0, b.n, 1, '--line');
		p.rect(0, b.n - 1, b.n, 1, '--line');
		p.rect(0, 0, 1, b.n, '--line');
		p.rect(b.n - 1, 0, 1, b.n, '--line');
		p.alpha(1);
		return;
	}
	ground(p, w, b);
	// What the code did on the ground, at `marks` of its light (a search's marks dying away).
	if (marks <= 0) return;
	if (marks < 1) p = { ...canvas, alpha: (v) => canvas.alpha(v * marks) };
	p.alpha(1);
	const step = w.line;
	const room = w.rooms[b.room];
	if (b.level === 0) {
		// The flood: every tile reached, tinted by its distance; on the 92 of a whole flood they spread ring by ring.
		const most = Math.max(1, ...w.tiles.map((x) => x.d));
		for (const tile of w.tiles) {
			const k = step === 92 ? Math.max(0, Math.min(1, (t * (most + 1.6) - tile.d) / 1.6)) : w.point && tile === w.point ? Math.min(1, t * 2) : 1;
			if (k <= 0) continue;
			p.alpha(0.5 + 0.4 * k);
			p.cell(tile.x, tile.y, far(tile.d / most));
		}
		p.alpha(1);
		// `T`'s flood on the developer's input: a ring of light grows from the door; each door lights as it reaches it.
		if (w.reach && w.from >= 0) {
			const d0 = doorAt(b.n, w.from);
			const reachR = (b.n - 1) * 1.5;
			const r = (step === 92 ? t : 1) * reachR;
			for (let y = 0; y < b.n; y++)
				for (let x = 0; x < b.n; x++) {
					const dist = Math.abs(x - d0.x) + Math.abs(y - d0.y);
					if (dist > r) continue;
					p.alpha(Math.abs(dist - r) < 1.5 ? 0.9 : 0.4);
					p.cell(x, y, far(dist / reachR));
				}
			p.alpha(1);
		}
		// The tile `T`'s flood reads now, and the floor tiles it reaches from it.
		if (w.point) {
			for (const nx of w.next) {
				p.alpha(0.3 + 0.5 * Math.min(1, t * 1.5));
				p.cell(nx.x, nx.y, '--cool-b');
			}
			p.alpha(1);
			p.cell(w.point.x, w.point.y, '--warm-a');
		}
	} else {
		// The search: every door spot reached, lit by its cost as it spreads (an example), or each block's heat (the developer's).
		const spreading = step === 119;
		for (const s of w.spots) {
			if (spreading && t < s.p * 0.85) continue;
			const c = spotCell(b, s);
			p.cell(c.x, c.y, far(s.p));
		}
		if (w.heat) {
			w.heat.forEach((h, i) => {
				if (h === null || (spreading && t < (h / 10) * 0.85)) return;
				const bx = i % b.n;
				const by = Math.floor(i / b.n);
				// The heat stays a cell in from the board's own edge, so its glow fades out over the dark
				// stone ring there instead of ending in a lit straight edge.
				const x0 = bx === 0 ? 1 : 0;
				const y0 = by === 0 ? 1 : 0;
				const x1 = bx === b.n - 1 ? b.m - 1 : b.m;
				const y1 = by === b.n - 1 ? b.m - 1 : b.m;
				p.alpha(0.55);
				p.rect(bx * b.m + x0, by * b.m + y0, x1 - x0, y1 - y0, far(h / 10));
				p.alpha(1);
			});
		}
		// The detailed search: the spots settled so far, the one held now, the costs across its block and its hop.
		for (const s of w.settled) {
			const c = spotCell(b, s);
			p.cell(c.x, c.y, '--cool-mid');
		}
		if (w.spot) {
			const a = spotCell(b, w.spot);
			const k = step === 110 ? t : 1;
			// Each cost read from the card crosses the block door to door as an arc, drawn out from the spot.
			if (step === 110 || step === 112) {
				const c = { x: w.spot.bx * b.m + (b.m - 1) / 2, y: w.spot.by * b.m + (b.m - 1) / 2 };
				for (const arc of w.inside) {
					const to = spotCell(b, { bx: w.spot.bx, by: w.spot.by, side: arc.side });
					const d = DELTA[(w.spot.side + 1) % 4];
					const cells = arcCells(a, to, c, { x: d[0] * b.m * 0.3, y: d[1] * b.m * 0.3 });
					const n = Math.round(cells.length * Math.max(0, Math.min(1, k)));
					for (let i = 0; i < n; i++) p.cell(cells[i].x, cells[i].y, '--warm-b');
				}
			}
			if (step === 112 && w.hop) {
				const nb = { bx: w.hop.bx, by: w.hop.by, side: (w.spot.side + 2) % 4 };
				lineShare(p, a, spotCell(b, nb), t, '--warm-a');
				p.cell(spotCell(b, nb).x, spotCell(b, nb).y, '--warm-a');
			}
			p.cell(a.x, a.y, '--warm-a');
		}
	}
	// The walker's footsteps behind it as it crosses `T`.
	if (w.done && w.walk.length > 1) {
		const pts = w.walk.map((s) => spotCell(b, s));
		const k = walkShare(t, narrow);
		const cells = pts.slice(1).flatMap((q, i) => pixelLine(pts[i].x, pts[i].y, q.x, q.y));
		const n = Math.round(cells.length * k);
		p.alpha(0.8);
		for (let i = 0; i < n; i++) p.cell(cells[i].x, cells[i].y, '--warm-a');
		p.alpha(1);
	}
	// The doors: the one the flood or search starts from burns hot; the ones its row reached glow warm.
	if (w.from >= 0 && !w.done) {
		const c = outerCell(b, w.from);
		p.cell(c.x, c.y, '--warm-b');
	}
	const row = w.cards[b.room]?.pending[w.from];
	if (w.row && Array.isArray(row) && (step === 96 || step === 121))
		row.forEach((v, to) => {
			if (v === null || to === w.from) return;
			const c = outerCell(b, to);
			p.cell(c.x, c.y, '--warm-a');
		});
	// The developer's other rooms in one step: every door that joins another lights.
	if ((step === 127 || step === 132) && room) {
		const card = w.cards[b.room];
		card?.pending.forEach((r, from) => {
			if (!Array.isArray(r) || !r.some((v, to) => to !== from && v !== null)) return;
			const c = outerCell(b, from);
			p.cell(c.x, c.y, '--warm-a');
		});
	}
}

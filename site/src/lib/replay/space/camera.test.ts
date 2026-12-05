import { describe, expect, it } from 'vitest';
import { retargetSize, sizeAt, stillSize, type SizeMove } from '../motion/size';
import { cameraTransform, rectCamera, viewRect, viewWindow, type Camera } from './grid';

/**
 * A camera that closes in on a point and pans to the next, with targets that change faster than the
 * move (a replay's short steps), measured the way the frames tool measures Grid2D's drawn box.
 */
const W = 20;
const H = 19;
const CELL = 22;
const MOVE = 600;
const STEP = 120;

/** The drawn box in the viewport: its left and top edge, width and height, in px. */
function box(cam: Camera, maxPx?: number) {
	const view = cameraTransform(cam, W, H);
	const win = viewWindow(view, W, H, CELL, maxPx);
	return { x: -win.dx, y: -win.dy, width: win.cols * win.exact, height: win.rows * win.exact };
}

/**
 * Plays a leg from `from` to `to`: the target walks there in five steps, one every `STEP` ms, and each
 * part of the view (`viewRect`, or the centre and zoom with `centre`) glides to its newest target from
 * the place and speed shown (`retargetSize`), as `CameraTween` does.
 */
function leg(from: Camera, to: Camera, { maxPx, centre = false }: { maxPx?: number; centre?: boolean } = {}) {
	const a = centre ? { left: from.x, top: from.y, span: from.zoom } : viewRect(from, W, H);
	const b = centre ? { left: to.x, top: to.y, span: to.zoom } : viewRect(to, W, H);
	const parts = ['left', 'top', 'span'] as const;
	const moves: Record<(typeof parts)[number], SizeMove> = { left: stillSize(a.left), top: stillSize(a.top), span: stillSize(a.span) };
	const samples: ReturnType<typeof box>[] = [];
	for (let now = 0; now <= 5 * STEP + MOVE * 2; now += 16) {
		const k = Math.min(5, Math.floor(now / STEP) + 1) / 5;
		for (const p of parts) moves[p] = retargetSize(moves[p], a[p] + (b[p] - a[p]) * k, now, MOVE, { min: 0 });
		const r = { left: sizeAt(moves.left, now), top: sizeAt(moves.top, now), span: sizeAt(moves.span, now) };
		samples.push(box(centre ? { x: r.left, y: r.top, zoom: r.span } : rectCamera(r, W, H), maxPx));
	}
	return samples;
}

/** Whether a measured series ever turns back (beyond rounding). */
function reverses(values: number[]): boolean {
	let dir = 0;
	for (let i = 1; i < values.length; i++) {
		const d = values[i] - values[i - 1];
		if (Math.abs(d) < 1e-6) continue;
		const s = Math.sign(d);
		if (dir && s !== dir) return true;
		dir = s;
	}
	return false;
}

const whole: Camera = { x: W / 2, y: H / 2, zoom: 1 };
const first: Camera = { x: 5.5, y: 3.5, zoom: 2.4 };
const next: Camera = { x: 12.5, y: 6.5, zoom: 2.4 };

describe('a camera stepped faster than its move', () => {
	for (const [name, from, to] of [
		['closing in on a point', whole, first],
		['panning to the next point', first, next],
		['opening out again', next, whole]
	] as const) {
		it(`${name}: no measured value of the drawn box turns back`, () => {
			const samples = leg(from, to);
			for (const key of ['x', 'y', 'width', 'height'] as const) expect(reverses(samples.map((s) => s[key])), key).toBe(false);
		});
	}

	it('cropped to the cells in view, the box would grow and shrink back through a zoom (why a small board is drawn whole)', () => {
		const samples = leg(whole, first, { maxPx: 0 });
		expect(reverses(samples.map((s) => s.width))).toBe(true);
	});

	it('gliding the centre and the zoom instead, an edge would swing out and back (why the view rectangle glides)', () => {
		const samples = leg(whole, first, { centre: true });
		expect(['x', 'y'].some((key) => reverses(samples.map((s) => s[key as 'x' | 'y'])))).toBe(true);
	});
});

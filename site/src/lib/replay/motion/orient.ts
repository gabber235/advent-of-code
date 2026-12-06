/**
 * Moving a point set between two of the 8 ways a grid can lie (4 quarter turns, each with or without
 * a mirror), the way a real sheet would go: a turn swings every point on an arc round a pivot, and a
 * mirror flips the sheet over about one axis, squeezing edge on and opening mirrored. A pose may also
 * shift, so the pivot glides from where it stood to where it lands while the sheet turns.
 *
 * Orientations are 2x2 integer matrices `[xx, xy, yx, yy]`: `(x, y)` goes to `(xx*x + xy*y, yx*x + yy*y)`,
 * on screen with y growing downward, so a quarter turn clockwise takes up to right.
 */
import { clamp01 } from './maths';

export type Orientation = readonly [number, number, number, number];

export interface Pose {
	orientation: Orientation;
	/** Added after turning: where the origin lands. */
	offset: { x: number; y: number };
}

export const IDENTITY: Orientation = [1, 0, 0, 1];
/** A quarter turn clockwise on screen: up becomes right. */
export const CLOCKWISE: Orientation = [0, -1, 1, 0];
/** Mirrors left and right: x becomes -x. */
export const MIRROR_X: Orientation = [-1, 0, 0, 1];

/**
 * `a` then `b`: the orientation that applies `a` first. Not named `then`: a module exporting `then`
 * is a thenable, and awaiting its dynamic import never settles.
 */
export function compose(a: Orientation, b: Orientation): Orientation {
	return [b[0] * a[0] + b[1] * a[2], b[0] * a[1] + b[1] * a[3], b[2] * a[0] + b[3] * a[2], b[2] * a[1] + b[3] * a[3]];
}

/** The orientation that undoes `o` (its transpose, as every one of the 8 is orthogonal). */
export const inverse = (o: Orientation): Orientation => [o[0], o[2], o[1], o[3]];

export const apply = (o: Orientation, p: { x: number; y: number }) => ({ x: o[0] * p.x + o[1] * p.y, y: o[2] * p.x + o[3] * p.y });

export const mirrors = (o: Orientation) => o[0] * o[3] - o[1] * o[2] < 0;

/**
 * The 8 orientations by `turn` (quarter turns clockwise, 0 to 3) and `mirror` (mirror left and right
 * first, then turn), the order a solution that lists the turns, then each after a mirror, walks them.
 */
export function orientation(turn: number, mirror = false): Orientation {
	let o: Orientation = mirror ? MIRROR_X : IDENTITY;
	for (let i = 0; i < ((turn % 4) + 4) % 4; i++) o = compose(o, CLOCKWISE);
	return o;
}

export const place = (pose: Pose, p: { x: number; y: number }) => {
	const q = apply(pose.orientation, p);
	return { x: q.x + pose.offset.x, y: q.y + pose.offset.y };
};

/**
 * How one orientation becomes another: a `turn` by an angle (radians, clockwise on screen, a half
 * turn as +pi), or a `flip` about an axis at an angle (radians from +x). `none` when they are equal.
 */
export type Change = { kind: 'none' } | { kind: 'turn'; angle: number } | { kind: 'flip'; axis: number };

export function change(from: Orientation, to: Orientation): Change {
	const r = compose(inverse(from), to);
	if (mirrors(r)) {
		// A reflection [[cos 2a, sin 2a], [sin 2a, -cos 2a]] mirrors across the line at angle a.
		return { kind: 'flip', axis: Math.atan2(r[2], r[0]) / 2 };
	}
	if (r[0] === 1 && r[3] === 1) return { kind: 'none' };
	const angle = Math.atan2(r[2], r[0]);
	return { kind: 'turn', angle: Math.abs(angle - Math.PI) < 1e-9 || Math.abs(angle + Math.PI) < 1e-9 ? Math.PI : angle };
}

/**
 * Where point `p` (in the sheet's own coordinates) stands at `t` (0 to 1, already eased by the caller)
 * on the way from pose `from` to pose `to`, turning or flipping round `pivot` (sheet coordinates, its
 * centre for a grid): the pivot glides straight from where `from` puts it to where `to` does, and the
 * sheet turns about it. `depth` is how far the sheet stands edge on (0 flat, 1 edge on, at the middle
 * of a flip), for shading the far side; `facing` is -1 once a flip has passed edge on.
 */
export function orientAt(from: Pose, to: Pose, pivot: { x: number; y: number }, p: { x: number; y: number }, t: number): { x: number; y: number; depth: number; facing: 1 | -1 } {
	const k = clamp01(t);
	const a = place(from, pivot);
	const b = place(to, pivot);
	const centre = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
	// The point's offset from the pivot as `from` lays it, then the partial change.
	const v = apply(from.orientation, { x: p.x - pivot.x, y: p.y - pivot.y });
	const c = change(from.orientation, to.orientation);
	if (k >= 1) {
		const w = apply(to.orientation, { x: p.x - pivot.x, y: p.y - pivot.y });
		return { x: b.x + w.x, y: b.y + w.y, depth: 0, facing: c.kind === 'flip' ? -1 : 1 };
	}
	if (c.kind === 'turn') {
		const ang = c.angle * k;
		const cos = Math.cos(ang);
		const sin = Math.sin(ang);
		return { x: centre.x + cos * v.x - sin * v.y, y: centre.y + sin * v.x + cos * v.y, depth: 0, facing: 1 };
	}
	if (c.kind === 'flip') {
		const ux = Math.cos(c.axis);
		const uy = Math.sin(c.axis);
		const along = v.x * ux + v.y * uy;
		const across = -v.x * uy + v.y * ux;
		const squeeze = Math.cos(Math.PI * k);
		return { x: centre.x + along * ux - squeeze * across * uy, y: centre.y + along * uy + squeeze * across * ux, depth: Math.sin(Math.PI * k), facing: k < 0.5 ? 1 : -1 };
	}
	return { x: centre.x + v.x, y: centre.y + v.y, depth: 0, facing: 1 };
}

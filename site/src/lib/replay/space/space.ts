/**
 * The position interface every space gives its marks. A mark asks the space where a data position is
 * (`place`), how big one unit is, and how to draw a cell, so the same mark works on a grid, in an
 * isometric voxel view, or on a continuous plane. Spaces that draw on a PixelCanvas also take painters,
 * so marks with thousands of cells skip SVG.
 */
import { getContext, setContext } from 'svelte';
import type { Point } from '../motion/motion';

/** A data position: a cell on a grid, a point on a plane, a voxel (with `z`) in 3D. */
export interface Pos {
	x: number;
	y: number;
	z?: number;
}

/** Paints in data cells on a space's canvas; positions outside the space are skipped. */
export interface CellPainter {
	cell(x: number, y: number, color: string): void;
	/** A straight line of whole cells between two data cells, both ends included (`pixelLine`). */
	line(x0: number, y0: number, x1: number, y1: number, color: string): void;
	/** A dense row-major grid as big as the space, through a palette. */
	grid(values: ArrayLike<number>, palette: readonly (string | undefined)[]): void;
	alpha(value: number): void;
}

export interface Space {
	readonly kind: 'grid' | 'voxels' | 'plane';
	/** A data position's centre in the space's SVG user units. */
	place(p: Pos): Point;
	/** A lattice corner in user units: cell (x, y) spans corners (x, y) to (x + 1, y + 1). */
	corner(p: Pos): Point;
	/** One data unit in user units, for sizing marks. */
	readonly unit: number;
	/** `to` moved so a thing going from `from` takes the short way round a wrapping space. */
	toward(from: Pos, to: Pos): Pos;
	/** Where to draw a thing placed at `p` (user units): itself, plus copies over a wrapping edge. */
	copies(p: Point): Point[];
	/** Rest states instead of motion. */
	readonly reduced: boolean;
	/** Adds a painter for the space's canvas, drawn in the order added; returns its removal. Absent when the space has no canvas. */
	readonly addPaint?: (paint: (p: CellPainter) => void) => () => void;
}

const KEY = Symbol('replay-space');

export function setSpace(space: Space) {
	setContext(KEY, space);
}

/** The space a mark sits in; marks must be children of a space. */
export function useSpace(): Space {
	const space = getContext<Space | undefined>(KEY);
	if (!space) throw new Error('replay marks go inside a space (Grid2D, Voxels or Plane)');
	return space;
}

/** The corners of cell `p`, clockwise on screen, for drawing it as a polygon in any space. */
export function cellCorners(space: Space, p: Pos): Point[] {
	const z = p.z;
	return [
		space.corner({ x: p.x, y: p.y, z }),
		space.corner({ x: p.x + 1, y: p.y, z }),
		space.corner({ x: p.x + 1, y: p.y + 1, z }),
		space.corner({ x: p.x, y: p.y + 1, z })
	];
}

export const pointsAttr = (pts: readonly Point[]) => pts.map((p) => `${+p.x.toFixed(3)},${+p.y.toFixed(3)}`).join(' ');

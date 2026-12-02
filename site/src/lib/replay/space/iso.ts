/**
 * Voxels' pure parts: an isometric projection (2:1 tiles, light from the upper left), back to front
 * depth order, and the visible, shaded faces of a set of unit cubes.
 */
import type { Point } from '../motion/motion';

export interface Voxel {
	x: number;
	y: number;
	z: number;
}

/**
 * A 3D point on screen, for tiles `size` wide: x runs to the lower right, y to the lower left, z
 * straight up. A cube's top is a diamond `size` wide and `size / 2` tall; its sides are `size / 2` high.
 */
export function isoProject(p: Voxel, size: number): Point {
	return { x: ((p.x - p.y) * size) / 2, y: ((p.x + p.y) * size) / 4 - (p.z * size) / 2 };
}

/** How far back a voxel sits: the view looks down the (1, 1, 1) diagonal, so smaller sums are further. */
const depth = (v: Voxel) => v.x + v.y + v.z;

/** Voxels in drawing order, furthest first, so nearer cubes paint over them. */
export function depthOrder<V extends Voxel>(voxels: readonly V[]): V[] {
	return [...voxels].sort((a, b) => depth(a) - depth(b) || a.z - b.z || a.x - b.x);
}

export type Shade = 'top' | 'left' | 'right';

export interface Face {
	/** The voxel's index in the input. */
	index: number;
	shade: Shade;
	points: Point[];
}

/**
 * The faces to draw, in order: for each voxel back to front, its top, its left (+y) and its right (+x)
 * face, except where a neighbouring voxel covers that face.
 */
export function voxelFaces(voxels: readonly Voxel[], size: number): Face[] {
	const filled = new Set(voxels.map((v) => `${v.x},${v.y},${v.z}`));
	const has = (x: number, y: number, z: number) => filled.has(`${x},${y},${z}`);
	const order = voxels.map((v, index) => ({ ...v, index }));
	const faces: Face[] = [];
	for (const v of depthOrder(order)) {
		const { x, y, z } = v;
		const p = (dx: number, dy: number, dz: number) => isoProject({ x: x + dx, y: y + dy, z: z + dz }, size);
		if (!has(x, y, z + 1)) faces.push({ index: v.index, shade: 'top', points: [p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1)] });
		if (!has(x, y + 1, z)) faces.push({ index: v.index, shade: 'left', points: [p(0, 1, 1), p(1, 1, 1), p(1, 1, 0), p(0, 1, 0)] });
		if (!has(x + 1, y, z)) faces.push({ index: v.index, shade: 'right', points: [p(1, 0, 1), p(1, 1, 1), p(1, 1, 0), p(1, 0, 0)] });
	}
	return faces;
}

/** The screen box around every corner of every voxel. */
export function isoBounds(voxels: readonly Voxel[], size: number) {
	let minX = Infinity;
	let minY = Infinity;
	let maxX = -Infinity;
	let maxY = -Infinity;
	for (const v of voxels)
		for (let c = 0; c < 8; c++) {
			const q = isoProject({ x: v.x + (c & 1), y: v.y + ((c >> 1) & 1), z: v.z + ((c >> 2) & 1) }, size);
			if (q.x < minX) minX = q.x;
			if (q.y < minY) minY = q.y;
			if (q.x > maxX) maxX = q.x;
			if (q.y > maxY) maxY = q.y;
		}
	if (minX === Infinity) return { x: 0, y: 0, w: 0, h: 0 };
	return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

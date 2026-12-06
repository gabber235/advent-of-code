import { describe, expect, it } from 'vitest';
import {
	boundsOf,
	cameraTransform,
	clampCamera,
	follow,
	grow,
	key,
	shortestDelta,
	sizeOf,
	toLocal,
	unkey,
	wrapCopies,
	wrapPos,
	type FollowCamera
} from './grid';
import { depthOrder, isoBounds, isoProject, voxelFaces } from './iso';
import { fitView, lineIntersection, niceStep, polygonArea, segmentIntersection } from './plane';

describe('grid mapping', () => {
	it('keys and unkeys a cell', () => {
		expect(key(3, -4)).toBe('3,-4');
		expect(unkey('3,-4')).toEqual({ x: 3, y: -4 });
	});

	it('finds the bounds of sparse cells, padded', () => {
		expect(boundsOf([{ x: 2, y: 5 }, { x: -1, y: 3 }])).toEqual({ minX: -1, minY: 3, maxX: 2, maxY: 5 });
		expect(boundsOf([{ x: 0, y: 0 }], 2)).toEqual({ minX: -2, minY: -2, maxX: 2, maxY: 2 });
		expect(boundsOf([])).toEqual({ minX: 0, minY: 0, maxX: 0, maxY: 0 });
	});

	it('gives the size in cells, bounds being inclusive', () => {
		expect(sizeOf({ minX: -1, minY: 3, maxX: 2, maxY: 5 })).toEqual({ w: 4, h: 3 });
	});

	it('maps a data cell to a local cell from the bounds corner', () => {
		const b = { minX: -2, minY: 10, maxX: 7, maxY: 19 };
		expect(toLocal({ x: -2, y: 10 }, b)).toEqual({ x: 0, y: 0 });
		expect(toLocal({ x: 3.5, y: 12 }, b)).toEqual({ x: 5.5, y: 2 });
	});

	it('wraps positions into the bounds, fractions included', () => {
		expect(wrapPos({ x: -1, y: 12 }, 10, 5)).toEqual({ x: 9, y: 2 });
		expect(wrapPos({ x: -0.25, y: 0 }, 10, 5)).toEqual({ x: 9.75, y: 0 });
		const b = { minX: 0, minY: 0, maxX: 9, maxY: 4 };
		expect(toLocal({ x: 11, y: -1 }, b, true)).toEqual({ x: 1, y: 4 });
	});

	it('takes the short way round a wrapping grid', () => {
		expect(shortestDelta({ x: 9, y: 0 }, { x: 0, y: 0 }, 10, 5)).toEqual({ x: 1, y: 0 });
		expect(shortestDelta({ x: 1, y: 4 }, { x: 8, y: 0 }, 10, 5)).toEqual({ x: -3, y: 1 });
		expect(shortestDelta({ x: 2, y: 2 }, { x: 4, y: 1 }, 10, 5)).toEqual({ x: 2, y: -1 });
	});

	it('draws a second copy of a thing that hangs over a wrapping edge', () => {
		expect(wrapCopies({ x: 5, y: 2 }, 10, 5)).toEqual([{ x: 5, y: 2 }]);
		expect(wrapCopies({ x: 9.5, y: 2 }, 10, 5)).toEqual([
			{ x: 9.5, y: 2 },
			{ x: -0.5, y: 2 }
		]);
		expect(wrapCopies({ x: -0.25, y: 4.5 }, 10, 5)).toHaveLength(4);
	});

	it('grows bounds in whole chunks so the view does not refit every tick', () => {
		const b = { minX: 0, minY: 0, maxX: 7, maxY: 7 };
		expect(grow(b, { x: 3, y: 3 }, 8)).toBe(b);
		expect(grow(b, { x: 12, y: 3 }, 8)).toEqual({ minX: 0, minY: 0, maxX: 15, maxY: 7 });
		expect(grow(b, { x: -1, y: -9 }, 8)).toEqual({ minX: -8, minY: -16, maxX: 7, maxY: 7 });
		expect(grow(undefined, { x: 5, y: 5 }, 4)).toEqual({ minX: 4, minY: 4, maxX: 7, maxY: 7 });
	});
});

describe('camera', () => {
	it('shows the whole board at zoom 1 without moving it', () => {
		expect(cameraTransform({ x: 5, y: 4, zoom: 1 }, 10, 8)).toEqual({ scale: 1, x: 0, y: 0 });
	});

	it('puts the camera centre in the middle of the view when zoomed', () => {
		expect(cameraTransform({ x: 4, y: 3, zoom: 2 }, 10, 8)).toEqual({ scale: 2, x: 1.5, y: 1 });
	});

	it('never shows past the board edge', () => {
		expect(cameraTransform({ x: 0, y: 0, zoom: 2 }, 10, 8)).toEqual({ scale: 2, x: 0, y: 0 });
	});

	it('keeps the view inside the board', () => {
		expect(clampCamera({ x: 0, y: 100, zoom: 2 }, 10, 8)).toEqual({ x: 2.5, y: 6, zoom: 2 });
		expect(clampCamera({ x: 0, y: 0, zoom: 0.5 }, 10, 8)).toEqual({ x: 5, y: 4, zoom: 1 });
	});

	it('does not move while the target stays in the middle 60% of the view', () => {
		// Zoom 2 on 40 cells: a view of 20, centred on 10, so the middle 60% runs from 4 to 16.
		const cam = { x: 10, y: 10, zoom: 2 };
		expect(follow(cam, { x: 10.5, y: 9.6 }, 40, 40, { dt: 16 })).toEqual(cam);
		expect(follow(cam, { x: 15.9, y: 4.1 }, 40, 40, { dt: 16 })).toEqual(cam);
	});

	it('glides until a target that left the middle 60% sits in the centre, not just back inside', () => {
		let cam: FollowCamera = { x: 10, y: 10, zoom: 2 };
		const target = { x: 17, y: 10 };
		cam = follow(cam, target, 40, 40, { dt: 16 });
		expect(cam.x).toBeGreaterThan(10);
		expect(cam.x).toBeLessThan(17);
		expect(cam.y).toBe(10);
		// Back inside the middle after a few frames, it carries on to the centre.
		for (let k = 0; k < 400; k++) cam = follow(cam, target, 40, 40, { dt: 16 });
		expect(cam.x).toBeCloseTo(17);
		expect(cam.goal).toBeUndefined();
	});

	it('follows each axis on its own', () => {
		const cam = follow({ x: 15, y: 15, zoom: 2 }, { x: 15, y: 24 }, 40, 40, { dt: 16, reduced: true });
		expect(cam.x).toBe(15);
		expect(cam.y).toBe(24);
	});

	it('jumps straight to the centre when reduced', () => {
		const cam = { x: 10, y: 10, zoom: 2 };
		expect(follow(cam, { x: 20, y: 10 }, 40, 40, { dt: 16, reduced: true }).x).toBeCloseTo(20);
	});
});

describe('isometric voxels', () => {
	it('projects x to the lower right, y to the lower left and z straight up', () => {
		expect(isoProject({ x: 1, y: 0, z: 0 }, 2)).toEqual({ x: 1, y: 0.5 });
		expect(isoProject({ x: 0, y: 1, z: 0 }, 2)).toEqual({ x: -1, y: 0.5 });
		expect(isoProject({ x: 0, y: 0, z: 1 }, 2)).toEqual({ x: 0, y: -1 });
	});

	it('orders voxels back to front', () => {
		const order = depthOrder([
			{ x: 1, y: 1, z: 0 },
			{ x: 0, y: 0, z: 1 },
			{ x: 0, y: 0, z: 0 }
		]);
		expect(order).toEqual([
			{ x: 0, y: 0, z: 0 },
			{ x: 0, y: 0, z: 1 },
			{ x: 1, y: 1, z: 0 }
		]);
	});

	it('draws three shaded faces for a lone voxel', () => {
		const faces = voxelFaces([{ x: 0, y: 0, z: 0 }], 2);
		expect(faces.map((f) => f.shade).sort()).toEqual(['left', 'right', 'top']);
		expect(faces.every((f) => f.points.length === 4)).toBe(true);
		const top = faces.find((f) => f.shade === 'top')!;
		expect(top.points).toContainEqual({ x: 0, y: -1 });
	});

	it('hides faces a neighbour covers and keeps draw order', () => {
		const faces = voxelFaces(
			[
				{ x: 0, y: 0, z: 1 },
				{ x: 0, y: 0, z: 0 }
			],
			2
		);
		const lower = faces.filter((f) => f.index === 1);
		expect(lower.map((f) => f.shade).sort()).toEqual(['left', 'right']);
		// The lower voxel's faces come first.
		expect(faces.findIndex((f) => f.index === 0)).toBeGreaterThan(faces.findLastIndex((f) => f.index === 1));
	});

	it('bounds every projected corner', () => {
		expect(isoBounds([{ x: 0, y: 0, z: 0 }], 2)).toEqual({ x: -1, y: -1, w: 2, h: 2 });
	});
});

describe('plane', () => {
	it('fits points with even padding', () => {
		expect(fitView([{ x: 0, y: 0 }, { x: 10, y: 5 }], { pad: 0.1 })).toEqual({ x: -1, y: -1, w: 12, h: 7 });
	});

	it('widens the short side to match an aspect ratio, centred', () => {
		expect(fitView([{ x: 0, y: 0 }, { x: 10, y: 5 }], { pad: 0, aspect: 1 })).toEqual({ x: 0, y: -2.5, w: 10, h: 10 });
	});

	it('gives a unit box around a single point', () => {
		expect(fitView([{ x: 3, y: 3 }], { pad: 0 })).toEqual({ x: 2.5, y: 2.5, w: 1, h: 1 });
	});

	it('finds where two segments cross', () => {
		const hit = segmentIntersection({ x: 0, y: 0 }, { x: 4, y: 4 }, { x: 0, y: 4 }, { x: 4, y: 0 });
		expect(hit).toMatchObject({ x: 2, y: 2, t: 0.5, u: 0.5 });
	});

	it('counts touching ends as a crossing', () => {
		expect(segmentIntersection({ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 3 })).toMatchObject({ x: 2, y: 0 });
	});

	it('gives nothing for segments that miss or run parallel', () => {
		expect(segmentIntersection({ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 3, y: 0 }, { x: 4, y: -2 })).toBeNull();
		expect(segmentIntersection({ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 0, y: 1 }, { x: 2, y: 1 })).toBeNull();
	});

	it('meets two lines given by point and direction, at any distance', () => {
		const hit = lineIntersection({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 5, y: -3 }, { x: 0, y: 1 });
		expect(hit).toMatchObject({ x: 5, y: 0, t: 5, u: 3 });
		expect(lineIntersection({ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 1, y: 0 }, { x: 2, y: 2 })).toBeNull();
	});

	it('spaces graticule lines at a round step', () => {
		expect(niceStep(100, 8)).toBe(10);
		expect(niceStep(37, 8)).toBe(5);
		expect(niceStep(1.7, 8)).toBe(0.2);
		expect(niceStep(0, 8)).toBe(1);
	});

	it('measures a polygon by the shoelace', () => {
		expect(polygonArea([{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 3 }, { x: 0, y: 3 }])).toBe(12);
	});
});

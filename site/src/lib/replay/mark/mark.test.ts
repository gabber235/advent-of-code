import { describe, expect, it } from 'vitest';
import { FALL_LANDS, facingOf, fadeTrail, landSquash, moveBetween, walkFrame } from './agent';
import { mirrorOptics, stepBeams, traceBeams, type BeamHead } from './beam';
import { frontierAt, splitFrontier } from './frontier';
import { heatIndex } from './heat';
import { ghostLevel } from './ghost';
import { burst, particleAt } from './particles';
import { partialPath, pathD } from './path';
import { outline, perimeter } from './region';
import { parseSprite, spritePixels } from './sprite';

describe('trail', () => {
	it('fades from the newest point back, dropping what has fully faded', () => {
		const pts = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }, { x: 3, y: 0 }];
		expect(fadeTrail(pts, 3).map((p) => [p.x, +p.alpha.toFixed(3)])).toEqual([
			[1, 0.333],
			[2, 0.667],
			[3, 1]
		]);
	});

	it('fades smoothly between steps instead of jumping', () => {
		const pts = [{ x: 0, y: 0 }, { x: 1, y: 0 }];
		const a = fadeTrail(pts, 4, 0)[0].alpha;
		const b = fadeTrail(pts, 4, 0.5)[0].alpha;
		const c = fadeTrail(pts, 4, 1)[0].alpha;
		expect(a).toBeGreaterThan(b);
		expect(b).toBeGreaterThan(c);
	});

	it('is empty for no points or no length', () => {
		expect(fadeTrail([], 3)).toEqual([]);
		expect(fadeTrail([{ x: 0, y: 0 }], 0)).toEqual([]);
	});
});

describe('agent', () => {
	it('arcs between two cells: lifted mid way, landed at both ends', () => {
		const from = { x: 0, y: 0 };
		const to = { x: 1, y: 0 };
		expect(moveBetween(from, to, 0, { mode: 'arc' })).toMatchObject({ x: 0, y: 0, lift: 0 });
		expect(moveBetween(from, to, 1, { mode: 'arc' })).toMatchObject({ x: 1, y: 0, lift: 0 });
		const mid = moveBetween(from, to, 0.5, { mode: 'arc', hop: 0.4 });
		expect(mid.lift).toBeCloseTo(0.4);
		expect(mid.x).toBeGreaterThan(0.5);
	});

	it('steps in a snap that settles, without lift', () => {
		const half = moveBetween({ x: 0, y: 0 }, { x: 0, y: 2 }, 0.5, { mode: 'step' });
		expect(half.lift).toBe(0);
		expect(half.y).toBeGreaterThan(1);
		expect(half.y).toBeLessThan(2);
	});

	it('is at rest at the target when reduced', () => {
		expect(moveBetween({ x: 0, y: 0 }, { x: 3, y: 1 }, 0.2, { mode: 'arc', reduced: true })).toEqual({ x: 3, y: 1, lift: 0 });
	});

	it('faces the way it moves, keeping the last facing when still', () => {
		expect(facingOf({ x: 0, y: 0 }, { x: -1, y: 0 })).toBe('left');
		expect(facingOf({ x: 0, y: 0 }, { x: 0, y: 1 })).toBe('down');
		expect(facingOf({ x: 0, y: 0 }, { x: 0, y: -1 })).toBe('up');
		expect(facingOf({ x: 0, y: 0 }, { x: 0, y: 0 }, 'left')).toBe('left');
	});

	it('walks on two frames while moving and stands still otherwise', () => {
		expect(walkFrame(0.1, true)).toBe(1);
		expect(walkFrame(0.6, true)).toBe(0);
		expect(walkFrame(0.1, false)).toBe(0);
	});
});

describe('sprite', () => {
	const elf = parseSprite(
		`
		.g.
		ggw

		.g.
		wgg
		`,
		{ g: '--cool-a', w: '--warm-a' }
	);

	it('reads frames separated by a blank line, dots transparent', () => {
		expect(elf.w).toBe(3);
		expect(elf.h).toBe(2);
		expect(elf.frames).toHaveLength(2);
		expect(elf.frames[0]).toContainEqual({ x: 2, y: 1, color: '--warm-a' });
		expect(elf.frames[0]).toHaveLength(4);
	});

	it('mirrors for a left facing and picks the frame', () => {
		expect(spritePixels(elf, { facing: 'left' })).toContainEqual({ x: 0, y: 1, color: '--warm-a' });
		expect(spritePixels(elf, { frame: 1 })).toContainEqual({ x: 0, y: 1, color: '--warm-a' });
		expect(spritePixels(elf, { frame: 3 })).toEqual(spritePixels(elf, { frame: 1 }));
	});

	it('rejects a colour it has no palette entry for', () => {
		expect(() => parseSprite('x', {})).toThrow(/x/);
	});
});

describe('frontier', () => {
	it('is unseen before its layer, glowing as the edge passes, dim behind', () => {
		expect(frontierAt(3, 2.5)).toEqual({ state: 'unseen', glow: 0 });
		const edge = frontierAt(3, 3.2);
		expect(edge.state).toBe('frontier');
		expect(edge.glow).toBeGreaterThan(0.8);
		const later = frontierAt(3, 4);
		expect(later.glow).toBeLessThan(edge.glow);
		expect(frontierAt(3, 6)).toEqual({ state: 'visited', glow: 0 });
	});

	it('splits cells into the advancing edge and what lies behind', () => {
		const cells = [
			{ x: 0, y: 0, layer: 0 },
			{ x: 1, y: 0, layer: 1 },
			{ x: 2, y: 0, layer: 2 },
			{ x: 3, y: 0, layer: 3 }
		];
		const { frontier, visited } = splitFrontier(cells, 2.1);
		expect(frontier.map((c) => c.x)).toEqual([1, 2]);
		expect(visited.map((c) => c.x)).toEqual([0]);
	});

	it('shows everything settled when reduced', () => {
		expect(frontierAt(3, 3.2, { reduced: true }).glow).toBe(0);
		expect(frontierAt(3, 3.2, { reduced: true }).state).toBe('visited');
	});
});

describe('beam', () => {
	it('bounces off a mirror', () => {
		const cells = traceBeams({ x: 0, y: 0, dx: 1, dy: 0 }, mirrorOptics(['.\\', '..']), 2, 2);
		expect(cells.map((c) => [c.x, c.y, c.step])).toEqual([
			[0, 0, 0],
			[1, 0, 1],
			[1, 1, 2]
		]);
		expect(cells[2]).toMatchObject({ dx: 0, dy: 1 });
	});

	it('splits on a splitter into two beams', () => {
		const optics = mirrorOptics(['.|.', '...', '...']);
		const heads: BeamHead[] = [{ x: 1, y: 0, dx: 1, dy: 0, beam: 0 }];
		const seen = new Set<string>();
		const next = stepBeams(heads, optics, 3, 3, seen);
		// Up leaves the grid; down goes on as a new beam.
		expect(next).toEqual([{ x: 1, y: 1, dx: 0, dy: 1, beam: 1, parent: 0 }]);
	});

	it('stops a beam that comes back to a state it has been in', () => {
		const optics = mirrorOptics(['/\\', '\\/']);
		const cells = traceBeams({ x: 0, y: 0, dx: 0, dy: -1 }, optics, 2, 2, { maxSteps: 50 });
		expect(cells.length).toBeLessThan(10);
	});

	it('passes straight through a splitter met end on', () => {
		const cells = traceBeams({ x: 0, y: 0, dx: 1, dy: 0 }, mirrorOptics(['.-.']), 3, 1);
		expect(cells.map((c) => c.x)).toEqual([0, 1, 2]);
	});
});

describe('particles', () => {
	const sparks = burst({ x: 5, y: 5 }, 8, { seed: 7, speed: 4, life: 1000 });

	it('is the same spray for the same seed', () => {
		expect(burst({ x: 5, y: 5 }, 8, { seed: 7, speed: 4, life: 1000 })).toEqual(sparks);
		expect(burst({ x: 5, y: 5 }, 8, { seed: 8, speed: 4, life: 1000 })).not.toEqual(sparks);
		expect(sparks).toHaveLength(8);
	});

	it('flies on an arc: up first, then falling below where it rose', () => {
		const p = { x: 0, y: 0, vx: 1, vy: -4, born: 0, life: 2000, gravity: 8, size: 1 };
		const ys = [0, 250, 500, 750, 1000].map((t) => particleAt(p, t)!.y);
		expect(ys[1]).toBeLessThan(0);
		expect(ys[2]).toBeLessThan(ys[1]);
		expect(ys[4]).toBeGreaterThan(ys[2]);
		const xs = [0, 500, 1000].map((t) => particleAt(p, t)!.x);
		expect(xs[1] - xs[0]).toBeGreaterThan(xs[2] - xs[1]);
	});

	it('fades near the end of its life and is gone after it', () => {
		const p = sparks[0];
		expect(particleAt(p, p.born + 10)!.alpha).toBe(1);
		expect(particleAt(p, p.born + p.life * 0.95)!.alpha).toBeLessThan(0.5);
		expect(particleAt(p, p.born + p.life + 1)).toBeNull();
		expect(particleAt(p, p.born - 1)).toBeNull();
	});

	it('sprays mostly upward from the origin', () => {
		expect(sparks.every((s) => s.vy < 0)).toBe(true);
	});
});

describe('path', () => {
	const pts = [{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 2 }];

	it('is drawn as an svg path', () => {
		expect(pathD(pts)).toBe('M0 0L2 0L2 2');
		expect(pathD([])).toBe('');
	});

	it('is cut at a fraction of its length, ending part way along a segment', () => {
		expect(partialPath(pts, 0.25)).toEqual([{ x: 0, y: 0 }, { x: 1, y: 0 }]);
		expect(partialPath(pts, 0.75)).toEqual([{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 1 }]);
		expect(partialPath(pts, 1)).toEqual(pts);
		expect(partialPath(pts, 0)).toEqual([{ x: 0, y: 0 }]);
	});
});

describe('region', () => {
	it('counts the perimeter of a region of cells', () => {
		expect(perimeter([{ x: 0, y: 0 }])).toBe(4);
		expect(perimeter([{ x: 0, y: 0 }, { x: 1, y: 0 }])).toBe(6);
		expect(perimeter([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }])).toBe(8);
	});

	it('joins the edges into closed loops, holes included', () => {
		const ring = [];
		for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) if (x !== 1 || y !== 1) ring.push({ x, y });
		const loops = outline(ring);
		expect(loops).toHaveLength(2);
		expect(loops.map((l) => l.length).sort()).toEqual([4, 4]);
	});
});

describe('heat and ghost', () => {
	it('maps a value onto a ramp of colours', () => {
		expect(heatIndex(0, 0, 10, 5)).toBe(0);
		expect(heatIndex(10, 0, 10, 5)).toBe(4);
		expect(heatIndex(5, 0, 10, 5)).toBe(2);
		expect(heatIndex(50, 0, 10, 5)).toBe(4);
		expect(heatIndex(3, 3, 3, 5)).toBe(4);
	});

	it('fades a ghost like phosphor: quick at first, then lingering', () => {
		expect(ghostLevel(0)).toBe(1);
		expect(ghostLevel(1)).toBe(0);
		expect(1 - ghostLevel(0.25)).toBeGreaterThan(ghostLevel(0.25) - ghostLevel(0.5));
		expect(ghostLevel(0.5, true)).toBe(0);
	});
});

describe('fall', () => {
	const from = { x: 2, y: 0 };
	const to = { x: 2, y: 8 };

	it('starts slowly and gathers speed, landing at FALL_LANDS and resting after', () => {
		const at = (t: number) => moveBetween(from, to, t, { mode: 'fall' }).y;
		expect(at(0.2) - at(0)).toBeLessThan(at(FALL_LANDS) - at(FALL_LANDS - 0.2));
		expect(at(FALL_LANDS)).toBeCloseTo(8);
		expect(at(0.9)).toBeCloseTo(8);
		expect(moveBetween(from, to, 0.5, { mode: 'fall' }).lift).toBe(0);
	});

	it('squashes only while landing, and is round again at rest', () => {
		expect(landSquash(0.5)).toBe(1);
		expect(landSquash(FALL_LANDS + (1 - FALL_LANDS) / 2)).toBeLessThan(0.8);
		expect(landSquash(1)).toBe(1);
	});

	it('is at rest under reduced motion', () => {
		expect(moveBetween(from, to, 0.3, { mode: 'fall', reduced: true })).toEqual({ x: 2, y: 8, lift: 0 });
	});
});

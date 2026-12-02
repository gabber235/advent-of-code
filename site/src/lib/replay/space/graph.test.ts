import { describe, expect, it } from 'vitest';
import { clusterCircles, isDag, layout, type GraphInput } from './graph';

/** Two triangles joined by one bridge, plus a loose pair: clusters, a cut, and a second component. */
const loose: GraphInput<string> = {
	nodes: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'],
	edges: [
		['a', 'b'],
		['b', 'c'],
		['c', 'a'],
		['d', 'e'],
		['e', 'f'],
		['f', 'd'],
		['c', 'd'],
		['g', 'h']
	]
};

const dag: GraphInput<string> = {
	directed: true,
	nodes: ['you', 'a', 'b', 'c', 'out'],
	edges: [
		['you', 'a'],
		['you', 'b'],
		['a', 'c'],
		['b', 'c'],
		['c', 'out'],
		['a', 'out']
	]
};

function minDistance(positions: Map<string, { x: number; y: number }>) {
	const ps = [...positions.values()];
	let min = Infinity;
	for (let i = 0; i < ps.length; i++)
		for (let j = i + 1; j < ps.length; j++) min = Math.min(min, Math.hypot(ps[i].x - ps[j].x, ps[i].y - ps[j].y));
	return min;
}

describe('graph layout', () => {
	it('tells a DAG from a graph with a cycle', () => {
		expect(isDag(dag)).toBe(true);
		expect(isDag({ ...loose, directed: true })).toBe(false);
	});

	it('is the same for the same seed, and differs for another', () => {
		const one = layout(loose, { seed: 7 });
		expect(layout(loose, { seed: 7 })).toEqual(one);
		expect(layout(loose, { seed: 8 }).positions).not.toEqual(one.positions);
	});

	it('keeps force laid nodes apart', () => {
		const { kind, positions } = layout(loose, { seed: 3 });
		expect(kind).toBe('force');
		expect(minDistance(positions)).toBeGreaterThanOrEqual(0.999);
	});

	it('draws a DAG in layers, every edge pointing down, with no two nodes on a spot', () => {
		const { kind, positions } = layout(dag);
		expect(kind).toBe('layered');
		for (const [from, to] of dag.edges) expect(positions.get(to)!.y).toBeGreaterThan(positions.get(from)!.y);
		expect(positions.get('out')!.y).toBe(3);
		expect(minDistance(positions)).toBeGreaterThanOrEqual(1);
	});

	it('turns a force layout so its long side runs across the stage', () => {
		const chain: GraphInput<number> = { nodes: [0, 1, 2, 3, 4, 5, 6, 7], edges: [0, 1, 2, 3, 4, 5, 6].map((i) => [i, i + 1] as const) };
		for (const seed of [1, 2, 3, 4, 5]) {
			const { width, height } = layout(chain, { seed });
			expect(width).toBeGreaterThanOrEqual(height);
		}
	});

	it('places everything inside its reported bounds, starting at 0', () => {
		for (const g of [loose, dag]) {
			const { positions, width, height } = layout(g, { seed: 1 });
			const ps = [...positions.values()];
			expect(Math.min(...ps.map((p) => p.x))).toBeCloseTo(0);
			expect(Math.min(...ps.map((p) => p.y))).toBeCloseTo(0);
			expect(Math.max(...ps.map((p) => p.x))).toBeCloseTo(width);
			expect(Math.max(...ps.map((p) => p.y))).toBeCloseTo(height);
		}
	});

	it('rings each cluster round all its nodes', () => {
		const { positions } = layout(loose, { seed: 3 });
		const group = (k: string) => (k < 'd' ? 'left' : k < 'g' ? 'right' : 'pair');
		const circles = clusterCircles(positions, group, { pad: 0.5 });
		expect(circles.map((c) => c.group)).toEqual(['left', 'right', 'pair']);
		for (const c of circles)
			for (const [k, p] of positions) if (group(k) === c.group) expect(Math.hypot(p.x - c.x, p.y - c.y)).toBeLessThanOrEqual(c.r - 0.5 + 1e-9);
	});
});

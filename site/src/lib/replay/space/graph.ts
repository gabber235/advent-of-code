/**
 * A seeded, stable graph layout: layers for a DAG, a force layout otherwise. Computed once per graph,
 * the same for the same seed on every machine, in node spacings (1 is the closest two nodes get).
 */

export interface GraphInput<K> {
	nodes: readonly K[];
	edges: readonly (readonly [K, K])[];
	directed?: boolean;
}

export interface GraphLayout<K> {
	kind: 'layered' | 'force';
	positions: Map<K, { x: number; y: number }>;
	width: number;
	height: number;
}

/** A small seeded random source (mulberry32), so a layout never depends on Math.random. */
export function random(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** Each node's layer, by the longest path from a source; `null` when the graph has a cycle. */
function layers<K>(g: GraphInput<K>): Map<K, number> | null {
	const indegree = new Map<K, number>(g.nodes.map((n) => [n, 0]));
	const out = new Map<K, K[]>(g.nodes.map((n) => [n, []]));
	for (const [a, b] of g.edges) {
		out.get(a)?.push(b);
		indegree.set(b, (indegree.get(b) ?? 0) + 1);
	}
	const layer = new Map<K, number>();
	const queue = g.nodes.filter((n) => indegree.get(n) === 0);
	for (const n of queue) layer.set(n, 0);
	for (let i = 0; i < queue.length; i++) {
		const n = queue[i];
		for (const m of out.get(n) ?? []) {
			layer.set(m, Math.max(layer.get(m) ?? 0, layer.get(n)! + 1));
			indegree.set(m, indegree.get(m)! - 1);
			if (indegree.get(m) === 0) queue.push(m);
		}
	}
	return queue.length === g.nodes.length ? layer : null;
}

/** Whether a graph is directed and has no cycle, so it can be drawn in layers. */
export function isDag<K>(g: GraphInput<K>): boolean {
	return !!g.directed && layers(g) !== null;
}

function normalise<K>(kind: GraphLayout<K>['kind'], positions: Map<K, { x: number; y: number }>): GraphLayout<K> {
	let minX = Infinity;
	let minY = Infinity;
	for (const p of positions.values()) {
		minX = Math.min(minX, p.x);
		minY = Math.min(minY, p.y);
	}
	let width = 0;
	let height = 0;
	for (const p of positions.values()) {
		p.x = +(p.x - minX).toFixed(6);
		p.y = +(p.y - minY).toFixed(6);
		width = Math.max(width, p.x);
		height = Math.max(height, p.y);
	}
	return { kind, positions, width, height };
}

/** Layers top to bottom; within a layer, nodes ordered by the mean place of their neighbours. */
function layered<K>(g: GraphInput<K>, layer: Map<K, number>): GraphLayout<K> {
	const rows: K[][] = [];
	for (const n of g.nodes) (rows[layer.get(n)!] ??= []).push(n);
	const ups = new Map<K, K[]>(g.nodes.map((n) => [n, []]));
	const downs = new Map<K, K[]>(g.nodes.map((n) => [n, []]));
	for (const [a, b] of g.edges) {
		downs.get(a)!.push(b);
		ups.get(b)!.push(a);
	}
	const place = new Map<K, number>();
	const index = () => rows.forEach((row) => row.forEach((n, i) => place.set(n, i - (row.length - 1) / 2)));
	index();
	const sweep = (row: K[], by: Map<K, K[]>) => {
		const score = new Map(row.map((n) => {
			const ns = by.get(n)!;
			return [n, ns.length ? ns.reduce((s, m) => s + place.get(m)!, 0) / ns.length : place.get(n)!] as const;
		}));
		row.sort((a, b) => score.get(a)! - score.get(b)!);
	};
	for (let pass = 0; pass < 4; pass++) {
		for (let r = 1; r < rows.length; r++) {
			sweep(rows[r], ups);
			index();
		}
		for (let r = rows.length - 2; r >= 0; r--) {
			sweep(rows[r], downs);
			index();
		}
	}
	const positions = new Map<K, { x: number; y: number }>();
	for (const n of g.nodes) positions.set(n, { x: place.get(n)!, y: layer.get(n)! });
	return normalise('layered', positions);
}

/**
 * Fruchterman and Reingold from seeded starting places, with a weak pull to the middle so loose
 * components stay near, then passes that push apart any two nodes closer than 1.
 */
function force<K>(g: GraphInput<K>, seed: number): GraphLayout<K> {
	const n = g.nodes.length;
	const rand = random(seed);
	const index = new Map(g.nodes.map((k, i) => [k, i]));
	const xs = new Float64Array(n);
	const ys = new Float64Array(n);
	const spread = Math.sqrt(n) * 1.5;
	for (let i = 0; i < n; i++) {
		xs[i] = (rand() - 0.5) * spread;
		ys[i] = (rand() - 0.5) * spread;
	}
	const edges = g.edges.map(([a, b]) => [index.get(a)!, index.get(b)!] as const).filter(([a, b]) => a !== b);
	const ideal = 1.6;
	const dx = new Float64Array(n);
	const dy = new Float64Array(n);
	const rounds = 300;
	for (let round = 0; round < rounds; round++) {
		const heat = spread * 0.1 * (1 - round / rounds) + 0.01;
		dx.fill(0);
		dy.fill(0);
		for (let i = 0; i < n; i++)
			for (let j = i + 1; j < n; j++) {
				let x = xs[i] - xs[j];
				let y = ys[i] - ys[j];
				let d2 = x * x + y * y;
				if (d2 < 1e-9) {
					x = rand() - 0.5;
					y = rand() - 0.5;
					d2 = x * x + y * y;
				}
				const push = (ideal * ideal) / d2;
				dx[i] += x * push;
				dy[i] += y * push;
				dx[j] -= x * push;
				dy[j] -= y * push;
			}
		for (const [a, b] of edges) {
			const x = xs[a] - xs[b];
			const y = ys[a] - ys[b];
			const d = Math.sqrt(x * x + y * y) || 1e-9;
			const pull = d / ideal;
			dx[a] -= x * pull;
			dy[a] -= y * pull;
			dx[b] += x * pull;
			dy[b] += y * pull;
		}
		for (let i = 0; i < n; i++) {
			dx[i] -= xs[i] * 0.05;
			dy[i] -= ys[i] * 0.05;
			const len = Math.sqrt(dx[i] * dx[i] + dy[i] * dy[i]) || 1e-9;
			const step = Math.min(len, heat);
			xs[i] += (dx[i] / len) * step;
			ys[i] += (dy[i] / len) * step;
		}
	}
	for (let pass = 0; pass < 200; pass++) {
		let moved = false;
		for (let i = 0; i < n; i++)
			for (let j = i + 1; j < n; j++) {
				const x = xs[i] - xs[j];
				const y = ys[i] - ys[j];
				const d = Math.sqrt(x * x + y * y);
				if (d >= 1) continue;
				moved = true;
				const ux = d > 1e-9 ? x / d : 1;
				const uy = d > 1e-9 ? y / d : 0;
				const half = (1.0001 - d) / 2;
				xs[i] += ux * half;
				ys[i] += uy * half;
				xs[j] -= ux * half;
				ys[j] -= uy * half;
			}
		if (!moved) break;
	}
	// Turn the picture so its long axis (the principal axis of the nodes) runs across the stage,
	// since stages are wider than they are tall. A rotation keeps every distance.
	let mx = 0;
	let my = 0;
	for (let i = 0; i < n; i++) {
		mx += xs[i] / n;
		my += ys[i] / n;
	}
	let sxx = 0;
	let syy = 0;
	let sxy = 0;
	for (let i = 0; i < n; i++) {
		const x = xs[i] - mx;
		const y = ys[i] - my;
		sxx += x * x;
		syy += y * y;
		sxy += x * y;
	}
	const turn = -0.5 * Math.atan2(2 * sxy, sxx - syy);
	const cos = Math.cos(turn);
	const sin = Math.sin(turn);
	const positions = new Map<K, { x: number; y: number }>();
	g.nodes.forEach((k, i) => {
		const x = xs[i] - mx;
		const y = ys[i] - my;
		positions.set(k, { x: x * cos - y * sin, y: x * sin + y * cos });
	});
	return normalise('force', positions);
}

/** The layout of a graph: layered when it is a DAG (or `kind` asks), force otherwise. */
export function layout<K>(g: GraphInput<K>, { seed = 1, kind }: { seed?: number; kind?: GraphLayout<K>['kind'] } = {}): GraphLayout<K> {
	const layer = g.directed ? layers(g) : null;
	if (layer && kind !== 'force') return layered(g, layer);
	return force(g, seed);
}

export interface ClusterBox<G> {
	group: G;
	x0: number;
	y0: number;
	x1: number;
	y1: number;
}

/**
 * A box round the nodes of each group, `pad` past its outermost nodes on every side, in first seen
 * order. Drawn with corners rounded by `pad`, it hugs a long cluster as well as a round one and never
 * reaches further than `pad` past the nodes, so it stays inside a margin of that size.
 */
export function clusterBoxes<K, G>(positions: Map<K, { x: number; y: number }>, group: (key: K) => G, { pad = 0.6 }: { pad?: number } = {}): ClusterBox<G>[] {
	const members = new Map<G, { x: number; y: number }[]>();
	for (const [k, p] of positions) {
		const g = group(k);
		if (!members.has(g)) members.set(g, []);
		members.get(g)!.push(p);
	}
	return [...members].map(([g, ps]) => {
		const xs = ps.map((p) => p.x);
		const ys = ps.map((p) => p.y);
		return { group: g, x0: Math.min(...xs) - pad, y0: Math.min(...ys) - pad, x1: Math.max(...xs) + pad, y1: Math.max(...ys) + pad };
	});
}

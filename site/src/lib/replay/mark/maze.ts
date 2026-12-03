/** A made-up walled map and its breadth first layers, for the kit's search demos (not exported). */
import { seeded } from './particles';

export function maze(w: number, h: number, seed: number) {
	const rand = seeded(seed);
	const wall = new Uint8Array(w * h);
	// Broken walls along every other row and column, so there are corridors and gaps to search through.
	for (let y = 0; y < h; y++)
		for (let x = 0; x < w; x++) {
			const ridge = (x % 6 === 3 && y % 5 !== 2) || (y % 5 === 4 && x % 7 !== 1);
			wall[y * w + x] = ridge && rand() < 0.82 ? 1 : 0;
		}
	return { w, h, wall };
}

export function bfs(m: { w: number; h: number; wall: Uint8Array }, start: { x: number; y: number }) {
	const { w, h, wall } = m;
	const layer = new Int32Array(w * h).fill(-1);
	const from = new Int32Array(w * h).fill(-1);
	const order: { x: number; y: number; layer: number }[] = [];
	const queue = [start.y * w + start.x];
	layer[queue[0]] = 0;
	for (let i = 0; i < queue.length; i++) {
		const c = queue[i];
		const x = c % w;
		const y = (c - x) / w;
		order.push({ x, y, layer: layer[c] });
		for (const [dx, dy] of [
			[1, 0],
			[0, 1],
			[-1, 0],
			[0, -1]
		]) {
			const nx = x + dx;
			const ny = y + dy;
			const n = ny * w + nx;
			if (nx < 0 || ny < 0 || nx >= w || ny >= h || wall[n] || layer[n] >= 0) continue;
			layer[n] = layer[c] + 1;
			from[n] = c;
			queue.push(n);
		}
	}
	const pathTo = (goal: { x: number; y: number }) => {
		const out: { x: number; y: number }[] = [];
		for (let c = goal.y * w + goal.x; c >= 0; c = from[c]) out.unshift({ x: c % w, y: Math.floor(c / w) });
		return out;
	};
	return { order, layer, pathTo };
}

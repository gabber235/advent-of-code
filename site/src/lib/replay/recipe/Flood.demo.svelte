<script lang="ts">
	import { Clock } from '../mark/clock.svelte';
	import { crt, loop } from '../mark/demo';
	import type { Ink } from '../mark/tone';
	import type { Pos } from '../space/space';
	import Flood, { type FloodRegion } from './Flood.svelte';

	// A made up map of plots: each plot is flooded from its first cell, then traced with its perimeter.
	const plan = ['AAABBBBCC', 'AAABBDDCC', 'AEEBDDDCC', 'EEEEDDFFC', 'EEGGGDFFF'];
	const W = plan[0].length;
	const H = plan.length;
	const INKS: Record<string, Ink> = { A: 'cool', B: 'mid', C: 'ice', D: 'warm', E: 'cool', F: 'hot', G: 'mid' };
	const LAYER = 150;
	const TRACE = 3;

	const reached: (Pos & { layer: number })[] = [];
	const found: { key: string; cells: Pos[]; tone: Ink; done: number }[] = [];
	const seen = new Set<string>();
	let offset = 0;
	for (let y = 0; y < H; y++)
		for (let x = 0; x < W; x++) {
			if (seen.has(`${x},${y}`)) continue;
			const letter = plan[y][x];
			const queue = [{ x, y, layer: 0 }];
			seen.add(`${x},${y}`);
			let deepest = 0;
			for (let i = 0; i < queue.length; i++) {
				const c = queue[i];
				deepest = c.layer;
				reached.push({ x: c.x, y: c.y, layer: offset + c.layer });
				for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
					const n = { x: c.x + dx, y: c.y + dy, layer: c.layer + 1 };
					if (plan[n.y]?.[n.x] !== letter || seen.has(`${n.x},${n.y}`)) continue;
					seen.add(`${n.x},${n.y}`);
					queue.push(n);
				}
			}
			found.push({ key: `${letter}${x},${y}`, cells: queue, tone: INKS[letter], done: offset + deepest + 1 });
			offset += deepest + 1 + TRACE;
		}
	const PERIOD = 400 + offset * LAYER + 1500;
	const clock = new Clock({ still: PERIOD - 800 });

	const t = $derived(loop(clock.now, PERIOD).t);
	const layer = $derived((t - 400) / LAYER);
	const regions: FloodRegion[] = $derived(
		found.filter((r) => layer > r.done).map((r) => ({ key: r.key, cells: r.cells, tone: r.tone, progress: (layer - r.done) / (TRACE - 0.5) }))
	);
</script>

<div class="tube" style={crt(t, PERIOD)}>
	<Flood label="plots flooded one by one and traced" cols={W} rows={H} {reached} {layer} {regions} frontierProps={{ width: 2 }} />
</div>

<style>
	.tube {
		width: 100%;
	}
</style>

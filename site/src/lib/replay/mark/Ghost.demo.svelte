<script lang="ts">
	import Grid2D from '../space/Grid2D.svelte';
	import { Clock } from './clock.svelte';
	import Fill from './Fill.svelte';
	import Ghost from './Ghost.svelte';
	import { keyframes } from '../timeline/keyframes';

	// A tick by tick simulation (gliders in a game of life): each tick the old cells linger as an
	// afterglow while the new ones light, so the motion reads even when stepped slowly.
	const W = 26;
	const H = 14;
	const TICK = 480;
	const clock = new Clock({ still: TICK * 3 + 200 });

	const seed = new Set<string>();
	const glider = (ox: number, oy: number) =>
		[
			[1, 0],
			[2, 1],
			[0, 2],
			[1, 2],
			[2, 2]
		].forEach(([x, y]) => seed.add(`${ox + x},${oy + y}`));
	glider(1, 1);
	glider(9, 3);
	glider(16, 0);
	glider(4, 8);

	function tick(cells: Set<string>): Set<string> {
		const counts = new Map<string, number>();
		for (const k of cells) {
			const [x, y] = k.split(',').map(Number);
			for (let dy = -1; dy <= 1; dy++)
				for (let dx = -1; dx <= 1; dx++) {
					if (!dx && !dy) continue;
					const n = `${(x + dx + W) % W},${(y + dy + H) % H}`;
					counts.set(n, (counts.get(n) ?? 0) + 1);
				}
		}
		const out = new Set<string>();
		for (const [k, n] of counts) if (n === 3 || (n === 2 && cells.has(k))) out.add(k);
		return out;
	}
	const states = keyframes(Array.from({ length: 104 }), seed, (s) => tick(s), { every: 16 });
	const cellsOf = (s: Set<string>) => [...s].map((k) => ({ x: Number(k.split(',')[0]), y: Number(k.split(',')[1]) }));

	const now = $derived(clock.now);
	const n = $derived(Math.floor(now / TICK) % 104);
	const current = $derived(cellsOf(states.at(n - 1)));
	const before = $derived.by(() => {
		const prev = states.at(n - 2);
		const cur = states.at(n - 1);
		return cellsOf(new Set([...prev].filter((k) => !cur.has(k))));
	});
</script>

<Grid2D cols={W} rows={H} wrap label="Gliders leaving an afterglow">
	<Ghost cells={before} t={(now % TICK) / TICK} tone="cool" />
	<Fill cells={current} tone="ice" />
</Grid2D>

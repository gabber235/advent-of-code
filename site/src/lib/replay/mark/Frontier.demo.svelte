<script lang="ts">
	import Grid2D from '../space/Grid2D.svelte';
	import { Clock } from './clock.svelte';
	import { crt, loop } from './demo';
	import Fill from './Fill.svelte';
	import Frontier from './Frontier.svelte';
	import { bfs, maze } from './maze';
	import Path from './Path.svelte';

	// A breadth first search spreading through a walled map like a scan line striking phosphor: the edge
	// flares as it advances, what it covered dims behind it, then the route back lights up.
	const W = 44;
	const H = 24;
	const PERIOD = 9000;
	const clock = new Clock({ still: PERIOD - 800 });
	const m = maze(W, H, 3);
	const start = { x: 1, y: 1 };
	const search = bfs(m, start);
	const goal = search.order.at(-1)!;
	const route = search.pathTo(goal);
	const walls = [...m.wall].flatMap((v, i) => (v ? [{ x: i % W, y: Math.floor(i / W) }] : []));
	const SPREAD = 5200;

	const t = $derived(loop(clock.now, PERIOD).t);
	const layer = $derived(((t - 300) / SPREAD) * (goal.layer + 4));
	const progress = $derived(Math.max(0, Math.min(1, (t - 300 - SPREAD - 200) / 1400)));
</script>

<div class="tube" style={crt(t, PERIOD)}>
	<Grid2D cols={W} rows={H} label="A search spreading through a walled map">
		<Fill cells={walls} tone="line" />
		<Frontier cells={search.order} {layer} width={4} />
		{#if progress > 0}<Path points={route} {progress} tone="warm" width={0.35} />{/if}
	</Grid2D>
</div>

<style>
	.tube {
		width: 100%;
	}
</style>

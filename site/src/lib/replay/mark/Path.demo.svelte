<script lang="ts">
	import Grid2D from '../space/Grid2D.svelte';
	import Cursor from './Cursor.svelte';
	import { Clock } from './clock.svelte';
	import { crt, loop } from './demo';
	import Fill from './Fill.svelte';
	import { bfs, maze } from './maze';
	import Path from './Path.svelte';

	// A route plotted through a maze by a beam, corner to corner, the head bright where it is drawing.
	const W = 26;
	const H = 15;
	const PERIOD = 6500;
	const clock = new Clock({ still: PERIOD - 800 });
	const m = maze(W, H, 11);
	const start = { x: 0, y: 0 };
	const search = bfs(m, start);
	const goal = search.order.reduce((a, b) => (b.x + b.y > a.x + a.y ? b : a));
	const route = search.pathTo(goal);
	const walls = [...m.wall].flatMap((v, i) => (v ? [{ x: i % W, y: Math.floor(i / W) }] : []));

	const t = $derived(loop(clock.now, PERIOD).t);
	const progress = $derived(Math.max(0, Math.min(1, (t - 500) / 3800)));
</script>

<div class="tube" style={crt(t, PERIOD)}>
	<Grid2D cols={W} rows={H} label="A route drawn through a maze">
		<Fill cells={walls} tone="line" />
		<Path points={route} {progress} tone="warm" />
		{#if progress >= 1}<Cursor at={goal} tone="warm" />{/if}
	</Grid2D>
</div>

<style>
	.tube {
		width: 100%;
	}
</style>

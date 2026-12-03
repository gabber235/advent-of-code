<script lang="ts">
	import { Clock } from '../mark/clock.svelte';
	import { crt, loop } from '../mark/demo';
	import { bfs, maze } from '../mark/maze';
	import Search from './Search.svelte';

	// A made up walled map: the search spreads from the corner, the route back to it lights up, the cursor
	// settles on the goal.
	const W = 36;
	const H = 20;
	const PERIOD = 9000;
	const SPREAD = 5000;
	const clock = new Clock({ still: PERIOD - 800 });
	const m = maze(W, H, 5);
	const search = bfs(m, { x: 0, y: 0 });
	const goal = search.order.at(-1)!;
	const route = search.pathTo(goal);
	const walls = [...m.wall].flatMap((v, i) => (v ? [{ x: i % W, y: Math.floor(i / W) }] : []));

	const t = $derived(loop(clock.now, PERIOD).t);
	const layer = $derived(((t - 300) / SPREAD) * (goal.layer + 3));
	const progress = $derived(Math.max(0, Math.min(1, (t - 300 - SPREAD - 200) / 1400)));
</script>

<div class="tube" style={crt(t, PERIOD)}>
	<Search
		label="a search spreading through a walled map"
		cols={W}
		rows={H}
		{walls}
		reached={search.order}
		{layer}
		{route}
		{progress}
		head={progress >= 1 ? goal : null}
		frontierProps={{ width: 4 }}
		counterProps={{ digits: 3 }}
	/>
</div>

<style>
	.tube {
		width: 100%;
	}
</style>

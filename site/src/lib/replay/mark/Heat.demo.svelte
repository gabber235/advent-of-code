<script lang="ts">
	import Grid2D from '../space/Grid2D.svelte';
	import Agent from './Agent.svelte';
	import { Clock } from './clock.svelte';
	import { crt, loop } from './demo';
	import Heat from './Heat.svelte';
	import { seeded } from './particles';

	// A guard pacing a yard; every tile warms each time it is crossed, so worn paths glow hot.
	const W = 32;
	const H = 18;
	const PERIOD = 10000;
	const STEP = 70;
	const clock = new Clock({ still: PERIOD - 600 });

	const rand = seeded(5);
	const walk = [{ x: 16, y: 9 }];
	const dirs = [
		[1, 0],
		[0, 1],
		[-1, 0],
		[0, -1]
	];
	let d = 0;
	for (let i = 1; i < (PERIOD - 800) / STEP; i++) {
		const r = rand();
		if (r < 0.18) d = (d + 1) % 4;
		else if (r < 0.3) d = (d + 3) % 4;
		const prev = walk[i - 1];
		let next = { x: prev.x + dirs[d][0], y: prev.y + dirs[d][1] };
		if (next.x < 1 || next.y < 1 || next.x > W - 2 || next.y > H - 2) {
			d = (d + 2) % 4;
			next = { x: prev.x + dirs[d][0], y: prev.y + dirs[d][1] };
		}
		walk.push(next);
	}

	const t = $derived(loop(clock.now, PERIOD).t);
	const index = $derived(Math.min(walk.length - 1, Math.floor(t / STEP)));
	const heat = $derived.by(() => {
		const counts = new Map<number, number>();
		for (let i = 0; i <= index; i++) counts.set(walk[i].y * W + walk[i].x, (counts.get(walk[i].y * W + walk[i].x) ?? 0) + 1);
		return [...counts].map(([k, value]) => ({ x: k % W, y: Math.floor(k / W), value }));
	});
</script>

<div class="tube" style={crt(t, PERIOD)}>
	<Grid2D cols={W} rows={H} label="Tiles warming as a guard crosses them">
		<Heat cells={heat} min={1} max={3} />
		<Agent from={walk[index]} to={walk[Math.min(walk.length - 1, index + 1)]} t={(t % STEP) / STEP} mode="step" tone="text" trailLength={0} />
	</Grid2D>
</div>

<style>
	.tube {
		width: 100%;
	}
</style>

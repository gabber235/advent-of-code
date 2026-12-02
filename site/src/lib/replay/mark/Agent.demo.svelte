<script lang="ts">
	import Grid2D from '../space/Grid2D.svelte';
	import Agent from './Agent.svelte';
	import { Clock } from './clock.svelte';
	import { elf } from './elf';

	// A wrapping board: an elf hops along a row and walks off the right edge back in on the left, while
	// a robot ticks round a loop one snap at a time, its trail glowing behind it.
	const W = 14;
	const H = 7;
	const clock = new Clock({ still: 1000 });

	const HOP = 420;
	const TICK = 260;
	const robotLoop: { x: number; y: number }[] = [];
	for (let x = 2; x < 11; x++) robotLoop.push({ x, y: 1 });
	for (let y = 2; y < 6; y++) robotLoop.push({ x: 10, y });
	for (let x = 9; x > 1; x--) robotLoop.push({ x, y: 5 });
	for (let y = 4; y > 1; y--) robotLoop.push({ x: 2, y });

	const now = $derived(clock.now);
	const e = $derived(Math.floor(now / HOP));
	const elfAt = (i: number) => ({ x: (i + 9) % W, y: 3 });
	const elfTrail = $derived(Array.from({ length: 6 }, (_, k) => elfAt(e - 5 + k)));

	const r = $derived(Math.floor(now / TICK));
	const robotAt = (i: number) => robotLoop[((i % robotLoop.length) + robotLoop.length) % robotLoop.length];
	const robotTrail = $derived(Array.from({ length: 11 }, (_, k) => robotAt(r - 10 + k)));
</script>

<Grid2D cols={W} rows={H} wrap label="An elf hopping across a wrapping edge and a robot on a loop">
	<Agent from={robotAt(r)} to={robotAt(r + 1)} t={(now % TICK) / TICK} mode="step" tone="warm" trail={robotTrail} trailLength={10} />
	<Agent from={elfAt(e)} to={elfAt(e + 1)} t={(now % HOP) / HOP} sprite={elf} trail={elfTrail} trailLength={5} trailTone="cool" hop={0.45} />
</Grid2D>

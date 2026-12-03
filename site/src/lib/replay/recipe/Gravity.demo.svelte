<script lang="ts">
	import { Clock } from '../mark/clock.svelte';
	import { crt, loop } from '../mark/demo';
	import { seeded } from '../mark/particles';
	import type { Pos } from '../space/space';
	import Gravity, { type Falling } from './Gravity.svelte';

	// Made up blocks let go over random columns, each dropping onto whatever is below it; a few fall at
	// once. The ground is uneven, so the piles start at different heights.
	const W = 16;
	const H = 10;
	const DROPS = 34;
	const EVERY = 200;
	const rand = seeded(7);
	const floor = Array.from({ length: W }, (_, x) => H - 1 - (x % 5 === 2 ? 2 : x % 3 === 0 ? 1 : 0));
	const walls: Pos[] = floor.flatMap((top, x) => Array.from({ length: H - top }, (_, i) => ({ x, y: top + i })));
	const top = [...floor];
	const drops = Array.from({ length: DROPS }, (_, i) => {
		const x = Math.floor(rand() * W);
		const to = { x, y: Math.max(1, top[x] - 1) };
		top[x] = to.y;
		// A longer drop takes longer, as a free fall does (time grows with the root of the height).
		return { key: i, from: { x, y: 0 }, to, start: 400 + i * EVERY, ms: 260 + 120 * Math.sqrt(to.y) };
	});
	const PERIOD = 400 + DROPS * EVERY + 1800;
	const clock = new Clock({ still: PERIOD - 700 });

	const t = $derived(loop(clock.now, PERIOD).t);
	const falling: Falling[] = $derived(
		drops.filter((d) => t >= d.start && t < d.start + d.ms).map((d) => ({ key: d.key, from: d.from, to: d.to, t: (t - d.start) / d.ms }))
	);
	const settled = $derived(drops.filter((d) => t >= d.start + d.ms).map((d) => d.to));
</script>

<div class="tube" style={crt(t, PERIOD)}>
	<Gravity label="blocks dropping onto uneven ground" cols={W} rows={H} {walls} {settled} {falling} />
</div>

<style>
	.tube {
		width: 100%;
	}
</style>

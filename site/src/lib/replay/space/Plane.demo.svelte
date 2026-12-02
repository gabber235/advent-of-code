<script lang="ts">
	import { Clock } from '../mark/clock.svelte';
	import { crt, loop } from '../mark/demo';
	import { stagger } from '../motion/motion';
	import Crossing from './Crossing.svelte';
	import Dot from './Dot.svelte';
	import Line from './Line.svelte';
	import Plane from './Plane.svelte';
	import Polygon from './Polygon.svelte';
	import { segmentIntersection } from './plane';

	// A vector screen plotting geometry: a polygon traced and scanned in, its corners struck, two
	// lines drawn across, and a flare where they meet.
	const PERIOD = 8000;
	const clock = new Clock({ still: PERIOD - 1200 });

	const poly = [
		{ x: 10, y: 8 },
		{ x: 44, y: 4 },
		{ x: 58, y: 22 },
		{ x: 40, y: 38 },
		{ x: 14, y: 30 }
	];
	const a = { from: { x: 2, y: 40 }, to: { x: 66, y: 6 } };
	const b = { from: { x: 6, y: 2 }, to: { x: 62, y: 44 } };
	const hit = segmentIntersection(a.from, a.to, b.from, b.to)!;

	const t = $derived(loop(clock.now, PERIOD).t);
	const span = (start: number, ms: number) => Math.max(0, Math.min(1, (t - start) / ms));
</script>

<div class="tube" style={crt(t, PERIOD)}>
	<Plane fit={[...poly, a.from, a.to, b.from, b.to]} aspect={1.6} label="A polygon, two lines and where they cross">
		<Polygon points={poly} progress={span(400, 1800)} tone="cool" />
		{#each poly as p, i (i)}
			{@const start = 2300 + stagger(i, 90)}
			{#if t > start}<Dot at={p} t={span(start, 500)} tone="ice" />{/if}
		{/each}
		<Line from={a.from} to={a.to} progress={span(3000, 900)} tone="mid" dashed />
		<Line from={b.from} to={b.to} progress={span(3700, 900)} tone="mid" dashed />
		{#if t > 4650}<Crossing at={hit} t={span(4650, 900)} tone="warm" />{/if}
	</Plane>
</div>

<style>
	.tube {
		width: 100%;
	}
</style>

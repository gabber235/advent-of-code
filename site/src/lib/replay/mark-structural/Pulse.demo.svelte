<script lang="ts">
	import Pulse from './Pulse.svelte';
	import { travel } from '../space/structural-motion';
	import { Beat } from '../space/structural-demo.svelte';

	// Sparks running down a wire with a bend, one after another, between two posts.
	const wire = [
		{ x: 16, y: 62 },
		{ x: 120, y: 62 },
		{ x: 170, y: 22 },
		{ x: 284, y: 22 }
	];
	const beat = new Beat(60, 30);
</script>

<svg width="100%" height="84" viewBox="0 0 300 84" role="img" aria-label="a signal running along a wire">
	<polyline points={wire.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke="var(--line)" stroke-width="2" />
	{#each [wire[0], wire.at(-1)!] as p, i (i)}
		<rect x={p.x - 4} y={p.y - 4} width="8" height="8" fill="var(--bg)" stroke="var(--dim)" shape-rendering="crispEdges" />
	{/each}
	<Pulse path={wire} t={travel(beat.i / 30)} size={6} />
	<Pulse path={wire} t={travel((beat.i - 25) / 30)} tone="mid" size={6} />
</svg>

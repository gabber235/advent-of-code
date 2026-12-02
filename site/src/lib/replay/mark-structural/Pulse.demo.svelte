<script lang="ts">
	import Pulse from './Pulse.svelte';
	import { travel } from '../space/structural-motion';
	import { Beat } from '../space/structural-demo.svelte';

	// Sparks running down a wire with a bend, one after another.
	const wire = [
		{ x: 10, y: 40 },
		{ x: 120, y: 40 },
		{ x: 160, y: 10 },
		{ x: 290, y: 10 }
	];
	const beat = new Beat(60, 30);
</script>

<svg width="100%" height="56" viewBox="0 0 300 56" role="img" aria-label="a signal running along a wire">
	<polyline points={wire.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke="var(--line)" stroke-width="1.5" />
	<Pulse path={wire} t={travel(beat.i / 30)} />
	<Pulse path={wire} t={travel((beat.i - 25) / 30)} tone="mid" />
</svg>

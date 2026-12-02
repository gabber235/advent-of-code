<script lang="ts">
	import Span from './Span.svelte';
	import { Beat } from '../space/structural-demo.svelte';

	// One span's life: drawn by the beam, lit, then switched off.
	const beat = new Beat(40, 50);
	const draw = $derived(Math.min(1, beat.i / 12));
	const off = $derived(Math.max(0, (beat.i - 28) / 10));
</script>

<svg width="100%" height="64" viewBox="0 0 300 64" role="img" aria-label="interval bars">
	<Span x={20} y={8} width={260} draw={beat.i < 28 ? draw : 1} off={Math.min(1, off)} label="10..42" />
	<Span x={60} y={34} width={120} tone="warm" glow={beat.i > 14 && beat.i < 24 ? 1 - Math.abs(beat.i - 19) / 5 : 0} label="weld" />
	<Span x={210} y={34} width={1} tone="ice" />
</svg>

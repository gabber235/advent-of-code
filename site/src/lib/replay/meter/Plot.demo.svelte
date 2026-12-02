<script lang="ts">
	import Plot from './Plot.svelte';
	import Sparkline from './Sparkline.svelte';
	import { Beat } from '../space/structural-demo.svelte';

	// A queue length over time: it climbs, then a burst doubles the range.
	const series = [3, 5, 4, 8, 7, 9, 12, 10, 14, 30, 26, 22, 25, 18, 16];
	const beat = new Beat(series.length + 2, 600);
	const shown = $derived(series.slice(0, Math.min(series.length, beat.i + 1)));
</script>

<Plot values={shown} label="queue" />
<p class="line">frontier <Sparkline values={shown} /> nodes</p>

<style>
	.line {
		margin: 8px 0 0;
		color: var(--dim);
		text-shadow: none;
	}
</style>

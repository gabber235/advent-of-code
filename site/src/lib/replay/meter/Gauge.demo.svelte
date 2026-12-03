<script lang="ts">
	import Gauge from './Gauge.svelte';
	import { Beat } from '../space/structural-demo.svelte';

	const values = [12, 80, 64, 131, 20, 98];
	const beat = new Beat(values.length, 1200);
</script>

<div class="row">
	<Gauge value={values[beat.i]} max={140} warn={110} label="pressure" />
	<Gauge value={values[(beat.i + 2) % values.length] * 1e9} max={1.4e11} label="flow" />
</div>

<style>
	.row {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 12px;
	}
</style>

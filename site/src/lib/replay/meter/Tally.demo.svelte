<script lang="ts">
	import Tally from './Tally.svelte';
	import { Beat } from '../space/structural-demo.svelte';

	const beat = new Beat(14, 600);
</script>

<div class="col">
	<Tally label="zeros" count={beat.i} />
	<Tally label="stars" kind="stars" max={2} count={Math.min(2, Math.floor(beat.i / 5))} />
</div>

<style>
	.col {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
</style>

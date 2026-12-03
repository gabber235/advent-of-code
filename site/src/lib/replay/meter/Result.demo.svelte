<script lang="ts">
	import Result from './Result.svelte';
	import { Beat } from '../space/structural-demo.svelte';

	const running = [0, 13, 13, 140, 152, 3068, 3071];
	const beat = new Beat(running.length + 2, 900);
	const at = $derived(Math.min(beat.i, running.length - 1));
</script>

<div class="col">
	<Result label="example" value={running[at]} mine={false} final={at === running.length - 1} />
	<Result label="mine" value={running[at] * 977} mine={true} final={at === running.length - 1} />
</div>

<style>
	.col {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
</style>

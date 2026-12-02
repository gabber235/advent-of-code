<script lang="ts">
	import Counter from './Counter.svelte';
	import { hide } from '../timeline/redact';
	import { Beat } from '../space/structural-demo.svelte';

	const small = [7, 8, 9, 10, 11, 12, 9, 19, 20];
	const big = [1000, 2_345_678, 2_345_901, 17_000_000, 404, 9_999_999];
	const a = new Beat(small.length, 700);
	const b = new Beat(big.length, 1300);
</script>

<div class="meters">
	<Counter label="steps" value={small[a.i]} digits={3} />
	<Counter label="sum" value={big[b.i]} tone="warm" />
	<Counter label="mine" value={hide(big[b.i], true)} digits={6} />
</div>

<style>
	.meters {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
</style>

<script lang="ts">
	import Grow from './Grow.svelte';
	import { Beat } from '../space/structural-demo.svelte';

	// A row of words that gains and loses one, and a list that gains and loses rows: each box glides
	// to its new size, so the frame and the line after it move smoothly instead of jumping.
	const words = ['north', 'north east', 'north east south', 'north east south west', 'north east', 'north'];
	const beat = new Beat(words.length, 900);
	const rows = $derived(1 + (beat.i % 4));
</script>

<div class="demo">
	<div class="line">
		<span class="tag">route</span>
		<span class="frame"><Grow anchor="start"><span class="words">{words[beat.i]}</span></Grow></span>
		<span class="tag">end</span>
	</div>
	<div class="list">
		<Grow axis="height" block>
			{#each { length: rows } as _, i (i)}
				<div class="row">row {i + 1}</div>
			{/each}
		</Grow>
	</div>
	<div class="tag">after the list</div>
</div>

<style>
	.demo {
		display: flex;
		flex-direction: column;
		gap: 10px;
		width: min(100%, 320px);
		font-family: var(--pixel);
	}
	.line {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.tag {
		color: var(--dim);
		font-size: 16px;
		text-shadow: none;
	}
	.frame {
		display: inline-flex;
		padding: 2px 8px;
		border: 1px solid var(--cool-mid);
		max-width: 100%;
	}
	.words {
		color: var(--cool-a);
		font-size: 20px;
		white-space: nowrap;
	}
	.list {
		border: 1px solid var(--line);
		padding: 4px 8px;
	}
	.row {
		color: var(--cool-b);
		font-size: 18px;
		line-height: 24px;
	}
</style>

<script lang="ts">
	import Tally from './Tally.svelte';
	import { Beat } from '../space/structural-demo.svelte';

	// An elf's tally sheet: presents counted by what they are, each kind at its own pace, and a star
	// for every five boxes.
	const beat = new Beat(21, 500);
	const rows = $derived([
		{ label: 'boxes', count: beat.i },
		{ label: 'bows', count: Math.floor(beat.i * 0.7) },
		{ label: 'tags', count: Math.floor(beat.i / 2) }
	]);
</script>

<div class="sheet">
	{#each rows as row (row.label)}
		<Tally label={row.label} count={row.count} scale={1.5} />
	{/each}
	<Tally label="stars" kind="stars" max={4} count={Math.floor(beat.i / 5)} scale={1.5} />
</div>

<style>
	.sheet {
		justify-self: stretch;
		display: flex;
		flex-direction: column;
		gap: 18px;
		padding: 0 8px;
	}
	/* Labels in one column, so every row starts its count at the same place. */
	.sheet :global(.label) {
		min-width: 3.5em;
	}
</style>

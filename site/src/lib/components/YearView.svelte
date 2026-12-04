<script lang="ts">
	import type { Year } from '#lib/server/results.js';
	import Comic from './Comic.svelte';
	import Stage, { type View } from './Stage.svelte';
	import YearTotals from './YearTotals.svelte';

	let { year }: { year: Year } = $props();

	// The comic page tells the year's story panel by panel; the totals sit below it.
	const views: View[] = [{ id: 'totals', label: 'totals', body: totals }];
</script>

<svelte:head>
	<title>Advent of Code {year.year} · gabber235</title>
</svelte:head>

<div class="year">
<h1 class="heading"><span class="dim">$</span> cal <span class="gt-cool">{year.year}</span><span class="cursor">_</span></h1>

<Comic year={year.year} days={year.days} />

<Stage class="grow" {views} />
</div>

{#snippet totals()}
	<YearTotals year={year.year} days={year.days} />
{/snippet}

<style>
	.year {
		flex: 1 0 auto;
		display: flex;
		flex-direction: column;
		gap: 20px;
	}
	.heading {
		font-size: 2.2rem;
		font-weight: 400;
		margin: 0 0 8px;
	}
	.cursor {
		animation: blink 1s steps(1) infinite;
	}
	@keyframes blink {
		50% {
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.cursor {
			animation: none;
		}
	}
	/* The totals take the rest of the window, so a short year has no empty floor. */
	.year :global(.grow) {
		flex: 1 0 auto;
		display: flex;
		flex-direction: column;
	}
</style>

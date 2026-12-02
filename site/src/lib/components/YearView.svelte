<script lang="ts">
	import type { Year } from '#lib/server/results.js';
	import { formatDuration } from '#lib/format.js';
	import Calendar from './Calendar.svelte';
	import Panel from './Panel.svelte';

	let { year }: { year: Year } = $props();
	const stars = $derived(year.days.reduce((sum, d) => sum + d.stars, 0));
	const timed = $derived(year.days.filter((d) => d.totalNs !== null));
	const total = $derived(timed.reduce((sum, d) => sum + (d.totalNs ?? 0), 0));
</script>

<svelte:head>
	<title>Advent of Code {year.year} · gabber235</title>
</svelte:head>

<div class="year">
<h1 class="heading"><span class="dim">$</span> cal <span class="gt-cool">{year.year}</span><span class="cursor">_</span></h1>

<Panel title="calendar" icon="tree">
	<Calendar year={year.year} days={year.days} />
</Panel>

<Panel title="totals" icon="clock" tone="warm">
	<p class="totals">
		<span><span class="gt-warm">{stars}</span> <span class="dim">of {year.days.length * 2} stars</span></span>
		{#if timed.length}<span><span class="gt-warm">{formatDuration(total)}</span> <span class="dim">for {timed.length} fully timed days</span></span>{/if}
	</p>
</Panel>
</div>

<style>
	.year {
		max-width: 960px;
		display: flex;
		flex-direction: column;
		gap: 28px;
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
	.totals {
		display: flex;
		flex-wrap: wrap;
		gap: 8px 32px;
		margin: 0;
		font-size: 1.3rem;
	}
</style>

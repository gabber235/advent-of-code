<script lang="ts">
	import { browser } from '$app/environment';
	import { page } from '$app/state';
	import Panel from '#lib/components/Panel.svelte';
	import AsciiBeat from '#lib/replay/surface/AsciiBeat.svelte';
	import { story } from '#lib/story.js';

	// Every story beat on its own, playing and as its still, so makers and critics can watch one at any
	// width. `?year=2026&day=1` shows just that beat. The query is read in the browser, so this one page
	// prerenders whether or not any beat exists yet.
	const years = Object.keys(import.meta.glob('/src/extras/*/story/*.ts'))
		.map((path) => Number(path.split('/')[3]))
		.filter((y, i, all) => all.indexOf(y) === i);
	const query = $derived(browser ? page.url.searchParams : new URLSearchParams());
	const shown = $derived(
		years
			.filter((y) => !query.get('year') || String(y) === query.get('year'))
			.flatMap((year) => story(year).map((b) => ({ year, ...b })))
			.filter((b) => !query.get('day') || String(b.day) === query.get('day'))
	);
</script>

<svelte:head><title>Story beats</title></svelte:head>

<h1 class="gt-cool">story beats</h1>
{#if shown.length === 0}
	<p class="dim">No story beat matches.</p>
{/if}
{#each shown as { year, day, beat } (`${year}/${day}`)}
	<section class="beat">
		<Panel title="{year} day {day}"><AsciiBeat {beat} label="{year} day {day}, playing" /></Panel>
		<Panel title="still"><AsciiBeat {beat} playing={false} label="{year} day {day}, still" /></Panel>
	</section>
{/each}

<style>
	h1 {
		font-family: var(--pixel);
		font-weight: 400;
		font-size: 2rem;
		margin: 8px 0 20px;
	}
	.beat {
		display: flex;
		flex-direction: column;
		gap: 20px;
		margin-bottom: 32px;
	}
</style>

<script lang="ts">
	import type { Year } from '#lib/server/results.js';
	import Doors from './Doors.svelte';
	import { story } from '#lib/story.js';
	import Panel from './Panel.svelte';
	import Stage, { type View } from './Stage.svelte';
	import StoryPanel from './StoryPanel.svelte';
	import YearTotals from './YearTotals.svelte';

	let { year }: { year: Year } = $props();

	// The story of the year leads once it has a beat; the totals are a tab beside it.
	const beats = $derived(story(year.year));
	const views: View[] = $derived([
		...(beats.length ? [{ id: 'story', label: 'story', body: storyView }] : []),
		{ id: 'totals', label: 'totals', body: totals }
	]);
</script>

<svelte:head>
	<title>Advent of Code {year.year} · gabber235</title>
</svelte:head>

<div class="year">
<h1 class="heading"><span class="dim">$</span> cal <span class="gt-cool">{year.year}</span><span class="cursor">_</span></h1>

<Panel title="calendar" icon="tree" class="calendar">
	<Doors year={year.year} days={year.days} />
</Panel>

<Stage class="grow" {views} />
</div>

{#snippet storyView()}
	<StoryPanel year={year.year} {beats} />
{/snippet}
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
	/* Head room, so a door swinging toward the viewer stays clear of the panel's title and border. */
	.year :global(.calendar) {
		padding-top: 34px;
	}
	/* The totals take the rest of the window, so a short year has no empty floor. */
	.year :global(.grow) {
		flex: 1 0 auto;
		display: flex;
		flex-direction: column;
	}
</style>

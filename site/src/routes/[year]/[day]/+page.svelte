<script lang="ts">
	import Bench from '#lib/components/Bench.svelte';
	import Calendar from '#lib/components/Calendar.svelte';
	import Code from '#lib/components/Code.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import Panel from '#lib/components/Panel.svelte';
	import Phases from '#lib/components/Phases.svelte';
	import { origin } from '#lib/site.js';
	import { formatDuration } from '#lib/format.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const day = $derived(data.day);
	const summary = $derived(data.year.days[day.day - 1]);
	const padded = $derived(String(day.day).padStart(2, '0'));
	const withSections = $derived(
		day.solutions.filter((s) => s.versions.at(-1)!.parts.some((p) => p.status === 'timed' && p.sections?.length))
	);
	const benchedAt = $derived(new Date(day.run.at).toISOString().slice(0, 10));
	const pageTitle = $derived(`Day ${day.day} (${day.year}) · Advent of Code · gabber235`);
	const description = $derived(
		[
			`${summary.stars} of 2 stars in ${day.solutions.map((s) => s.language).join(' and ')}`,
			summary.totalNs === null ? null : `both parts in ${formatDuration(summary.totalNs)}`
		]
			.filter(Boolean)
			.join(', ')
	);
</script>

<svelte:head>
	<title>{pageTitle}</title>
	<meta name="description" content={description} />
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="aoc.gabber235.dev" />
	<meta property="og:title" content="Day {day.day} · Advent of Code {day.year}" />
	<meta property="og:description" content={description} />
	<meta property="og:url" content="{origin}/{day.year}/{day.day}" />
	<meta property="og:image" content="{origin}/og/{day.year}/{day.day}.png" />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="theme-color" content="#7dffa8" />
</svelte:head>

<p class="crumbs"><a href="/{day.year}"><span class="gt-cool">aoc</span> <span class="dim">›</span> {day.year}</a> <span class="dim">›</span> <span class="gt-warm">day {padded}</span><span class="cursor">_</span></p>

<Calendar year={day.year} days={data.year.days} current={day.day} />

<header class="title">
	<span class="big gt-cool">{padded}</span>
	<div>
		<p class="stars">
			{#each { length: 2 } as _, i (i)}
				<span class:unlit={i >= summary.stars}><Icon name="star" size={20} tone="warm" /></span>
			{/each}
		</p>
		<h1>Day {day.day}</h1>
		<p class="meta dim">
			{day.solutions.map((s) => s.language).join(' · ')} ·
			<a href="https://adventofcode.com/{day.year}/day/{day.day}">puzzle ↗</a>
		</p>
	</div>
</header>

{#each day.solutions as solution (solution.id)}
	<Panel title={day.solutions.length > 1 ? `bench · ${solution.language}` : 'bench'} icon="clock" tone="red">
		<Bench {solution} />
	</Panel>
{/each}

{#each withSections as solution (solution.id)}
	<Panel title="phases" icon="bolt">
		<Phases parts={solution.versions.at(-1)!.parts} />
	</Panel>
{/each}

{#each day.solutions as solution (solution.id)}
	<Panel title={day.solutions.length > 1 ? `code · ${solution.language}` : 'code'} icon="gift" tone="warm">
		<Code versions={solution.versions} language={solution.language} />
	</Panel>
{/each}

<p class="run dim">benchmarked {benchedAt} on {day.run.runtime} · median of many runs after warmup</p>

<style>
	.crumbs {
		margin: 0 0 12px;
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
	.title {
		display: flex;
		align-items: center;
		gap: 20px;
		margin: 24px 0 8px;
	}
	.big {
		font-size: 7rem;
		line-height: 0.8;
	}
	.stars {
		display: flex;
		gap: 6px;
		margin: 0;
	}
	.unlit {
		opacity: 0.2;
		filter: grayscale(1);
	}
	h1 {
		margin: 4px 0 0;
		font-size: 2rem;
		font-weight: 400;
	}
	.meta {
		margin: 0;
	}
	.run {
		margin-top: 24px;
		font-size: 0.85rem;
	}
</style>

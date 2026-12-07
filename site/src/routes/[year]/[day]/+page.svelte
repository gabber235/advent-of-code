<script lang="ts">
	import BenchLab from '#lib/components/BenchLab.svelte';
	import LanguageMark from '#lib/components/LanguageMark.svelte';
	import Code from '#lib/components/Code.svelte';
	import Emblem from '#lib/components/Emblem.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import Panel from '#lib/components/Panel.svelte';
	import Picker from '#lib/components/Picker.svelte';
	import Stage, { type View } from '#lib/components/Stage.svelte';
	import { fastestVersion } from '#lib/bench.js';
	import { origin } from '#lib/site.js';
	import { formatDuration } from '#lib/format.js';
	import { extras } from '#lib/extras.js';
	import { CodeLink, linksReplay, pageDeepLink } from '#lib/replay/index.js';
	import { shortcuts } from '#lib/keys.svelte.js';
	import { goto } from '$app/navigation';
	import type { PageProps } from './$types';

	/**
	 * A day: the code always on one side, and beside it an area that swaps between the replay and the
	 * bench. On a phone the swap area sits pinned above the code.
	 */
	let { data }: PageProps = $props();
	const day = $derived(data.day);
	const summary = $derived(data.year.days[day.day - 1]);

	// Choices are kept per day, so moving to another day starts on its newest version again.
	const key = $derived(`${day.year}/${day.day}`);
	let chosenSolution = $state<Record<string, string>>({});
	let chosen = $state<Record<string, number>>({});
	const solution = $derived(day.solutions.find((s) => s.id === chosenSolution[key]) ?? day.solutions[0]);
	// Opens on the version a deep link names (`?version=N`), else the fastest, until the reader picks
	// another. The link is read once mounted, so the prerendered page and the first client render agree.
	let linkedVersion = $state<number | null>(null);
	$effect(() => {
		void key;
		const v = pageDeepLink().version;
		linkedVersion = v !== null && solution.versions.some((s) => s.version === v) ? v : null;
	});
	const versionNumber = $derived(chosen[`${key}/${solution.id}`] ?? linkedVersion ?? fastestVersion(solution.versions));
	const version = $derived(solution.versions.find((v) => v.version === versionNumber) ?? solution.versions.at(-1)!);

	// The nearest days that have a page, skipping days without results.
	const withPage = $derived(data.year.days.filter((d) => d.languages.length).map((d) => d.day));
	const previous = $derived(withPage.findLast((d) => d < day.day) ?? null);
	const next = $derived(withPage.find((d) => d > day.day) ?? null);

	// The day's extras, when the agents have made them: a replay in the stage, its own unwrap.
	const dayExtras = $derived(extras(day.year, day.day));
	/** Ties the replay to the code panel; a new one per day. */
	const link = $derived.by(() => {
		void key;
		return new CodeLink();
	});
	$effect(() => {
		link.shown = version.version;
		link.onShow = (v) => (chosen = { ...chosen, [`${key}/${solution.id}`]: v });
	});
	// The bench shows first, so the code's secrets wait for the reader; unwrapping the code switches to
	// the replay, which a tab also opens at any time. A replay deep link (`?step`, `?input`, `?version`) opens it at once.
	const views: View[] = $derived([{ id: 'bench', label: 'bench', body: bench }, ...(dayExtras.replay ? [{ id: 'replay', label: 'replay', body: replay }] : [])]);
	let picked = $state<string | null>(null);
	$effect.pre(() => {
		void key;
		picked = linksReplay(pageDeepLink()) && dayExtras.replay ? 'replay' : null;
	});

	/** The code can take the whole width, hiding the stage, for reading long lines. */
	let wide = $state(false);
	let emblemPlaying = $state(false);

	/** Moves the version picker by `step`, wrapping around. */
	function versionBy(step: number) {
		const all = solution.versions.map((v) => v.version);
		const at = all.indexOf(version.version);
		chosen = { ...chosen, [`${key}/${solution.id}`]: all[(at + step + all.length) % all.length] };
	}
	shortcuts(() => [
		{ keys: ['['], label: 'previous day', group: 'day', run: () => goto(`/${day.year}/${previous}`), when: () => previous !== null },
		{ keys: [']'], label: 'next day', group: 'day', run: () => goto(`/${day.year}/${next}`), when: () => next !== null },
		{ keys: ['u'], label: 'up to the year', group: 'day', run: () => goto(`/${day.year}`) },
		{ keys: ['f'], label: 'code full width or back', group: 'day', run: () => (wide = !wide) },
		{ keys: ['Escape'], label: 'code back to its half', group: 'day', run: () => (wide = false), when: () => wide },
		{ keys: ['b'], label: 'bench', group: 'day', run: () => ((picked = 'bench'), (wide = false)) },
		{ keys: ['r'], label: 'replay', group: 'day', run: () => ((picked = 'replay'), (wide = false)), when: () => !!dayExtras.replay },
		{ keys: ['v'], label: 'next version', group: 'day', run: () => versionBy(1), when: () => solution.versions.length > 1 },
		{ keys: ['V'], label: 'previous version', group: 'day', run: () => versionBy(-1), when: () => solution.versions.length > 1 }
	]);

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

{#snippet replay()}
	{#await dayExtras.replay!() then { default: Replay }}
		<Replay {link} />
	{/await}
{/snippet}

{#snippet bench()}
	<BenchLab versions={solution.versions} selected={version.version} measured="benchmarked {day.run.at.slice(0, 10)} on {day.run.runtime}, median of many runs after warm-up" />
{/snippet}

<svelte:head>
	<title>{pageTitle}</title>
	<meta name="description" content={description} />
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="aoc.gabber235.dev" />
	<meta property="og:title" content="Day {day.day} · Advent of Code {day.year}" />
	<meta property="og:description" content={description} />
	<meta property="og:url" content="{origin}/{day.year}/{day.day}" />
	<!-- A day with a scene gets the animated card (site/tools/cards/ records it after the build); X does not animate, so it keeps the still. -->
	{#if dayExtras.scene}
		<meta property="og:image" content="{origin}/og/{day.year}/{day.day}.gif" />
		<meta property="og:image:type" content="image/gif" />
	{:else}
		<meta property="og:image" content="{origin}/og/{day.year}/{day.day}.png" />
	{/if}
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:image" content="{origin}/og/{day.year}/{day.day}.png" />
	<meta name="theme-color" content="#7dffa8" />
</svelte:head>


{#snippet codeAside()}
	<!-- Cut from the left when long, so the file name stays; bdo keeps the slashes in order. -->
	<span class="path dim" title={version.source}><bdo dir="ltr">{version.source}</bdo></span>
	<button class="widen" onclick={() => (wide = !wide)} aria-pressed={wide} aria-label={wide ? 'Show the bench again' : 'Give the code the full width'} title={wide ? 'back (esc)' : 'full width'}>
		<Icon name={wide ? 'shrink' : 'grow'} size={13} tone="warm" />
	</button>
{/snippet}

<div class="day" class:wide>
	<header class="head">
		<nav class="steps" aria-label="Other days">
			{#if previous}<a href="/{day.year}/{previous}" aria-label="Day {previous}">‹</a>{:else}<span class="dim">‹</span>{/if}
			<a class="year dim" href="/{day.year}">{day.year}</a>
			{#if next}<a href="/{day.year}/{next}" aria-label="Day {next}">›</a>{:else}<span class="dim">›</span>{/if}
		</nav>
		{#if dayExtras.emblem}<span class="emblem" role="presentation" onpointerenter={() => (emblemPlaying = true)} onpointerleave={() => (emblemPlaying = false)}><Emblem emblem={dayExtras.emblem} size={36} playing={emblemPlaying} label="Day {day.day} emblem" /></span>{/if}
		<h1 class="gt-cool">Day {day.day}</h1>
		<p class="stars" aria-label="{summary.stars} of 2 stars">
			{#each { length: 2 } as _, i (i)}
				<span class:unlit={i >= summary.stars}><Icon name="star" size={20} tone="warm" /></span>
			{/each}
		</p>
		<!-- Only the extras preview builds a page for a day without results (src/lib/server/standin.ts). -->
		{#if day.standin}<span class="chip standin" title="The extras preview builds this page from the solution files; the site has no results for this day yet">stand-in, no results yet</span>{/if}
		<span class="grow"></span>
		{#if day.solutions.length > 1}
			<Picker
				label="Language"
				options={day.solutions.map((s) => ({ value: s.id, text: s.language }))}
				bind:value={() => solution.id, (id) => (chosenSolution = { ...chosenSolution, [key]: id })}
			/>
		{:else}
			<span class="chip"><LanguageMark language={solution.language} /> <span class="dim">{solution.language}</span></span>
		{/if}
		{#if solution.versions.length > 1}
			<Picker
				label="Version"
				options={solution.versions.map((v) => ({ value: v.version, text: `v${v.version}` }))}
				bind:value={() => versionNumber, (v) => (chosen = { ...chosen, [`${key}/${solution.id}`]: v })}
			/>
		{/if}
		<a class="puzzle dim" href="https://adventofcode.com/{day.year}/day/{day.day}">puzzle ↗</a>
	</header>

	<Stage class="area-stage" {views} bind:picked />

	<Panel class="area-code" title={solution.versions.length > 1 ? `code · v${version.version}` : 'code'} icon="gift" tone="warm" aside={codeAside}>
		<!-- Another day is another present: it comes wrapped again. -->
		{#key key}
			<Code html={version.html} {link} unwrap={dayExtras.unwrap} onopen={() => dayExtras.replay && (picked = 'replay')} {wide} ontoggle={() => (wide = !wide)} />
		{/key}
	</Panel>
</div>

<style>
	.day {
		display: grid;
		grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
		grid-template-rows: auto minmax(0, 1fr);
		grid-template-areas:
			'head head'
			'stage code';
		gap: 24px 16px;
		flex: 1;
		min-height: 0;
		transition:
			grid-template-columns 0.55s var(--ease-out),
			column-gap 0.55s var(--ease-out);
	}
	.wide {
		grid-template-columns: minmax(0, 0fr) minmax(0, 1fr);
		column-gap: 0;
	}
	.day :global(.area-stage) {
		transition:
			opacity 0.3s var(--ease-out),
			visibility 0.3s;
	}
	.wide :global(.area-stage) {
		opacity: 0;
		visibility: hidden;
		overflow: hidden;
	}
	.path {
		max-width: 28ch;
		overflow: hidden;
		text-overflow: ellipsis;
		font-size: 0.85rem;
		direction: rtl;
	}
	.widen {
		all: unset;
		display: inline-flex;
		cursor: pointer;
		padding: 2px;
		opacity: 0.7;
		transition:
			opacity 0.2s var(--ease-out),
			transform 0.2s var(--ease-out);
	}
	.widen:hover {
		opacity: 1;
		transform: scale(1.15);
	}
	.widen:focus-visible {
		outline: 1px dashed var(--cool-b);
	}
	.head {
		grid-area: head;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px 16px;
	}
	.day :global(.area-stage) {
		grid-area: stage;
	}
	.day :global(.area-code) {
		grid-area: code;
		display: flex;
		flex-direction: column;
	}
	.steps {
		display: flex;
		align-items: baseline;
		gap: 8px;
		font-size: 1.3rem;
	}
	.year {
		font-size: 1rem;
	}
	.emblem {
		display: inline-flex;
		filter: drop-shadow(0 0 6px rgba(125, 255, 168, 0.3));
	}
	h1 {
		margin: 0;
		font-size: 2.2rem;
		font-weight: 400;
		line-height: 1;
	}
	.stars {
		display: flex;
		gap: 4px;
		margin: 0;
	}
	.unlit {
		opacity: 0.2;
		filter: grayscale(1);
	}
	.grow {
		flex: 1;
	}
	.chip {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		border: 1px solid var(--line);
		padding: 0 8px;
	}
	.standin {
		border-color: var(--warm-a);
		color: var(--warm-a);
	}
	/* A phone: the swap area pins to the top while the code scrolls under it. */
	@media (max-width: 899px) {
		.widen {
			display: none;
		}
		.day {
			display: flex;
			flex-direction: column;
			height: auto;
			gap: 20px;
		}
		.day :global(.area-stage) {
			position: sticky;
			top: 8px;
			z-index: 2;
			/* Tall enough for a replay's stage, its watch and its transport at once; the code scrolls below. */
			height: min(62dvh, 540px);
			background: #051510;
		}
	}
</style>

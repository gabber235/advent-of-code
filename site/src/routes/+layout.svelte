<script lang="ts">
	import '#lib/aurora.css';
	import Crt from '#lib/components/Crt.svelte';
	import TerminalTransition from '#lib/components/TerminalTransition.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import KeyHelp from '#lib/components/KeyHelp.svelte';
	import { keymap, shortcuts } from '#lib/keys.svelte.js';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import { installFreeze } from '#lib/replay/mark/clock.svelte.js';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();
	const current = $derived(Number(page.params.year) || data.years[0]);
	/** A link preview card (`/card/...`) is drawn on its own, for the recorder to film: no chrome, no snow. */
	const bare = $derived(page.route.id?.startsWith('/card/') ?? false);

	// Keys for every page: `?` lists them all; on a year page, `[` and `]` move between years.
	let help = $state(false);
	const byYear = $derived([...data.years].sort((a, b) => a - b));
	const yearBy = (step: number) => byYear[byYear.indexOf(current) + step];
	shortcuts(() => [
		{ keys: ['?'], label: 'show or hide these keys', group: 'site', run: () => (help = !help) },
		{ keys: ['Escape'], label: 'close', group: 'site', run: () => (help = false), when: () => help },
		{ keys: ['['], label: 'previous year', group: 'year', run: () => goto(`/${yearBy(-1)}`), when: () => !page.params.day && yearBy(-1) !== undefined },
		{ keys: [']'], label: 'next year', group: 'year', run: () => goto(`/${yearBy(1)}`), when: () => !page.params.day && yearBy(1) !== undefined }
	]);

	// `?frames` puts the freeze hook on `window.frames` for the capture tool (docs/extras/tools.md) and
	// stops the snow, whose flakes would be stray marks in its pictures; `?t=<ms>` with it opens the
	// page frozen at that time.
	let framed = $state(false);
	onMount(() => {
		const params = new URLSearchParams(location.search);
		if (!params.has('frames')) return;
		framed = true;
		const frames = installFreeze();
		// When the page's clocks started, about: the seek check turns a playing frame's time into the
		// time to freeze at with it.
		Object.assign(window, { __framesStarted: performance.now() });
		const t = params.get('t');
		if (t !== null) frames.freeze(Number(t) || 0);
	});

	// Marks whatever is scrolling for a moment, so its scrollbar can fade in (see aurora.css).
	const resting = new WeakMap<Element, ReturnType<typeof setTimeout>>();
	function scrolled(event: Event) {
		const target = event.target instanceof Element ? event.target : document.documentElement;
		target.setAttribute('data-scrolling', '');
		clearTimeout(resting.get(target));
		resting.set(target, setTimeout(() => target.removeAttribute('data-scrolling'), 800));
	}
</script>

<svelte:head>
	<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 9 9'%3E%3Cpath fill='%237dffa8' d='M4 0h1v1H4zM3 1h3v1H3zM2 2h5v1H2zM3 3h3v1H3zM2 4h5v1H2zM1 5h7v1H1zM0 6h9v1H0zM4 7h1v1H4zM3 8h3v1H3z'/%3E%3C/svg%3E" />
</svelte:head>

<svelte:document onscrollcapture={scrolled} />
<svelte:window onkeydown={(event) => keymap.handle(event)} />

{#if bare}
	{@render children()}
{:else}
	<KeyHelp bind:open={help} />

	<Crt snow={!framed} />
	<TerminalTransition />
	<div class="page">
		<header class="top">
			<a class="home" href="/"><Icon name="tree" size={18} /> <span class="gt-cool">aoc</span><span class="dim">.gabber235.dev</span></a>
			<nav class="years" aria-label="Years">
				{#each data.years as year (year)}
					<a href="/{year}" class:active={year === current} aria-current={year === current ? 'page' : undefined}>{year}</a>
				{/each}
			</nav>
		</header>
		<main>
			{@render children()}
		</main>
		<footer class="dim">Puzzles by Eric Wastl at adventofcode.com · solutions and benchmarks by gabber235 · <button class="keys" onclick={() => (help = true)}><kbd>?</kbd> keys</button></footer>
	</div>
{/if}

<style>
	/* The footer always sits at the bottom of the window, however short the page. */
	.page {
		max-width: 1280px;
		min-height: 100dvh;
		margin: 0 auto;
		padding: 24px 16px 16px;
		display: flex;
		flex-direction: column;
	}
	main {
		flex: 1;
		display: flex;
		flex-direction: column;
	}
	/* A day page on a wide screen is one window: no page scroll, its panels scroll inside. */
	@media (min-width: 900px) {
		.page:has(:global(.day)) {
			height: 100dvh;
			min-height: 600px;
			padding-bottom: 12px;
		}
		.page:has(:global(.day)) main {
			min-height: 0;
		}
		.page:has(:global(.day)) footer {
			margin-top: 12px;
		}
	}
	.top {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		margin-bottom: 24px;
	}
	.home {
		display: flex;
		align-items: center;
		gap: 8px;
		font-size: 1.3rem;
	}
	.years {
		display: flex;
		gap: 4px;
	}
	.years a {
		padding: 0 8px;
		border: 1px solid transparent;
		color: var(--dim);
		text-shadow: none;
	}
	.years a.active {
		border-color: var(--line);
		color: var(--text);
		text-shadow: 0 0 6px var(--glow);
	}
	footer {
		margin-top: 32px;
		font-size: 0.85rem;
	}
	.keys {
		padding: 0;
		border: 0;
		background: none;
		color: inherit;
		font: inherit;
		cursor: pointer;
	}
	.keys kbd {
		padding: 0 3px;
		border: 1px solid var(--line);
		font-family: var(--mono);
	}
	.keys:hover {
		color: var(--text);
	}
</style>

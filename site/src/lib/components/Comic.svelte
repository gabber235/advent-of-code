<script lang="ts">
	import { onMount } from 'svelte';
	import type { DaySummary } from '#lib/server/results.js';
	import { layoutComic, type PanelSize } from '#lib/comic.js';
	import { doorState, unlocksAt } from '#lib/doors.js';
	import { extras } from '#lib/extras.js';
	import Emblem from './Emblem.svelte';
	import GiftWrap from './GiftWrap.svelte';
	import Icon from './Icon.svelte';
	import PanelScene from './PanelScene.svelte';

	/**
	 * A year as one comic page: a panel per day in reading order, laid out by `layoutComic` in blocks of
	 * unequal panels. A solved day's panel is open: its scene in big type when it has one, else its
	 * emblem large, and a caption. Any other day is a closed panel with its number. One DOM: each panel
	 * carries its place for every screen width (1, 2 and 3 panels side by side), and a container query
	 * picks the one that applies, so the page prerenders and re-flows without script.
	 *
	 * Prototype: `?open=none|unwrap|panels|both` picks the page's opening. `unwrap` wraps the whole page
	 * in the code panel's gift wrap and opens it on load; `panels` lets each panel ink in, staggered and
	 * overlapping; `both` rips the paper, then inks the panels in.
	 */
	let { year, days }: { year: number; days: DaySummary[] } = $props();

	// The build fixes a first guess; the browser corrects it, and a locked day opens on its day.
	let now = $state(new Date());
	onMount(() => {
		now = new Date();
		const timer = setInterval(() => (now = new Date()), 60_000);
		return () => clearInterval(timer);
	});

	const sizes = $derived(days.map((d): PanelSize => extras(year, d.day).panel?.size ?? 'small'));
	/** Per capacity (1, 2, 3 side by side), each day's place on the grid. */
	const places = $derived([1, 2, 3].map((capacity) => layoutComic(sizes, capacity).panels));

	function countdown(day: number) {
		const ms = unlocksAt(year, day).getTime() - now.getTime();
		const hours = Math.floor(ms / 3_600_000);
		if (hours >= 48) return `in ${Math.floor(hours / 24)} days`;
		if (hours >= 1) return `in ${hours}h`;
		return `in ${Math.max(1, Math.ceil(ms / 60_000))}m`;
	}
	const padded = (day: number) => String(day).padStart(2, '0');
	const next = $derived(days.find((d) => doorState(year, d.day, d.languages.length > 0, now) === 'locked')?.day ?? null);

	/** The open panel under the pointer or focus: its emblem plays its loop, its scene its hover move. */
	let hovered: number | null = $state(null);
	/** A closed panel that was just knocked on: it shakes for a moment. */
	let knocked: number | null = $state(null);
	let knocks = 0;
	function knock(day: number) {
		knocked = day;
		const mine = ++knocks;
		setTimeout(() => mine === knocks && (knocked = null), 600);
	}

	// The opening. The choice is set on <html> before the first paint (the script in the head), so the
	// prerendered page starts in the right state; the gift wrap opens once the page is live.
	const OPENINGS = ['none', 'unwrap', 'panels', 'both'] as const;
	type Opening = (typeof OPENINGS)[number];
	const choose = `(function(){var o=new URLSearchParams(location.search).get('open');document.documentElement.dataset.opening=${JSON.stringify(OPENINGS)}.indexOf(o)<0?'both':o})()`;
	let opening: Opening = $state('both');
	let wrap: 'wrapped' | 'opening' | 'gone' = $state('wrapped');
	/** With both openings, the panels start inking in as the paper rips (550 ms into the unwrap). */
	let inking = $state(false);
	onMount(() => {
		const asked = new URLSearchParams(location.search).get('open') as Opening;
		opening = OPENINGS.includes(asked) ? asked : 'both';
		document.documentElement.dataset.opening = opening;
		if (!(opening === 'unwrap' || opening === 'both') || matchMedia('(prefers-reduced-motion: reduce)').matches) {
			wrap = 'gone';
			return;
		}
		const start = setTimeout(() => (wrap = 'opening'), 250);
		const rip = setTimeout(() => (inking = true), 250 + 550);
		const done = setTimeout(() => (wrap = 'gone'), 250 + 1700);
		return () => (clearTimeout(start), clearTimeout(rip), clearTimeout(done));
	});

	/**
	 * Arrow keys move the focus between panels: left and right in reading order, up and down to the
	 * panel straight above or below (or the nearest one in that direction), by where they sit on screen.
	 */
	function arrows(event: KeyboardEvent) {
		if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key) || event.metaKey || event.ctrlKey || event.altKey) return;
		const panels = [...(event.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('.panel > a, .panel > button')];
		const at = panels.indexOf(document.activeElement as HTMLElement);
		if (at < 0) return;
		let to: HTMLElement | undefined;
		if (event.key === 'ArrowLeft') to = panels[at - 1];
		else if (event.key === 'ArrowRight') to = panels[at + 1];
		else {
			const from = panels[at].getBoundingClientRect();
			const down = event.key === 'ArrowDown';
			const centre = from.left + from.width / 2;
			const beyond = panels
				.map((el) => ({ el, box: el.getBoundingClientRect() }))
				.filter(({ box }) => (down ? box.top >= from.bottom - 1 : box.bottom <= from.top + 1))
				.sort((a, b) => (down ? a.box.top - b.box.top : b.box.bottom - a.box.bottom));
			to = (beyond.find(({ box }) => box.left <= centre && box.right >= centre) ?? beyond[0])?.el;
		}
		if (!to) return;
		event.preventDefault();
		to.focus();
	}
</script>

<svelte:head>
	<!-- eslint-disable-next-line svelte/no-at-html-tags: a fixed script of our own -->
	{@html `<script>${choose}</script>`}
</svelte:head>

<nav class="openings" aria-label="Prototype: page opening">
	<span class="dim">opening</span>
	{#each OPENINGS as o (o)}
		<a href="?open={o}" data-sveltekit-reload class:on={opening === o}>{o}</a>
	{/each}
</nav>

<div class="page" class:inking>
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions: arrow keys move between the panels inside -->
	<ol class="grid" onkeydown={arrows}>
		{#each days as day, i (day.day)}
			{@const state = doorState(year, day.day, day.languages.length > 0, now)}
			{@const [one, two, three] = places.map((p) => p[i])}
			<li
				class="panel {state}"
				class:next={day.day === next}
				class:knocked={knocked === day.day}
				style:--c1="{one.col + 1} / span {one.cols}"
				style:--r1="{one.row + 1} / span {one.rows}"
				style:--c2="{two.col + 1} / span {two.cols}"
				style:--r2="{two.row + 1} / span {two.rows}"
				style:--c3="{three.col + 1} / span {three.cols}"
				style:--r3="{three.row + 1} / span {three.rows}"
				style:--order={i}
			>
				{#if state === 'open'}
					{@const { emblem, panel, scene } = extras(year, day.day)}
					<a
						href="/{year}/{day.day}"
						class="open-panel"
						aria-label="Day {day.day}{panel?.title ? `, ${panel.title}` : ''}, {day.stars} of 2 stars"
						onpointerenter={() => (hovered = day.day)}
						onpointerleave={() => hovered === day.day && (hovered = null)}
						onfocus={() => (hovered = day.day)}
						onblur={() => hovered === day.day && (hovered = null)}
					>
						<span class="sky" aria-hidden="true"></span>
						{#if scene}
							<span class="scene-box"><PanelScene {scene} hovered={hovered === day.day} /></span>
						{:else}
							<span class="emblem" aria-hidden="true">
								{#if emblem}<Emblem {emblem} size={96} playing={hovered === day.day} />{:else}<Icon name="tree" size={64} />{/if}
							</span>
						{/if}
						<span class="caption top">
							{#if scene && emblem}<span class="stamp"><Emblem {emblem} size={22} playing={hovered === day.day} /></span>{/if}
							day {padded(day.day)}
						</span>
						<span class="caption bottom">
							{#if panel?.title}<span class="title">{panel.title}</span>{/if}
							<span class="stars">
								{#each { length: 2 } as _, s (s)}
									<span class:unlit={s >= day.stars}><Icon name="star" size={14} tone="warm" /></span>
								{/each}
							</span>
						</span>
					</a>
				{:else}
					<button
						class="closed-panel"
						onclick={() => knock(day.day)}
						aria-label={state === 'missed' ? `Day ${day.day}, not solved` : `Day ${day.day}, opens ${countdown(day.day)}`}
					>
						<span class="number">{padded(day.day)}</span>
						{#if state === 'locked' && day.day === next}<span class="when">opens {countdown(day.day)}</span>{/if}
						{#if state === 'missed'}<span class="when dim">not solved</span>{/if}
					</button>
				{/if}
			</li>
		{/each}
	</ol>
</div>

{#if wrap !== 'gone'}
	<div class="unwrap" aria-hidden="true">
		<GiftWrap opening={wrap === 'opening'}><span class="gt-warm">advent {year}</span><span class="dim">opening</span></GiftWrap>
	</div>
{/if}

<style>
	.openings {
		display: flex;
		gap: 12px;
		margin: -12px 0 0;
		font-size: 0.95rem;
	}
	.openings a {
		color: var(--dim);
	}
	.openings a.on {
		color: var(--warm-a);
	}
	/* The page measures itself, so the panels follow the room they get, not the window. */
	.page {
		container: comic / inline-size;
	}
	.grid {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(12, minmax(0, 1fr));
		grid-auto-rows: clamp(150px, 46cqw, 230px);
		gap: 16px;
	}
	.panel {
		grid-column: var(--c1);
		grid-row: var(--r1);
	}
	@container comic (min-width: 300px) {
		.grid {
			grid-auto-rows: clamp(140px, 40cqw, 220px);
		}
		.panel {
			grid-column: var(--c2);
			grid-row: var(--r2);
		}
	}
	@container comic (min-width: 820px) {
		.grid {
			grid-auto-rows: clamp(160px, 14cqw, 230px);
			gap: 20px;
		}
		.panel {
			grid-column: var(--c3);
			grid-row: var(--r3);
		}
	}

	/* A comic panel: a heavy ink border, a hard drop shadow, halftone dots on the paper. */
	.panel {
		position: relative;
		min-width: 0;
		border: 2px solid #2c7a62;
		box-shadow: 5px 5px 0 #010805;
		background-color: #06170f;
		background-image: radial-gradient(rgba(125, 255, 168, 0.08) 1px, transparent 1.6px);
		background-size: 7px 7px;
		overflow: hidden;
		transition:
			transform 0.3s var(--ease-out),
			box-shadow 0.3s var(--ease-out),
			border-color 0.3s var(--ease-out);
	}
	/* Both are reset with a low weight, so the rules for each kind of panel below still apply. */
	:where(.panel > a, .panel > button) {
		all: unset;
		box-sizing: border-box;
		position: absolute;
		inset: 0;
		cursor: pointer;
	}
	.panel > a:focus-visible,
	.panel > button:focus-visible {
		outline: 2px dashed var(--cool-b);
		outline-offset: -6px;
	}

	/* The opening, part b: each panel inks in, a little after the one before, overlapping it. */
	:global(html[data-opening='panels']) .panel,
	:global(html[data-opening='both']) .inking .panel {
		animation: ink-in 0.75s var(--ease-out) calc(var(--start) + var(--order) * 0.11s) both;
	}
	:global(html[data-opening='panels']) .panel {
		--start: 0.15s;
	}
	/* With both, the panels wait unseen under the paper and start when it rips (the script says when). */
	:global(html[data-opening='both']) .panel {
		--start: 0s;
		opacity: 0;
	}
	:global(html[data-opening='both']) .inking .panel {
		opacity: 1;
	}
	@keyframes ink-in {
		0% {
			clip-path: inset(0 100% 100% 0);
			scale: 0.94;
			filter: brightness(2.2);
		}
		55% {
			clip-path: inset(0 0 0 0);
			filter: brightness(1.4);
		}
		100% {
			scale: 1;
			filter: none;
		}
	}
	:global(html[data-opening='panels']) .emblem,
	:global(html[data-opening='both']) .inking .emblem {
		animation:
			pop 0.5s var(--ease-out) calc(var(--start) + var(--order) * 0.11s + 0.35s) both,
			drift 5s ease-in-out calc(var(--order) * -0.9s) infinite;
	}
	@keyframes pop {
		from {
			scale: 0.4;
			opacity: 0;
		}
		70% {
			scale: 1.12;
		}
	}

	/* The opening, part a: the whole window is wrapped like a present, and opens on load. */
	.unwrap {
		position: fixed;
		inset: 0;
		z-index: 50;
		pointer-events: none;
		display: none;
	}
	:global(html[data-opening='unwrap']) .unwrap,
	:global(html[data-opening='both']) .unwrap {
		display: block;
	}
	.unwrap :global(.label) {
		font-size: 2rem;
	}

	/* Open panels. */
	.open {
		border-color: #3fae86;
	}
	.open:hover,
	.open:focus-within {
		transform: translate(-2px, -2px);
		box-shadow: 7px 7px 0 #010805;
		border-color: var(--cool-a);
	}
	.open-panel {
		display: flex;
		align-items: center;
		justify-content: center;
		container-type: size;
	}
	/* Idle: a slow aurora glow breathing behind the picture, and a few twinkling specks. */
	.sky {
		position: absolute;
		inset: 0;
		background:
			radial-gradient(1.5px 1.5px at 18% 30%, var(--cool-b), transparent),
			radial-gradient(1.5px 1.5px at 78% 22%, var(--warm-a), transparent),
			radial-gradient(1.5px 1.5px at 64% 74%, var(--cool-a), transparent),
			radial-gradient(1.5px 1.5px at 30% 80%, var(--cool-mid), transparent),
			radial-gradient(ellipse at 50% 45%, rgba(125, 255, 168, 0.16), transparent 65%);
		animation: twinkle 4.5s ease-in-out calc(var(--order) * -0.7s) infinite;
		transition: filter 0.3s var(--ease-out);
	}
	@keyframes twinkle {
		50% {
			opacity: 0.55;
		}
	}
	.open-panel:hover .sky,
	.open-panel:focus-visible .sky {
		filter: brightness(1.6);
	}
	.emblem {
		position: relative;
		display: block;
		width: min(55cqw, 62cqh, 150px);
		aspect-ratio: 1;
		animation: drift 5s ease-in-out calc(var(--order) * -0.9s) infinite;
		transition: transform 0.35s var(--ease-out);
		filter: drop-shadow(0 0 10px rgba(125, 255, 168, 0.25));
	}
	.emblem :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}
	@keyframes drift {
		50% {
			translate: 0 -4px;
		}
	}
	.open-panel:hover .emblem,
	.open-panel:focus-visible .emblem {
		transform: scale(1.08);
	}
	/* A scene fills the panel between the captions, in big type. */
	.scene-box {
		position: absolute;
		inset: 30px 4px 32px;
	}
	/* Caption boxes, the comic way: a pale box with dark lettering, set into a corner. */
	.caption {
		position: absolute;
		z-index: 1;
		display: flex;
		align-items: center;
		gap: 6px;
		padding: 1px 8px;
		max-width: calc(100% - 20px);
		background: #e8ffd8;
		color: #04110a;
		text-shadow: none;
		font-size: 1.05rem;
		line-height: 1.25;
		box-shadow: 2px 2px 0 #010805;
		white-space: nowrap;
	}
	.caption.top {
		top: 6px;
		left: 6px;
		text-transform: uppercase;
		letter-spacing: 0.06em;
	}
	.stamp {
		display: inline-flex;
		margin-left: -4px;
		padding: 1px;
		background: #04110a;
	}
	.caption.bottom {
		bottom: 6px;
		right: 6px;
		background: #0b2a1f;
		color: var(--warm-a);
		border: 1px solid #3fae86;
	}
	.title {
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.stars {
		display: flex;
		flex: none;
		gap: 3px;
	}
	.unlit {
		opacity: 0.2;
		filter: grayscale(1);
	}

	/* Closed panels: the calendar's shut window, just its number, sealed with a ribbon. */
	.closed-panel {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 6px;
		background:
			linear-gradient(90deg, transparent calc(50% - 5px), rgba(255, 122, 122, 0.16) calc(50% - 5px) calc(50% + 5px), transparent calc(50% + 5px)),
			linear-gradient(150deg, rgba(20, 80, 60, 0.55), rgba(4, 18, 12, 0.7));
	}
	.number {
		font-size: clamp(2.4rem, 5vw, 4.2rem);
		line-height: 1;
		color: var(--dim);
		padding: 0 10px;
		background-color: #06170f;
		transition: color 0.3s var(--ease-out);
	}
	.when {
		font-size: 1rem;
		padding: 0 8px;
		background-color: #06170f;
	}
	.panel:not(.open):hover {
		transform: rotate(-0.6deg);
	}
	.panel:not(.open):hover .number {
		color: var(--text);
	}
	.knocked .closed-panel {
		animation: shake 0.5s var(--ease-out);
	}
	@keyframes shake {
		20% {
			transform: translateX(-4px);
		}
		40% {
			transform: translateX(3px);
		}
		60% {
			transform: translateX(-2px);
		}
		80% {
			transform: translateX(1px);
		}
	}
	.missed .number {
		color: #b8607c;
	}
	/* The next day to open: warm light leaks round its edges, gently breathing. */
	.next {
		border-color: #a08a3c;
	}
	.next .closed-panel {
		animation: leak 3.2s ease-in-out 1s infinite;
	}
	.next .number,
	.next .when {
		color: var(--warm-a);
	}
	@keyframes leak {
		50% {
			box-shadow: inset 0 0 26px rgba(255, 210, 120, 0.28);
		}
	}

	/* Reduced motion: no opening, no idle, no hover moves; the page stands at rest. */
	@media (prefers-reduced-motion: reduce) {
		.panel,
		.emblem,
		.sky,
		.knocked .closed-panel,
		.next .closed-panel,
		:global(html[data-opening]) .panel,
		:global(html[data-opening]) .emblem {
			animation: none;
		}
		.unwrap,
		:global(html[data-opening]) .unwrap {
			display: none;
		}
		:global(html[data-opening='both']) .panel {
			opacity: 1;
		}
		.panel,
		.sky,
		.emblem,
		.number {
			transition: none;
		}
		.open:hover,
		.open:focus-within,
		.panel:not(.open):hover,
		.open-panel:hover .emblem,
		.open-panel:focus-visible .emblem {
			transform: none;
		}
	}
</style>

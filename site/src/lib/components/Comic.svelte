<script lang="ts">
	import { onMount } from 'svelte';
	import type { DaySummary } from '#lib/server/results.js';
	import { packTiers, type PanelSize } from '#lib/comic.js';
	import { doorState, unlocksAt } from '#lib/doors.js';
	import { extras } from '#lib/extras.js';
	import { story } from '#lib/story.js';
	import AsciiBeat from '#lib/replay/surface/AsciiBeat.svelte';
	import Emblem from './Emblem.svelte';
	import Icon from './Icon.svelte';

	/**
	 * A year as one comic page: a panel per day in reading order, packed into full tiers. A solved
	 * day's panel is open and shows its emblem, its story beat's still when it has one, and a caption;
	 * any other day is a closed panel with its number. One DOM: each panel carries its share of a tier
	 * for every screen width (capacity 1, 2 and 3), and a container query picks the one that applies,
	 * so the page prerenders and re-flows without script.
	 */
	let { year, days }: { year: number; days: DaySummary[] } = $props();

	// The build fixes a first guess; the browser corrects it, and a locked day opens on its day.
	let now = $state(new Date());
	onMount(() => {
		now = new Date();
		const timer = setInterval(() => (now = new Date()), 60_000);
		return () => clearInterval(timer);
	});

	const beats = $derived(new Map(story(year).map((b) => [b.day, b.beat])));
	const sizes = $derived(days.map((d): PanelSize => extras(year, d.day).panel?.size ?? 'small'));
	/** Per capacity, each day's span (in sixths of the tier) and its tier's height. */
	const layouts = $derived(
		[1, 2, 3].map((capacity) => {
			const at = new Map<number, { span: number; height: number }>();
			for (const tier of packTiers(sizes, capacity)) for (const p of tier.panels) at.set(p.index, { span: p.span, height: tier.height });
			return at;
		})
	);

	function countdown(day: number) {
		const ms = unlocksAt(year, day).getTime() - now.getTime();
		const hours = Math.floor(ms / 3_600_000);
		if (hours >= 48) return `in ${Math.floor(hours / 24)} days`;
		if (hours >= 1) return `in ${hours}h`;
		return `in ${Math.max(1, Math.ceil(ms / 60_000))}m`;
	}
	const padded = (day: number) => String(day).padStart(2, '0');
	const next = $derived(days.find((d) => doorState(year, d.day, d.languages.length > 0, now) === 'locked')?.day ?? null);

	/** The open panel under the pointer or focus, whose emblem plays its little loop. */
	let hovered: number | null = $state(null);
	/** A closed panel that was just knocked on: it shakes for a moment. */
	let knocked: number | null = $state(null);
	let knocks = 0;
	function knock(day: number) {
		knocked = day;
		const mine = ++knocks;
		setTimeout(() => mine === knocks && (knocked = null), 600);
	}

	/**
	 * Arrow keys move the focus between panels: left and right in reading order, up and down to the
	 * nearest panel in the tier above or below, by where the panels sit on screen.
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
			const rows = panels
				.map((el) => ({ el, box: el.getBoundingClientRect() }))
				.filter(({ box }) => (down ? box.top > from.top + 1 : box.top < from.top - 1));
			const nearest = down ? Math.min(...rows.map((r) => r.box.top)) : Math.max(...rows.map((r) => r.box.top));
			const centre = from.left + from.width / 2;
			to = rows
				.filter((r) => r.box.top === nearest)
				.sort((a, b) => Math.abs(a.box.left + a.box.width / 2 - centre) - Math.abs(b.box.left + b.box.width / 2 - centre))[0]?.el;
		}
		if (!to) return;
		event.preventDefault();
		to.focus();
	}
</script>

<div class="page">
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions: arrow keys move between the panels inside -->
	<ol class="tiers" onkeydown={arrows}>
		{#each days as day, i (day.day)}
			{@const state = doorState(year, day.day, day.languages.length > 0, now)}
			{@const [one, two, three] = layouts.map((l) => l.get(i)!)}
			<li
				class="panel {state}"
				class:next={day.day === next}
				class:knocked={knocked === day.day}
				style:--span-1={one.span}
				style:--span-2={two.span}
				style:--span-3={three.span}
				style:--tall-1={one.height}
				style:--tall-2={two.height}
				style:--tall-3={three.height}
				style:--order={i}
			>
				{#if state === 'open'}
					{@const { emblem, panel } = extras(year, day.day)}
					{@const beat = beats.get(day.day)}
					<a
						href="/{year}/{day.day}"
						class="open-panel"
						class:scened={!!beat}
						aria-label="Day {day.day}{panel?.title ? `, ${panel.title}` : ''}, {day.stars} of 2 stars"
						onpointerenter={() => (hovered = day.day)}
						onpointerleave={() => hovered === day.day && (hovered = null)}
						onfocus={() => (hovered = day.day)}
						onblur={() => hovered === day.day && (hovered = null)}
					>
						<span class="sky" aria-hidden="true"></span>
						{#if beat}
							<!-- Sized to fit the panel's height: a grid row is one font size tall, a column about 0.4 of it. -->
							<span class="scene" aria-hidden="true" style:--ratio={(beat.cols * 0.4) / beat.rows}><span class="frame"><AsciiBeat {beat} playing={false} /></span></span>
						{/if}
						<span class="emblem" aria-hidden="true">
							{#if emblem}<Emblem {emblem} size={96} playing={hovered === day.day} />{:else}<Icon name="tree" size={64} />{/if}
						</span>
						<span class="caption top">day {padded(day.day)}</span>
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

<style>
	/* The page measures itself, so the tiers follow the room they get, not the window. */
	.page {
		container: comic / inline-size;
	}
	.tiers {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(6, minmax(0, 1fr));
		grid-auto-flow: row;
		gap: 18px;
	}
	/* Each panel picks its share and height for the room the page has. Declared on the panel itself,
	   because a custom property that names another resolves where it is declared. */
	.panel {
		--span: var(--span-1);
		--tall: var(--tall-1);
		--base: clamp(150px, 52cqw, 240px);
	}
	@container comic (min-width: 300px) {
		.panel {
			--span: var(--span-2);
			--tall: var(--tall-2);
			--base: clamp(150px, 30cqw, 230px);
		}
	}
	@container comic (min-width: 820px) {
		.tiers {
			gap: 22px;
		}
		.panel {
			--span: var(--span-3);
			--tall: var(--tall-3);
			--base: clamp(150px, 13cqw, 200px);
		}
	}
	/* A comic panel: a heavy ink border, a hard drop shadow, halftone dots on the paper. */
	.panel {
		grid-column: span var(--span);
		min-height: calc(var(--base) * var(--tall));
		position: relative;
		border: 2px solid #2c7a62;
		box-shadow: 5px 5px 0 #010805;
		background-color: #06170f;
		background-image: radial-gradient(rgba(125, 255, 168, 0.08) 1px, transparent 1.6px);
		background-size: 7px 7px;
		overflow: hidden;
		animation: ink-in 0.6s var(--ease-out) calc(0.1s + var(--order) * 0.05s) both;
		transition:
			transform 0.3s var(--ease-out),
			box-shadow 0.3s var(--ease-out),
			border-color 0.3s var(--ease-out);
	}
	@keyframes ink-in {
		from {
			opacity: 0;
			/* translate, not transform, so the held end state leaves the hover's transform free. */
			translate: 0 6px;
		}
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
	}
	/* Idle: a slow aurora glow breathing behind the emblem, and a few twinkling specks. */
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
		width: min(58%, calc(var(--base) * var(--tall) * 0.55));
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
	/* With a story beat, its still is the scene, and the emblem steps into the corner like a stamp. */
	.scene {
		position: absolute;
		inset: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		opacity: 0.75;
		transition: opacity 0.3s var(--ease-out);
	}
	.frame {
		width: min(100% - 20px, (var(--base) * var(--tall) - 48px) * var(--ratio));
	}
	.scened:hover .scene,
	.scened:focus-visible .scene {
		opacity: 1;
	}
	.scened .emblem {
		position: absolute;
		top: 10px;
		right: 12px;
		width: min(22%, 64px);
	}
	/* Caption boxes, the comic way: a pale box with dark lettering, set into a corner. */
	.caption {
		position: absolute;
		z-index: 1;
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 1px 8px;
		max-width: calc(100% - 20px);
		background: #e8ffd8;
		color: #04110a;
		text-shadow: none;
		font-size: 1.05rem;
		line-height: 1.25;
		box-shadow: 2px 2px 0 #010805;
	}
	.caption.top {
		top: 8px;
		left: 8px;
		text-transform: uppercase;
		letter-spacing: 0.06em;
	}
	.caption.bottom {
		bottom: 8px;
		right: 8px;
		background: #0b2a1f;
		color: var(--warm-a);
		border: 1px solid #3fae86;
	}
	.title {
		white-space: nowrap;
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
		font-size: clamp(2.4rem, calc(var(--base) * 0.32), 4.2rem);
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
	.knocked {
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
		color: #8a4a5c;
	}
	/* The next day to open: warm light leaks round its edges, gently breathing. */
	.next {
		border-color: #a08a3c;
		animation:
			ink-in 0.6s var(--ease-out) calc(0.1s + var(--order) * 0.05s) both,
			leak 3.2s ease-in-out 1s infinite;
	}
	.next .number {
		color: var(--warm-a);
	}
	.next .when {
		color: var(--warm-a);
	}
	@keyframes leak {
		50% {
			box-shadow:
				5px 5px 0 #010805,
				0 0 18px rgba(255, 210, 120, 0.3);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.panel,
		.next,
		.sky,
		.emblem,
		.knocked {
			animation: none;
		}
		.panel,
		.sky,
		.emblem,
		.scene,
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

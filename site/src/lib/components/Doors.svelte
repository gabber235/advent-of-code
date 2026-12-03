<script lang="ts">
	import { onMount } from 'svelte';
	import type { DaySummary } from '#lib/server/results.js';
	import { doorState, unlocksAt } from '#lib/doors.js';
	import Icon from './Icon.svelte';
	import Emblem from './Emblem.svelte';
	import { extras } from '#lib/extras.js';

	/**
	 * A year as an advent calendar. Solved doors swing open one after another to show the day's
	 * emblem and stars; unsolved days keep a red knob; future days stay dark with a countdown.
	 */
	let { year, days }: { year: number; days: DaySummary[] } = $props();

	// The build fixes a first guess; the browser corrects it, and a locked door opens on its day.
	let now = $state(new Date());
	onMount(() => {
		now = new Date();
		const timer = setInterval(() => (now = new Date()), 60_000);
		return () => clearInterval(timer);
	});

	function countdown(day: number) {
		const ms = unlocksAt(year, day).getTime() - now.getTime();
		const hours = Math.floor(ms / 3_600_000);
		if (hours >= 48) return `in ${Math.floor(hours / 24)} days`;
		if (hours >= 1) return `in ${hours}h`;
		return `in ${Math.max(1, Math.ceil(ms / 60_000))}m`;
	}
	const padded = (day: number) => String(day).padStart(2, '0');
	/** The open door under the pointer, whose emblem plays its little loop. */
	let hovered: number | null = $state(null);

	/** A shut door that was just knocked on: it rattles against its latch for a moment. */
	let knocked: number | null = $state(null);
	let knocks = $state(0);
	function knock(day: number) {
		knocked = day;
		const mine = ++knocks;
		setTimeout(() => mine === knocks && (knocked = null), 950);
	}
	/**
	 * Arrow keys move the focus from door to door like a cursor on a grid: left and right by one,
	 * up and down by a row, however many doors fit in a row on this screen.
	 */
	function arrows(event: KeyboardEvent) {
		const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: 0, ArrowDown: 0 }[event.key];
		if (step === undefined || event.metaKey || event.ctrlKey || event.altKey) return;
		const doors = [...(event.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('.door > a, .door > button')];
		const at = doors.indexOf(document.activeElement as HTMLElement);
		if (at < 0) return;
		const perRow = doors.filter((d) => d.getBoundingClientRect().top === doors[0].getBoundingClientRect().top).length || 1;
		const by = event.key === 'ArrowUp' ? -perRow : event.key === 'ArrowDown' ? perRow : step;
		const to = doors[at + by];
		if (!to) return;
		event.preventDefault();
		to.focus();
	}

	/** The order solved doors open in, so they swing one after another. */
	const openOrder = $derived(new Map(days.filter((d) => d.languages.length).map((d, i) => [d.day, i])));
	/** The next door to unlock: it stands ajar with light behind it and counts down. */
	const next = $derived(days.find((d) => doorState(year, d.day, d.languages.length > 0, now) === 'locked')?.day ?? null);
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions: arrow keys move between the doors inside -->
<ol class="doors" class:many={days.length > 12} onkeydown={arrows}>
	{#each days as day (day.day)}
		{@const state = doorState(year, day.day, day.languages.length > 0, now)}
		<li class="door {state}" class:next={day.day === next} class:knocked={knocked === day.day} style:--order={openOrder.get(day.day) ?? 0}>
			{#if day.day === next}<span class="glow" aria-hidden="true"></span>{/if}
			{#if state === 'open'}
				{@const emblem = extras(year, day.day).emblem}
				<a
					class="inside"
					href="/{year}/{day.day}"
					aria-label="Day {day.day}, {day.stars} of 2 stars"
					onpointerenter={() => (hovered = day.day)}
					onpointerleave={() => hovered === day.day && (hovered = null)}
					onfocus={() => (hovered = day.day)}
					onblur={() => hovered === day.day && (hovered = null)}
				>
					<span class="number dim">{padded(day.day)}</span>
					<!-- The day's emblem; until the AI step draws one, a tree stands in. -->
					<span class="emblem">
						{#if emblem}<Emblem {emblem} size={48} playing={hovered === day.day} />{:else}<Icon name="tree" size={44} />{/if}
					</span>
					<span class="stars">
						{#each { length: 2 } as _, i (i)}
							<span class:unlit={i >= day.stars}><Icon name="star" size={14} tone="warm" /></span>
						{/each}
					</span>
				</a>
			{:else}
				<button class="knock" onclick={() => knock(day.day)} aria-label={state === 'missed' ? `Day ${day.day}, not solved` : `Day ${day.day}, opens ${countdown(day.day)}`}></button>
			{/if}
			<span class="hinge">
			<span class="lid" aria-hidden={state === 'open'}>
				<span class="back"></span>
				<span class="edge"></span>
				<span class="face">
				<span class="field"><span class="lid-number">{padded(day.day)}</span></span>
				<span class="field">{#if state === 'locked'}<span class="when" class:dim={day.day !== next}>{day.day === next ? `opens ${countdown(day.day)}` : countdown(day.day)}</span>{/if}</span>
				{#if state === 'missed'}<span class="sr">not solved</span>{/if}
				<span class="knob"></span>
				</span>
			</span>
			</span>
		</li>
	{/each}
</ol>

<style>
	.doors {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 10px;
	}
	@media (min-width: 560px) {
		.doors {
			grid-template-columns: repeat(4, minmax(0, 1fr));
		}
	}
	@media (min-width: 820px) {
		.doors {
			grid-template-columns: repeat(6, minmax(0, 1fr));
		}
		/* 25 doors: three rows of nine, so a whole year still fits one window. */
		.doors.many {
			grid-template-columns: repeat(9, minmax(0, 1fr));
		}
	}
	.door {
		position: relative;
		aspect-ratio: 0.86;
		border: 1px solid var(--line);
		perspective: 1300px;
		/* The frame is a recess: dark at its walls, so an open door shows depth behind it. */
		background: #020a07;
		box-shadow: inset 0 0 0 3px #03100b, inset 0 0 22px rgba(0, 0, 0, 0.8);
		container-type: inline-size;
	}
	.inside {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 8px;
		background: radial-gradient(circle at 50% 42%, rgba(125, 255, 168, 0.18), transparent 70%);
		transition: background 0.4s var(--ease-out);
	}
	.inside:hover {
		text-decoration: none;
		background: radial-gradient(circle at 50% 42%, rgba(125, 255, 168, 0.3), transparent 75%);
	}
	.inside:hover .emblem {
		transform: translateY(-3px) scale(1.06);
	}
	.number {
		position: absolute;
		top: 6px;
		right: 8px;
		font-size: 0.9rem;
	}
	.emblem {
		transition: transform 0.4s var(--ease-out);
	}
	.stars {
		display: flex;
		gap: 4px;
	}
	.unlit {
		opacity: 0.2;
		filter: grayscale(1);
	}
	/* A lid is a solid slab: a front face, a back face a few pixels behind it, and the edge between. */
	/* The hinge adds the hover's extra swing on top of the lid's own, around the same edge. */
	.hinge {
		position: absolute;
		inset: 0;
		transform-origin: left center;
		transform-style: preserve-3d;
		pointer-events: none;
		transition: transform 0.6s var(--ease-out);
	}
	.open:hover .hinge,
	.open:focus-within .hinge {
		transform: rotateY(-20deg);
	}
	/* A shut door answers a hover with a tug that the latch stops, and a click with a rattle. */
	.knock {
		all: unset;
		position: absolute;
		inset: 0;
		z-index: 1;
		cursor: pointer;
	}
	.knock:focus-visible {
		outline: 1px dashed var(--cool-b);
		outline-offset: -4px;
	}
	.door:not(.open):hover .hinge {
		transform: rotateY(-4deg);
		transition-duration: 0.25s;
	}
	.next:hover .hinge {
		transform: rotateY(-9deg);
	}
	.knocked .hinge {
		animation: rattle 0.55s var(--ease-out) both;
	}
	/* The knock lights the number in the door's own colour, fading in and out with the rattle. */
	.knocked .lid-number {
		--flash: var(--cool-mid);
		animation: refuse 0.9s ease-in-out both;
	}
	.next.knocked .lid-number {
		--flash: var(--red-a);
	}
	@keyframes rattle {
		0% {
			transform: rotateY(0);
		}
		15% {
			transform: rotateY(-7deg);
		}
		30% {
			transform: rotateY(1deg);
		}
		45% {
			transform: rotateY(-5deg);
		}
		60% {
			transform: rotateY(0.5deg);
		}
		75% {
			transform: rotateY(-2deg);
		}
		100% {
			transform: rotateY(0);
		}
	}
	@keyframes refuse {
		0%,
		100% {
			filter: none;
		}
		30% {
			filter: drop-shadow(0 0 7px var(--flash)) brightness(1.5);
		}
	}

	.open:hover,
	.open:focus-within {
		z-index: 3;
	}
	.lid {
		position: absolute;
		inset: 0;
		transform-origin: left center;
		transform-style: preserve-3d;
		pointer-events: none;
		--thick: 7px;
	}
	.face,
	.back {
		position: absolute;
		inset: 0;
		backface-visibility: hidden;
	}
	.back {
		transform: translateZ(calc(var(--thick) * -1)) rotateY(180deg);
		background: linear-gradient(210deg, #0a2e23, #041510);
		box-shadow: inset 0 0 0 1px #0f3a2d;
	}
	.edge {
		position: absolute;
		top: 0;
		bottom: 0;
		left: 100%;
		width: var(--thick);
		transform-origin: left center;
		transform: rotateY(90deg);
		background: linear-gradient(#0c3326, #06180f);
		box-shadow: inset 0 0 0 1px #135240;
	}
	.face {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		padding: 9% 13%;
		background: linear-gradient(150deg, #0f4031, #071d16);
		box-shadow: inset 0 0 0 1px #145a44;
	}
	.field {
		flex: 1;
		display: flex;
		align-items: center;
		justify-content: center;
		position: relative;
	}
	.lid-number {
		font-size: clamp(1.4rem, 30cqw, 3.6rem);
		line-height: 1;
		background: linear-gradient(90deg, var(--cool-a), var(--cool-mid), var(--cool-b));
		background-clip: text;
		-webkit-background-clip: text;
		color: transparent;
		text-shadow: none;
	}
	.when {
		font-size: clamp(0.7rem, 8cqw, 1.05rem);
	}
	.knob {
		position: absolute;
		right: 10px;
		top: 50%;
		width: 5px;
		height: 5px;
		border-radius: 50%;
		background: var(--warm-a);
		box-shadow: 0 0 6px var(--warm-a);
	}
		/* A door panel: two raised fields and hinges, so a lid reads as a door at a glance. */
	.face::before {
		content: '';
		position: absolute;
		inset: 9% 13%;
		border: 1px solid rgba(125, 255, 168, 0.1);
		background: linear-gradient(transparent calc(50% - 4px), rgba(125, 255, 168, 0.1) calc(50% - 4px) calc(50% - 3px), transparent calc(50% - 3px) calc(50% + 3px), rgba(125, 255, 168, 0.1) calc(50% + 3px) calc(50% + 4px), transparent calc(50% + 4px));
		box-shadow: inset 0 0 12px rgba(0, 0, 0, 0.35);
	}
	.face::after {
		content: '';
		position: absolute;
		left: 0;
		top: 16%;
		bottom: 16%;
		width: 3px;
		background: linear-gradient(var(--line) 0 10%, transparent 10% 90%, var(--line) 90%);
	}
	/* A solved door: a beat to look, a nudge against the latch, then a slow swing on its hinges. */
	.open .lid {
		animation: swing 1.7s var(--ease-out) calc(0.7s + var(--order) * 0.32s) both;
	}
	@keyframes swing {
		0% {
			transform: rotateY(0);
		}
		14% {
			transform: rotateY(9deg);
		}
		24% {
			transform: rotateY(2deg);
		}
		/* It rests open but inside its frame; a hover swings it a little past, over the neighbour. */
		100% {
			transform: rotateY(-78deg);
		}
	}
	.missed .face {
		background: linear-gradient(150deg, #2a1420, #140a10);
	}
	.missed .knob {
		background: var(--red-a);
		box-shadow: 0 0 6px var(--red-a);
	}
	.locked .face {
		background: linear-gradient(150deg, #0a231c, #05130f);
	}
	.locked .lid-number {
		background: none;
		color: var(--dim);
	}
	.locked .knob {
		display: none;
	}
	/* The next door: ajar, warm light spilling out, its knob lit, gently breathing. */
	.next {
		border-color: #3d6b4f;
		animation: breathe 3.2s ease-in-out infinite;
	}
	.glow {
		position: absolute;
		inset: 0;
		animation:
			glow-in 2.8s ease-out 0.4s both,
			glow-breathe 3.2s ease-in-out 3.2s infinite;
		transition: filter 0.4s var(--ease-out);
		background:
			linear-gradient(90deg, transparent 60%, rgba(255, 226, 122, 0.3) 85%, rgba(255, 236, 170, 0.55)),
			radial-gradient(circle at 85% 50%, rgba(255, 226, 122, 0.45), rgba(255, 159, 90, 0.1) 50%, transparent 75%);
	}
	.next {
		z-index: 2;
	}
	.open {
		z-index: 1;
	}
	.next .lid {
		transform: rotateY(-11deg);
		animation: peek 3.2s ease-in-out infinite;
	}
	.next .face {
		background: linear-gradient(150deg, #134a38, #082219);
		box-shadow:
			inset 0 0 0 1px #1d6b52,
			6px 0 18px rgba(255, 210, 120, 0.25);
	}
	.next .edge {
		background: linear-gradient(#5a4a22, #2a2410);
	}
	.next .lid-number {
		background: linear-gradient(90deg, var(--warm-a), var(--warm-b));
		background-clip: text;
		-webkit-background-clip: text;
		color: transparent;
	}
	.next .when {
		color: var(--warm-a);
		text-shadow: 0 0 6px rgba(255, 210, 120, 0.5);
	}
	.next .knob {
		display: block;
	}
	@keyframes breathe {
		50% {
			box-shadow: 0 0 14px rgba(255, 210, 120, 0.22);
		}
	}
	.next:hover .glow {
		filter: brightness(1.5);
	}
	/* Fades in to where the breathing starts, a whole peek after load, so the two stay in step. */
	@keyframes glow-in {
		from {
			opacity: 0;
		}
		to {
			opacity: 0.75;
		}
	}
	/* In step with the peek: the light swells as the door opens wider. */
	@keyframes glow-breathe {
		0%,
		100% {
			opacity: 0.75;
		}
		50% {
			opacity: 1;
		}
	}
	@keyframes peek {
		50% {
			transform: rotateY(-17deg);
		}
	}
	.sr {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}
	@media (prefers-reduced-motion: reduce) {
		.next,
		.next .lid,
		.glow,
		.knocked .hinge,
		.knocked .lid-number {
			animation: none;
		}
		.open .lid {
			animation: none;
			transform: rotateY(-78deg);
		}
		.hinge {
			transition: none;
		}
		.inside,
		.emblem {
			transition: none;
		}
	}
</style>

<script lang="ts">
	import { onMount } from 'svelte';
	import type { DaySummary } from '#lib/server/results.js';
	import { doorState, unlocksAt } from '#lib/doors.js';
	import Icon from './Icon.svelte';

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
	/** The order solved doors open in, so they swing one after another. */
	const openOrder = $derived(new Map(days.filter((d) => d.languages.length).map((d, i) => [d.day, i])));
	/** The next door to unlock: it stands ajar with light behind it and counts down. */
	const next = $derived(days.find((d) => doorState(year, d.day, d.languages.length > 0, now) === 'locked')?.day ?? null);
</script>

<ol class="doors" class:many={days.length > 12}>
	{#each days as day (day.day)}
		{@const state = doorState(year, day.day, day.languages.length > 0, now)}
		<li class="door {state}" class:next={day.day === next} style:--order={openOrder.get(day.day) ?? 0}>
			{#if day.day === next}<span class="glow" aria-hidden="true"></span>{/if}
			{#if state === 'open'}
				<a class="inside" href="/{year}/{day.day}" aria-label="Day {day.day}, {day.stars} of 2 stars">
					<span class="number dim">{padded(day.day)}</span>
					<!-- The day's emblem; until the AI step draws one, a tree stands in. -->
					<span class="emblem"><Icon name="tree" size={44} /></span>
					<span class="stars">
						{#each { length: 2 } as _, i (i)}
							<span class:unlit={i >= day.stars}><Icon name="star" size={14} tone="warm" /></span>
						{/each}
					</span>
				</a>
			{/if}
			<span class="lid" aria-hidden={state === 'open'}>
				<span class="lid-number">{padded(day.day)}</span>
				{#if state === 'locked'}<span class="when" class:dim={day.day !== next}>{day.day === next ? `opens ${countdown(day.day)}` : countdown(day.day)}</span>{/if}
				{#if state === 'missed'}<span class="sr">not solved</span>{/if}
				<span class="knob"></span>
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
		overflow: hidden;
		perspective: 600px;
		background: #020a07;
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
	.lid {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 4px;
		transform-origin: left center;
		background: linear-gradient(150deg, #0f4031, #071d16);
		border-right: 2px solid #0a2a20;
		backface-visibility: hidden;
		pointer-events: none;
	}
	.lid-number {
		font-size: 2.2rem;
		line-height: 1;
		background: linear-gradient(90deg, var(--cool-a), var(--cool-mid), var(--cool-b));
		background-clip: text;
		-webkit-background-clip: text;
		color: transparent;
		text-shadow: none;
	}
	.when {
		font-size: 0.85rem;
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
	.open .lid {
		animation: swing 1.1s var(--ease-out) calc(0.25s + var(--order) * 0.12s) both;
	}
	@keyframes swing {
		0% {
			transform: rotateY(0);
		}
		18% {
			transform: rotateY(8deg);
		}
		100% {
			transform: rotateY(-108deg);
		}
	}
	.missed .lid {
		background: linear-gradient(150deg, #2a1420, #140a10);
	}
	.missed .knob {
		background: var(--red-a);
		box-shadow: 0 0 6px var(--red-a);
	}
	.locked .lid {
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
		background: radial-gradient(circle at 30% 50%, rgba(255, 226, 122, 0.35), rgba(255, 159, 90, 0.08) 45%, transparent 70%);
	}
	.next .lid {
		transform: rotateY(-16deg);
		background: linear-gradient(150deg, #134a38, #082219);
		box-shadow: 6px 0 18px rgba(255, 210, 120, 0.25);
		animation: peek 3.2s ease-in-out infinite;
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
	@keyframes peek {
		50% {
			transform: rotateY(-22deg);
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
		.next .lid {
			animation: none;
		}
		.open .lid {
			animation: none;
			transform: rotateY(-108deg);
		}
		.inside,
		.emblem {
			transition: none;
		}
	}
</style>

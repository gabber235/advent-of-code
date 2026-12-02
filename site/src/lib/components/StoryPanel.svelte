<script lang="ts">
	import AsciiBeat from '#lib/replay/surface/AsciiBeat.svelte';
	import type { StoryBeat } from '#lib/story.js';

	/**
	 * The year story: the newest day's beat loops by default; the day buttons show an earlier one, and
	 * "from day 1" plays every beat once, in order, then comes back to the newest.
	 */
	let { year, beats }: { year: number; beats: StoryBeat[] } = $props();

	let picked = $state<number | null>(null);
	let inOrder = $state(false);
	const newest = $derived(beats.at(-1)?.day ?? null);
	const shown = $derived(beats.find((b) => b.day === (picked ?? newest)) ?? null);

	$effect(() => {
		if (!inOrder || !shown) return;
		const next = beats[beats.indexOf(shown) + 1];
		const timer = setTimeout(() => {
			if (next) picked = next.day;
			else {
				inOrder = false;
				picked = null;
			}
		}, shown.beat.PERIOD);
		return () => clearTimeout(timer);
	});

	function pick(day: number) {
		inOrder = false;
		picked = day === newest ? null : day;
	}

	function playYear() {
		picked = beats[0]?.day ?? null;
		inOrder = true;
	}
</script>

{#if shown}
	<div class="story">
		{#key shown.day}
			<div class="screen">
				<AsciiBeat beat={shown.beat} label="The {year} story, day {shown.day}" />
			</div>
		{/key}
		<nav class="days" aria-label="Story beats">
			{#each beats as { day } (day)}
				<button class:on={day === shown.day} aria-pressed={day === shown.day} onclick={() => pick(day)}>{day}</button>
			{/each}
			{#if beats.length > 1}
				<button class="all" class:on={inOrder} onclick={playYear}>from day 1</button>
			{/if}
		</nav>
	</div>
{/if}

<style>
	.story {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	.screen {
		animation: tune 0.5s var(--ease-out) both;
	}
	/* A new beat tunes in like a channel: a bright thin band that opens to the full picture. */
	@keyframes tune {
		from {
			clip-path: inset(48% 0 48% 0);
			filter: brightness(2.2);
		}
		to {
			clip-path: inset(0 0 0 0);
			filter: none;
		}
	}
	.days {
		display: flex;
		flex-wrap: wrap;
		gap: 2px;
	}
	.days button {
		all: unset;
		cursor: pointer;
		padding: 0 8px;
		color: var(--dim);
		transition: color 0.3s var(--ease-out);
	}
	.days button:hover,
	.days button:focus-visible {
		color: var(--text);
	}
	.days button.on {
		color: var(--cool-a);
	}
	.days .all {
		margin-left: auto;
	}
	@media (prefers-reduced-motion: reduce) {
		.screen {
			animation: none;
		}
	}
</style>

<script lang="ts">
	import { glowLevel, DURATION } from '../motion/motion';
	import { Transit } from '../space/transit.svelte';
	import { phase } from '../space/structural-motion';

	/**
	 * A terminal progress bar of discrete blocks. New blocks light one after another, each too bright
	 * at first and settling, and the next empty block blinks as the cursor would.
	 */
	let {
		value,
		blocks = 24,
		label,
		duration = DURATION.small * 2
	}: {
		/** 0 to 1. */
		value: number;
		blocks?: number;
		label?: string;
		duration?: number;
	} = $props();

	const move = new Transit(
		() => Math.max(0, Math.min(1, value)),
		() => duration
	);
	const fromN = $derived(Math.floor(move.from * blocks));
	const toN = $derived(Math.floor(move.to * blocks));

	function level(i: number): number {
		if (i < Math.min(fromN, toN)) return 1;
		if (i >= Math.max(fromN, toN)) return 0;
		const span = Math.max(1, Math.abs(toN - fromN));
		const k = toN > fromN ? (i - fromN) / span : (fromN - 1 - i) / span;
		const local = phase(move.t, k * 0.6, k * 0.6 + 0.4);
		return toN > fromN ? (local > 0 ? glowLevel(local) : 0) : 1 - local;
	}
</script>

<div class="progress" role="progressbar" aria-label={label ?? 'progress'} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)}>
	{#if label}<span class="label">{label}</span>{/if}
	<span class="bar">
		{#each { length: blocks } as _, i (i)}
			{@const l = level(i)}
			<span class="block" class:on={l > 0} class:next={i === toN && move.t >= 1 && toN < blocks} style:opacity={l > 0 ? Math.min(1, 0.25 + l) : null} style:filter={l > 1 ? `brightness(${l})` : null}></span>
		{/each}
	</span>
</div>

<style>
	.progress {
		display: flex;
		align-items: center;
		gap: 8px;
		/* The blocks share the width they are given; they have none of their own to shrink-wrap. */
		width: 100%;
		font-family: var(--pixel);
	}
	.label {
		font-size: 16px;
		color: var(--dim);
		text-shadow: none;
	}
	.bar {
		display: flex;
		gap: 2px;
		flex: 1;
		min-width: 0;
	}
	.block {
		flex: 0 1 12px;
		min-width: 2px;
		height: 12px;
		background: rgba(27, 80, 71, 0.4);
	}
	.block.on {
		background: var(--cool-a);
		box-shadow: 0 0 5px rgba(125, 255, 168, 0.5);
	}
	.block.next {
		animation: blink 1s steps(1) infinite;
	}
	@keyframes blink {
		50% {
			background: var(--dim);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.block.next {
			animation: none;
		}
	}
</style>

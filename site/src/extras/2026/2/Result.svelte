<script lang="ts">
	import { Counter, Redact, easeOut, glowLevel } from '#lib/replay/index.js';
	import type { ActorView } from '#lib/replay/stage/index.js';
	import { LABEL, within } from './geometry';

	/**
	 * The finish of a part: the loop is done and `return distance` hands back the answer. The number
	 * drops in and flares once, like a result printed to the terminal. Hidden on the developer's input.
	 */
	let { view }: { view: ActorView } = $props();

	const value = $derived(typeof view.actor.value === 'number' ? view.actor.value : null);
	const part = $derived(view.leaving ? view.prev.part : view.now.part);
	const land = $derived(view.entering ? easeOut(within(view.t, 0, 0.5)) : 1);
	/** The answer fits the band under the title, however short the band is (a phone). */
	const font = $derived(Math.max(12, Math.min(32, (view.size.h - LABEL) * 0.7)));
	const flare = $derived(view.entering ? glowLevel(within(view.t, 0.35, 0.65)) : 1);
	const fade = $derived(view.leaving ? 1 - within(view.t, 0, 0.6) : 1);
</script>

<div class="result" style:opacity={fade}>
	<span class="label">return distance<span class="type"> · part {part}</span></span>
	<!-- It lands where it stands: grows in from small, so it never passes over the title. -->
	<div class="answer" style:top="{LABEL + (view.size.h - LABEL) / 2}px" style:font-size="{font}px" style:transform="translate(-50%, -50%) scale({0.6 + 0.4 * land})" style:opacity={land} style:filter={flare > 1 ? `brightness(${flare})` : null}>
		<span class="arrow">part {part} =</span>
		{#if value !== null && !view.mine}
			<Counter {value} size={font * 0.9} />
		{:else}
			<Redact hidden width={4} />
		{/if}
	</div>
</div>

<style>
	.result {
		position: absolute;
		inset: 0;
		border: 1px solid color-mix(in srgb, var(--warm-a) 40%, transparent);
	}
	.label {
		position: absolute;
		left: 8px;
		top: 4px;
		font-family: var(--mono);
		font-size: 12px;
		color: var(--cool-b);
		white-space: nowrap;
	}
	.type {
		color: var(--dim);
	}
	.answer {
		position: absolute;
		left: 50%;
		display: inline-flex;
		align-items: center;
		gap: 12px;
		font-family: var(--pixel);
		color: var(--warm-a);
		text-shadow: 0 0 10px rgba(255, 226, 122, 0.5);
		white-space: nowrap;
	}
	.arrow {
		color: var(--cool-b);
		font-size: 0.75em;
	}
</style>

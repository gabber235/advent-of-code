<script lang="ts">
	import Redact from '../timeline/Redact.svelte';
	import { hide, isHidden } from '../timeline/redact';
	import { glowLevel, DURATION } from '../motion/motion';
	import { Transit } from '../space/transit.svelte';
	import Counter from './Counter.svelte';

	/**
	 * The running answer, on warm odometer wheels. On the developer's input (`mine`) it is always hidden,
	 * however it is passed, because answers never appear in a published page. When the run is `final`, a
	 * star beside it lights up, flares and settles.
	 */
	let {
		value,
		mine,
		final = false,
		label = 'answer',
		size = 30
	}: {
		value: number | string;
		/** Whether this run is on the developer's own input; required, so hiding is never forgotten. */
		mine: boolean;
		final?: boolean;
		label?: string;
		size?: number;
	} = $props();

	const shown = $derived(hide(value, mine));
	const done = new Transit(
		() => final,
		() => DURATION.small * 3
	);
	const flare = $derived(done.to ? (done.from ? 1 : glowLevel(done.t)) : 0);
</script>

<span class="result">
	<span class="label">{label}</span>
	{#if isHidden(shown)}
		<span class="hidden" style:font-size="{size}px"><Redact value={shown} /></span>
	{:else if typeof shown === 'number'}
		<Counter value={shown} tone="warm" {size} />
	{:else}
		<span class="text" style:font-size="{size}px">{shown}</span>
	{/if}
	<svg class="star" class:on={flare > 0} viewBox="0 0 5 5" width={size * 0.7} height={size * 0.7} style:filter={flare > 0 ? `drop-shadow(0 0 ${2 + 3 * flare}px var(--warm-a)) brightness(${Math.max(1, flare)})` : null} aria-hidden="true">
		<path d="M2 0h1v1h1v1h1v1h-1v2h-1v-1h-1v1h-1v-2h-1v-1h1v-1h1z" />
	</svg>
</span>

<style>
	.result {
		display: inline-flex;
		align-items: center;
		gap: 10px;
		font-family: var(--pixel);
	}
	.label {
		font-size: 16px;
		color: var(--dim);
		text-shadow: none;
	}
	.text {
		color: var(--warm-a);
	}
	.star path {
		fill: var(--line);
		shape-rendering: crispEdges;
	}
	.star.on path {
		fill: var(--warm-a);
	}
</style>

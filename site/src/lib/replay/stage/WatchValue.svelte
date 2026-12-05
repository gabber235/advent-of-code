<script lang="ts">
	import Counter from '../meter/Counter.svelte';
	import Redact from '../timeline/Redact.svelte';
	import { isHidden } from '../timeline/redact';
	import { HUE_INK, HUE_LETTER, isHue } from '../mark/hues';

	/**
	 * A watched value drawn plainly: numbers on odometer wheels, a rainbow hue (`'VIOLET'`) as its colour
	 * chip, lists and maps by their size, hidden ones as noise; on the developer's input, null (withheld
	 * by the trace) is hidden too. A hue chip stands alone at a fixed width, its name in the tooltip, so
	 * the watch row never grows with it; `named` sets the name beside the chip where there is room.
	 */
	let { value, mine = false, named = false }: { value: unknown; mine?: boolean; named?: boolean } = $props();

	const summary = (v: unknown) => (Array.isArray(v) ? `List(${v.length})` : v && typeof v === 'object' ? `Map(${Object.keys(v).length})` : String(v));
</script>

{#if value === undefined}
	<span class="unset">·</span>
{:else if isHidden(value) || (mine && value === null)}
	<Redact hidden width={isHidden(value) ? value.width : 6} />
{:else if typeof value === 'number'}
	<Counter {value} size={20} />
{:else if isHue(value)}
	<!-- A new colour fades in, so the value changes without a jump in colour. -->
	{#if named}
		<span class="hue" style:--ink={HUE_INK[value]}><i aria-hidden="true">{HUE_LETTER[value]}</i>{value}</span>
	{:else}
		<span class="hue" style:--ink={HUE_INK[value]} title={value} role="img" aria-label={value}><i>{HUE_LETTER[value]}</i></span>
	{/if}
{:else}
	<span>{summary(value)}</span>
{/if}

<style>
	.unset {
		color: var(--dim);
	}
	.hue {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		color: var(--ink);
		transition: color 300ms var(--ease-out);
	}
	.hue i {
		display: grid;
		place-items: center;
		width: 18px;
		height: 18px;
		font-style: normal;
		font-size: 16px;
		line-height: 1;
		border: 1px solid var(--ink);
		background: color-mix(in srgb, var(--ink) 14%, transparent);
		transition:
			border-color 300ms var(--ease-out),
			background-color 300ms var(--ease-out);
	}
	@media (prefers-reduced-motion: reduce) {
		.hue,
		.hue i {
			transition: none;
		}
	}
</style>

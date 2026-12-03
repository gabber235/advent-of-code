<script lang="ts">
	import Counter from '../meter/Counter.svelte';
	import Redact from '../timeline/Redact.svelte';
	import { isHidden } from '../timeline/redact';

	/** A watched value drawn plainly: numbers on odometer wheels, lists and maps by their size, hidden ones as noise; on the developer's input, null (withheld by the trace) is hidden too. */
	let { value, mine = false }: { value: unknown; mine?: boolean } = $props();

	const summary = (v: unknown) => (Array.isArray(v) ? `List(${v.length})` : v && typeof v === 'object' ? `Map(${Object.keys(v).length})` : String(v));
</script>

{#if value === undefined}
	<span class="unset">·</span>
{:else if isHidden(value) || (mine && value === null)}
	<Redact hidden width={isHidden(value) ? value.width : 6} />
{:else if typeof value === 'number'}
	<Counter {value} size={20} />
{:else}
	<span>{summary(value)}</span>
{/if}

<style>
	.unset {
		color: var(--dim);
	}
</style>

<script lang="ts">
	import { Redact } from '#lib/replay/index.js';
	import { rowOf } from './model';

	/**
	 * One instruction in puzzle notation, short: `acc + 48 if acc < 460`, `1538 - acc`. Its numbers are
	 * the developer's on `mine` and are drawn hidden there; the words and the gate's side always show.
	 */
	let { raw, mine, short = false }: { raw: unknown; mine: boolean; short?: boolean } = $props();

	const row = $derived(rowOf(raw, mine));
</script>

{#snippet num(v: number | null | undefined)}
	{#if mine || v == null}<Redact hidden width={3} />{:else}{v}{/if}
{/snippet}

{#if row}
	<span class="row">
		{#if row.op === '+'}acc + {@render num(row.value)}{:else}{@render num(row.value)} - acc{/if}{#if row.if}<span class="cond">{short ? ' ' : ' if acc '}{row.if} {@render num(row.than)}</span>{/if}
	</span>
{/if}

<style>
	.row {
		white-space: pre;
		color: var(--text);
	}
	.cond {
		color: var(--cool-mid);
	}
</style>

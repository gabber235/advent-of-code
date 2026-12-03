<script lang="ts">
	import type { Snippet } from 'svelte';
	import WatchValue from './WatchValue.svelte';

	/**
	 * The watch: the code's important variables, under their names in the code, always in view, like a
	 * debugger's watch pane on a terminal. Numbers roll on odometer wheels; a day can draw values its own
	 * way (`value`, which may use `WatchValue` for the ones it leaves alone). A name appearing for a new chapter types itself in.
	 */
	let { entries, value }: { entries: readonly { name: string; value: unknown }[]; value?: Snippet<[{ name: string; value: unknown }]> } = $props();
</script>

<dl class="watch" aria-label="Variables">
	{#each entries as entry (entry.name)}
		<div class="var">
			<dt style:--chars={entry.name.length}>{entry.name}</dt>
			<dd>
				{#if value}
					{@render value(entry)}
				{:else}
					<WatchValue value={entry.value} />
				{/if}
			</dd>
		</div>
	{/each}
</dl>

<style>
	.watch {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px 22px;
		margin: 0;
		min-height: 34px;
	}
	.var {
		display: inline-flex;
		align-items: center;
		gap: 8px;
	}
	dt {
		font-family: var(--mono);
		font-size: 12px;
		color: var(--cool-b);
		white-space: nowrap;
		overflow: hidden;
		width: calc((var(--chars) + 2) * 1ch);
		animation: type calc(var(--chars) * 45ms) steps(var(--chars)) both;
	}
	dt::after {
		content: ' =';
		color: var(--dim);
	}
	dd {
		margin: 0;
		display: inline-flex;
		align-items: center;
		font-family: var(--pixel);
		font-size: 22px;
		color: var(--text);
		min-width: 1ch;
	}
	@keyframes type {
		from {
			width: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		dt {
			animation: none;
		}
	}
</style>

<script lang="ts" module>
	/** One watched variable as a day's `value` snippet gets it. */
	export interface WatchEntry {
		name: string;
		value: unknown;
		mine: boolean;
	}
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import { slide } from 'svelte/transition';
	import WatchValue from './WatchValue.svelte';

	/**
	 * The watch: the code's important variables, under their names in the code, always in view, like a
	 * debugger's watch pane on a terminal. Numbers roll on odometer wheels; a day can draw values its own
	 * way (`value`, which may use `WatchValue` for the ones it leaves alone). On the developer's input a
	 * value the trace recorded as null was withheld there (an answer), and shows as hidden. A variable
	 * that comes or goes with a chapter slides open or shut, its spacing with it, so the others glide aside.
	 * On a phone the names stand above their values so the watch stays one row.
	 */
	let {
		entries,
		value,
		mine = false
	}: { entries: readonly { name: string; value: unknown }[]; value?: Snippet<[WatchEntry]>; mine?: boolean } = $props();

	/** Slides a variable open or shut and fades it with the slide, so a half shut name never reads as a fragment. */
	function fold(node: Element, params: { duration: number }) {
		const s = slide(node, { ...params, axis: 'x' });
		return { ...s, css: (t: number, u: number) => `${s.css?.(t, u) ?? ''};opacity:${t * t}` };
	}
</script>

<dl class="watch" aria-label="Variables">
	{#each entries as entry (entry.name)}
		<div class="var" transition:fold={{ duration: prefersReducedMotion.current ? 0 : 320 }}>
			<dt>{entry.name}</dt>
			<dd>
				{#if value}
					{@render value({ ...entry, mine })}
				{:else}
					<WatchValue value={entry.value} {mine} />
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
		row-gap: 6px;
		margin: 0;
		min-height: 34px;
	}
	.var {
		display: inline-flex;
		white-space: nowrap;
		margin-right: 22px;
		align-items: center;
		gap: 8px;
		/* While a variable slides shut its box narrows; its value folds away inside it instead of
		   spilling over the variable that slides open beside it. */
		overflow: hidden;
	}
	dt {
		font-family: var(--mono);
		font-size: 12px;
		color: var(--cool-b);
		white-space: nowrap;
		overflow: hidden;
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
	/* On a phone each name stands above its value, so a chapter's watch stays one row: entries never
	   wrap to another row as others come or go, and the stage above keeps its height. */
	@media (max-width: 560px) {
		.watch {
			flex-wrap: nowrap;
			overflow: hidden;
			min-height: 46px;
		}
		.var {
			flex-direction: column;
			align-items: flex-start;
			gap: 3px;
			margin-right: 18px;
		}
		dt::after {
			content: none;
		}
		dd {
			font-size: 18px;
		}
	}
</style>

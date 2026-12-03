<script lang="ts" generics="V">
	import type { ComponentProps, Snippet } from 'svelte';
	import Counter from '../meter/Counter.svelte';
	import Progress from '../meter/Progress.svelte';
	import StacksSpace from '../space/Stacks.svelte';
	import type { StackMove } from '../space/stacks';
	import type { Tone } from '../surface/ascii';
	import Scene from './Scene.svelte';

	/**
	 * Crate moves and queues: the Stacks space (a crane lifts each crate clear, carries it and drops it)
	 * with a count of moves done and, given `total`, how far through the list it is. Thin by design: the
	 * motion is all in Stacks; this adds the meters and the places to dress it.
	 */
	let {
		stacks,
		move = null,
		moves,
		total,
		labels,
		text,
		tone,
		label,
		stacksProps,
		counterProps,
		crate,
		meters
	}: {
		/** Each column bottom first. */
		stacks: readonly (readonly V[])[];
		/** The move that led to `stacks`; the crane plays it. */
		move?: StackMove | null;
		/** Moves done so far. */
		moves: number;
		total?: number;
		labels?: readonly string[];
		text?: (value: V) => string;
		tone?: (value: V) => Tone | undefined;
		label: string;
		stacksProps?: Partial<ComponentProps<typeof StacksSpace<V>>>;
		counterProps?: Partial<ComponentProps<typeof Counter>>;
		/** A crate's face (see Stacks). */
		crate?: Snippet<[{ value: V; size: number; lifted: boolean }]>;
		meters?: Snippet<[{ moves: number; total: number | undefined }]>;
	} = $props();
</script>

{#snippet readout()}
	{#if meters}{@render meters({ moves, total })}{:else}
		<Counter label="moves" value={moves} digits={String(total ?? 9).length} {...counterProps} />
		{#if total}<Progress value={moves / total} blocks={Math.min(16, total)} />{/if}
	{/if}
{/snippet}

<Scene meters={readout}>
	<StacksSpace {stacks} {move} {labels} {text} {tone} {label} {crate} {...stacksProps} />
</Scene>

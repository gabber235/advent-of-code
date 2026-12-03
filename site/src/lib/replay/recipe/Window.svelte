<script lang="ts" generics="V">
	import type { ComponentProps, Snippet } from 'svelte';
	import Counter from '../meter/Counter.svelte';
	import Tape from '../space/Tape.svelte';
	import type { Window as Run } from '../space/tape';
	import type { Tone } from '../surface/ascii';
	import type { Hidden } from '../timeline/redact';
	import Scene from './Scene.svelte';

	/**
	 * A window sliding along a stream (unique runs, sums over a run, the first marker): a Tape pulled
	 * along under its reader, the window's leading edge moving first and its trailing edge following,
	 * cells inside it lit, and readouts of where the window is and how wide. Thin by design: the motion is
	 * all in Tape.
	 */
	let {
		cells,
		window,
		cursor,
		text,
		tone,
		inside = 'ice',
		outside = 'dim',
		label,
		tapeProps,
		counterProps,
		meters
	}: {
		cells: readonly V[];
		window: Run;
		/** The reader head; by default the window's newest cell. */
		cursor?: number | null;
		text?: (value: V, index: number) => string | Hidden;
		/** A cell's tone; by default `inside` within the window and `outside` beyond it. */
		tone?: (value: V, index: number) => Tone | undefined;
		inside?: Tone;
		outside?: Tone;
		label: string;
		tapeProps?: Partial<ComponentProps<typeof Tape<V>>>;
		counterProps?: Partial<ComponentProps<typeof Counter>>;
		meters?: Snippet<[{ at: number; width: number }]>;
	} = $props();

	const lit = (_: V, i: number): Tone => (i >= window.from && i < window.to ? inside : outside);
</script>

{#snippet readout()}
	{#if meters}{@render meters({ at: window.to, width: window.to - window.from })}{:else}
		<Counter label="read" value={window.to} digits={String(cells.length).length} {...counterProps} />
		<Counter label="width" value={window.to - window.from} tone="warm" {...counterProps} />
	{/if}
{/snippet}

<Scene meters={readout}>
	<Tape {cells} {window} cursor={cursor === undefined ? window.to - 1 : cursor} {text} tone={tone ?? lit} {label} {...tapeProps} />
</Scene>

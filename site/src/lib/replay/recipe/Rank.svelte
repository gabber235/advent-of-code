<script lang="ts" generics="V">
	import type { ComponentProps, Snippet } from 'svelte';
	import Counter from '../meter/Counter.svelte';
	import { DURATION } from '../motion/motion';
	import Tape from '../space/Tape.svelte';
	import type { Window } from '../space/tape';
	import type { Tone } from '../surface/ascii';
	import type { Hidden } from '../timeline/redact';
	import Scene from './Scene.svelte';

	/**
	 * Sorting and ranking (an insertion, a swap, the top N): cards in a row that are carried into order
	 * like cards on a table (Tape's `carry: 'hoist'`: a run shifting one place slides, a card that moves
	 * further is lifted over the rest), a frame on the cards being compared, the part already in order
	 * lit, and counts of compares and moves. Give each card a unique `keyOf` so it is followed as it moves.
	 */
	let {
		cards,
		keyOf,
		focus = null,
		sorted = null,
		compares,
		moves,
		text,
		tone,
		label,
		tapeProps,
		counterProps,
		meters
	}: {
		cards: readonly V[];
		keyOf: (card: V) => unknown;
		/** The cards being looked at now. */
		focus?: Window | null;
		/** The run already in its final order. */
		sorted?: Window | null;
		compares: number;
		moves: number;
		text?: (card: V, index: number) => string | Hidden;
		/** A card's tone; by default warm once in `sorted`, cool before. */
		tone?: (card: V, index: number) => Tone | undefined;
		label: string;
		tapeProps?: Partial<ComponentProps<typeof Tape<V>>>;
		counterProps?: Partial<ComponentProps<typeof Counter>>;
		meters?: Snippet<[{ compares: number; moves: number }]>;
	} = $props();

	const done = (_: V, i: number): Tone => (sorted && i >= sorted.from && i < sorted.to ? 'warm' : 'cool');
</script>

{#snippet readout()}
	{#if meters}{@render meters({ compares, moves })}{:else}
		<Counter label="compares" value={compares} digits={2} {...counterProps} />
		<Counter label="moves" value={moves} digits={2} tone="warm" {...counterProps} />
	{/if}
{/snippet}

<Scene meters={readout}>
	<Tape cells={cards} {keyOf} carry="hoist" duration={DURATION.small * 3} window={focus} {text} tone={tone ?? done} numbers={false} {label} {...tapeProps} />
</Scene>

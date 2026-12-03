<script lang="ts">
	import type { ComponentProps, Snippet } from 'svelte';
	import Counter from '../meter/Counter.svelte';
	import NumberLine from '../space/NumberLine.svelte';
	import type { LinePoint, LineSpan } from '../space/numberLine';
	import Scene from './Scene.svelte';

	/**
	 * Ranges on a number line (seed maps, intervals, ID ranges): the ranges in their lanes, the rules that
	 * act on them (a map's ranges) in lanes below, and how many ranges there are and how much they cover.
	 * Follow ranges by `key` and NumberLine slides, splits (`key.0`, `key.1`), welds and draws them; use
	 * `splitSpan`, `shiftSpan` and `mergeSpans` to make the next step's ranges.
	 */
	let {
		domain,
		scale = 'linear',
		ranges,
		rules = [],
		points = [],
		lanes,
		ruleLanes,
		covered,
		label,
		lineProps,
		counterProps,
		meters
	}: {
		domain: readonly [number, number];
		scale?: 'linear' | 'log';
		ranges: readonly LineSpan[];
		/** Spans drawn under the ranges, their `lane` counted from the first lane below the ranges. */
		rules?: readonly LineSpan[];
		points?: readonly LinePoint[];
		/** Lanes the ranges use; by default as many as they need now. Pin it when that changes over a run. */
		lanes?: number;
		/** Lanes kept for rules; by default as many as they need now. Pin it so a rule that leaves switches off in its own lane. */
		ruleLanes?: number;
		/** The covered meter's value; by default the summed length of the ranges. */
		covered?: number;
		label: string;
		lineProps?: Partial<ComponentProps<typeof NumberLine>>;
		counterProps?: Partial<ComponentProps<typeof Counter>>;
		meters?: Snippet<[{ count: number; covered: number }]>;
	} = $props();

	const top = $derived(lanes ?? Math.max(1, ...ranges.map((s) => (s.lane ?? 0) + 1)));
	const below = $derived(rules.map((s, i) => ({ ...s, key: s.key ?? `rule ${i}`, lane: top + (s.lane ?? 0), tone: s.tone ?? ('dim' as const) })));
	const sum = $derived(covered ?? ranges.reduce((n, s) => n + Math.max(0, s.to - s.from), 0));
	const rows = $derived(top + (ruleLanes ?? Math.max(0, ...below.map((s) => s.lane + 1 - top))));
</script>

{#snippet readout()}
	{#if meters}{@render meters({ count: ranges.length, covered: sum })}{:else}
		<Counter label="ranges" value={ranges.length} {...counterProps} />
		<Counter label="covered" value={sum} tone="warm" {...counterProps} />
	{/if}
{/snippet}

<Scene meters={readout}>
	<NumberLine {domain} {scale} spans={[...ranges, ...below]} {points} lanes={rows} {label} {...lineProps} />
</Scene>

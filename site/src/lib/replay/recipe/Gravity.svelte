<script lang="ts" module>
	import type { Ink } from '../mark/tone';
	import type { Pos } from '../space/space';

	/** A thing on its way down: from where it let go to where it rests, `t` (0 to 1) through its fall. */
	export interface Falling {
		key: string | number;
		from: Pos;
		to: Pos;
		t: number;
		tone?: Ink;
	}
</script>

<script lang="ts">
	import type { ComponentProps, Snippet } from 'svelte';
	import Agent from '../mark/Agent.svelte';
	import Fill from '../mark/Fill.svelte';
	import Counter from '../meter/Counter.svelte';
	import Grid2D from '../space/Grid2D.svelte';
	import Scene from './Scene.svelte';

	/**
	 * Things falling on a grid until they settle (sand, rocks, bricks): the ground, what has settled, each
	 * falling thing dropping under its weight and squashing as it lands (Agent's `fall`; pass
	 * `agentProps={{ soft: false }}` for hard things), and a count of what has settled. Each faller carries
	 * its own `t`, so several can be in the air at once; a block lands the size of a settled cell, so it
	 * hands over without a jump.
	 */
	let {
		cols,
		rows,
		walls = [],
		settled = [],
		falling = [],
		count,
		countLabel = 'settled',
		label,
		gridProps,
		agentProps,
		counterProps,
		ground,
		faller,
		marks,
		overlay,
		meters
	}: {
		cols: number;
		rows: number;
		walls?: readonly Pos[];
		/** What has come to rest. */
		settled?: readonly (Pos & { ink?: Ink })[];
		falling?: readonly Falling[];
		/** The meter's value; by default how many have settled. */
		count?: number;
		countLabel?: string;
		label: string;
		gridProps?: Partial<ComponentProps<typeof Grid2D>>;
		agentProps?: Partial<ComponentProps<typeof Agent>>;
		counterProps?: Partial<ComponentProps<typeof Counter>>;
		ground?: Snippet<[{ walls: readonly Pos[] }]>;
		/** One falling thing, in cell units; by default a block that drops and squashes. */
		faller?: Snippet<[{ falling: Falling }]>;
		marks?: Snippet;
		overlay?: Snippet<[{ cellBox: (p: Pos) => string }]>;
		meters?: Snippet<[{ count: number }]>;
	} = $props();

	const shown = $derived(count ?? settled.length);
</script>

{#snippet readout()}
	{#if meters}{@render meters({ count: shown })}{:else}<Counter label={countLabel} value={shown} digits={2} {...counterProps} />{/if}
{/snippet}

<Scene meters={readout}>
	<Grid2D {cols} {rows} {label} {overlay} {...gridProps}>
		{#if ground}{@render ground({ walls })}{:else}<Fill cells={walls} tone="line" />{/if}
		<Fill cells={settled} tone="warm" />
		{#each falling as f (f.key)}
			{#if faller}{@render faller({ falling: f })}{:else}<Agent from={f.from} to={f.to} t={f.t} tone={f.tone} mode="fall" trailLength={0} size={1 / 0.7} {...agentProps} />{/if}
		{/each}
		{@render marks?.()}
	</Grid2D>
</Scene>

<script lang="ts" module>
	import type { Ink } from '../mark/tone';
	import type { Pos } from '../space/space';

	/** A line (an equation, a path) drawn from `from` toward `to` up to `progress`. */
	export interface SolveLine {
		key: string | number;
		from: Pos;
		to: Pos;
		progress?: number;
		tone?: Ink;
		dashed?: boolean;
	}

	/** Where lines meet (a solution), struck `t` (0 to 1) into its flare. */
	export interface SolveHit {
		key: string | number;
		at: Pos;
		t?: number;
		tone?: Ink;
	}
</script>

<script lang="ts">
	import type { ComponentProps, Snippet } from 'svelte';
	import Counter from '../meter/Counter.svelte';
	import Crossing from '../space/Crossing.svelte';
	import Line from '../space/Line.svelte';
	import Plane from '../space/Plane.svelte';
	import Scene from './Scene.svelte';

	/**
	 * Lines or equations meeting (linear systems, intersections, paths that cross): a Plane fitted to the
	 * lines, each drawn by the beam from one end, a flare where two meet that leaves a small cross, and a
	 * count of meetings found. `segmentIntersection` and `lineIntersection` give the points.
	 */
	let {
		lines,
		hits = [],
		fit,
		aspect = 1.6,
		flipY = false,
		label,
		planeProps,
		counterProps,
		line,
		hit,
		marks,
		meters
	}: {
		lines: readonly SolveLine[];
		hits?: readonly SolveHit[];
		/** Points the view fits; by default every line's ends and every hit. Pin it so the view stays still. */
		fit?: readonly Pos[];
		aspect?: number;
		flipY?: boolean;
		label: string;
		planeProps?: Partial<ComponentProps<typeof Plane>>;
		counterProps?: Partial<ComponentProps<typeof Counter>>;
		/** One line, in plane units; by default a beam drawn line. */
		line?: Snippet<[SolveLine]>;
		/** One meeting; by default a flare that leaves a cross. */
		hit?: Snippet<[SolveHit]>;
		marks?: Snippet;
		meters?: Snippet<[{ found: number }]>;
	} = $props();

	const view = $derived(fit ?? [...lines.flatMap((l) => [l.from, l.to]), ...hits.map((h) => h.at)]);
</script>

{#snippet readout()}
	{#if meters}{@render meters({ found: hits.length })}{:else}<Counter label="met" value={hits.length} digits={2} tone="warm" {...counterProps} />{/if}
{/snippet}

<Scene meters={readout}>
	<Plane fit={view} {aspect} {flipY} {label} {...planeProps}>
		{#each lines as l (l.key)}
			{#if line}{@render line(l)}{:else}<Line from={l.from} to={l.to} progress={l.progress ?? 1} tone={l.tone ?? 'mid'} dashed={l.dashed} />{/if}
		{/each}
		{#each hits as h (h.key)}
			{#if hit}{@render hit(h)}{:else}<Crossing at={h.at} t={h.t ?? 1} tone={h.tone ?? 'warm'} />{/if}
		{/each}
		{@render marks?.()}
	</Plane>
</Scene>

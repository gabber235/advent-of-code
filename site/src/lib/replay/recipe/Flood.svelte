<script lang="ts" module>
	import type { Ink } from '../mark/tone';
	import type { Pos } from '../space/space';

	/** A region found: its cells, traced and scanned in up to `progress`. */
	export interface FloodRegion {
		key: string | number;
		cells: readonly Pos[];
		progress?: number;
		tone?: Ink;
	}
</script>

<script lang="ts">
	import type { ComponentProps, Snippet } from 'svelte';
	import Fill from '../mark/Fill.svelte';
	import Frontier from '../mark/Frontier.svelte';
	import Region from '../mark/Region.svelte';
	import Counter from '../meter/Counter.svelte';
	import Grid2D from '../space/Grid2D.svelte';
	import Scene from './Scene.svelte';

	/**
	 * Flood fill on a grid (regions, inside and outside): walls, the fill spreading as a glowing edge, each
	 * region found traced and scanned in with its perimeter written on its edge, and counts of regions and
	 * of the cells filled. `layer` is how far the fill has come; pass it fractional for a smooth edge.
	 */
	let {
		cols,
		rows,
		walls = [],
		reached = [],
		layer = 0,
		regions = [],
		perimeter = (n) => String(n),
		label,
		gridProps,
		frontierProps,
		regionProps,
		counterProps,
		ground,
		marks,
		overlay,
		meters
	}: {
		cols: number;
		rows: number;
		walls?: readonly Pos[];
		/** Every cell the fill reaches, with the layer it reaches it at. */
		reached?: readonly (Pos & { layer: number })[];
		layer?: number;
		regions?: readonly FloodRegion[];
		/** The label on a region's edge, from its perimeter; `null` for none. */
		perimeter?: ((n: number) => string) | null;
		label: string;
		gridProps?: Partial<ComponentProps<typeof Grid2D>>;
		frontierProps?: Partial<ComponentProps<typeof Frontier>>;
		regionProps?: Partial<ComponentProps<typeof Region>>;
		counterProps?: Partial<ComponentProps<typeof Counter>>;
		ground?: Snippet<[{ walls: readonly Pos[] }]>;
		marks?: Snippet;
		overlay?: Snippet<[{ cellBox: (p: Pos) => string }]>;
		meters?: Snippet<[{ regions: number; filled: number }]>;
	} = $props();

	const depth = $derived(Math.floor(layer));
	const filled = $derived(reached.filter((c) => c.layer <= depth).length);
</script>

{#snippet readout()}
	{#if meters}{@render meters({ regions: regions.length, filled })}{:else}
		<Counter label="regions" value={regions.length} {...counterProps} />
		<Counter label="filled" value={filled} digits={2} tone="warm" {...counterProps} />
	{/if}
{/snippet}

<Scene meters={readout}>
	<Grid2D {cols} {rows} {label} {overlay} {...gridProps}>
		{#if ground}{@render ground({ walls })}{:else}<Fill cells={walls} tone="line" />{/if}
		<Frontier cells={reached} {layer} {...frontierProps} />
		{#each regions as r (r.key)}
			<Region cells={r.cells} progress={r.progress} tone={r.tone} label={perimeter ?? undefined} {...regionProps} />
		{/each}
		{@render marks?.()}
	</Grid2D>
</Scene>

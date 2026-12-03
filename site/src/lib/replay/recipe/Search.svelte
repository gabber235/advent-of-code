<script lang="ts">
	import type { ComponentProps, Snippet } from 'svelte';
	import Cursor from '../mark/Cursor.svelte';
	import Fill from '../mark/Fill.svelte';
	import Frontier from '../mark/Frontier.svelte';
	import Path from '../mark/Path.svelte';
	import Counter from '../meter/Counter.svelte';
	import Grid2D from '../space/Grid2D.svelte';
	import type { Pos } from '../space/space';
	import Scene from './Scene.svelte';

	/**
	 * A search on a grid (BFS, Dijkstra, A*, a longest path): walls, the edge glowing as it spreads with
	 * what it covered dimmed behind, the route drawn once found, and a count of cells reached. `layer` is
	 * how far the search has come; pass it fractional (`step + player.progress`) so the edge moves smoothly.
	 */
	let {
		cols,
		rows,
		walls = [],
		reached,
		layer,
		route = [],
		progress = 1,
		head = null,
		count,
		countLabel = 'reached',
		label,
		gridProps,
		frontierProps,
		pathProps,
		counterProps,
		ground,
		marks,
		overlay,
		meters
	}: {
		cols: number;
		rows: number;
		walls?: readonly Pos[];
		/** Every cell the search reaches, with the layer (depth, or pop order) it reaches it at. */
		reached: readonly (Pos & { layer: number })[];
		layer: number;
		/** The route found; drawn up to `progress`. */
		route?: readonly Pos[];
		progress?: number;
		/** The cell the code looks at now. */
		head?: Pos | null;
		/** The meter's value; by default the cells reached so far. */
		count?: number;
		countLabel?: string;
		label: string;
		gridProps?: Partial<ComponentProps<typeof Grid2D>>;
		frontierProps?: Partial<ComponentProps<typeof Frontier>>;
		pathProps?: Partial<ComponentProps<typeof Path>>;
		counterProps?: Partial<ComponentProps<typeof Counter>>;
		/** What lies under the search; by default the walls. */
		ground?: Snippet<[{ walls: readonly Pos[] }]>;
		/** SVG marks on top, in cell units: a sprite at the head, a goal flag. */
		marks?: Snippet<[{ head: Pos | null }]>;
		overlay?: Snippet<[{ cellBox: (p: Pos) => string }]>;
		meters?: Snippet<[{ count: number }]>;
	} = $props();

	const depth = $derived(Math.floor(layer));
	const shown = $derived(count ?? reached.filter((c) => c.layer <= depth).length);
</script>

{#snippet readout()}
	{#if meters}{@render meters({ count: shown })}{:else}<Counter label={countLabel} value={shown} digits={2} {...counterProps} />{/if}
{/snippet}

<Scene meters={readout}>
	<Grid2D {cols} {rows} {label} {overlay} {...gridProps}>
		{#if ground}{@render ground({ walls })}{:else}<Fill cells={walls} tone="line" />{/if}
		<Frontier cells={reached} {layer} {...frontierProps} />
		{#if route.length && progress > 0}<Path points={route} {progress} {...pathProps} />{/if}
		{#if marks}{@render marks({ head })}{:else if head}<Cursor at={head} />{/if}
	</Grid2D>
</Scene>

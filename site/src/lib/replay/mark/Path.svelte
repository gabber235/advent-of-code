<script lang="ts">
	import { useSpace, type Pos } from '../space/space';
	import { partialPath, pathD } from './path';
	import { css, type Ink } from './tone';

	/**
	 * A route through the space, drawn by a beam: `progress` (0 to 1) of its length is lit, with a bright
	 * head where the beam is now. At 1 it is the whole route, glowing.
	 */
	let { points, progress = 1, tone = 'warm', width = 0.3 }: { points: readonly Pos[]; progress?: number; tone?: Ink; width?: number } = $props();

	const space = useSpace();
	const placed = $derived(points.map((p) => space.place(p)));
	const shown = $derived(partialPath(placed, space.reduced ? 1 : progress));
	const head = $derived(!space.reduced && progress < 1 ? shown.at(-1) : undefined);
</script>

<g style:color={css(tone)}>
	<path d={pathD(shown)} stroke-width={space.unit * width} />
	{#if head}<rect class="head" x={head.x - space.unit * 0.3} y={head.y - space.unit * 0.3} width={space.unit * 0.6} height={space.unit * 0.6} />{/if}
</g>

<style>
	path {
		fill: none;
		stroke: currentColor;
		stroke-linejoin: miter;
		stroke-linecap: square;
		filter: drop-shadow(0 0 0.25px currentColor) drop-shadow(0 0 0.8px currentColor);
	}
	.head {
		fill: white;
		shape-rendering: crispEdges;
		filter: drop-shadow(0 0 0.4px currentColor) drop-shadow(0 0 1px currentColor);
	}
</style>

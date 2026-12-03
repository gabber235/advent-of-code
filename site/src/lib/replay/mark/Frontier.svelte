<script lang="ts">
	import { cellCorners, pointsAttr, useSpace, type Pos } from '../space/space';
	import { frontierAt, splitFrontier, FRONTIER_GLOW } from './frontier';
	import { css, token, type Ink } from './tone';

	/**
	 * The edge of a search and what it has covered. Each cell carries the `layer` the search reached it
	 * at; `layer` is how far the search has come (fractional while it advances). Cells glow as the edge
	 * passes, struck too bright and settling like phosphor, and stay dim behind it. Paints on a canvas
	 * when the space has one, so a whole 150 by 150 search stays smooth.
	 */
	let {
		cells,
		layer,
		tone = 'ice',
		visitedTone = 'dim',
		width = FRONTIER_GLOW
	}: { cells: readonly (Pos & { layer: number })[]; layer: number; tone?: Ink; visitedTone?: Ink; width?: number } = $props();

	const space = useSpace();
	const painted = !!space.addPaint;
	const split = $derived(splitFrontier(cells, space.reduced ? Infinity : layer, width));
	const glowOf = (c: { layer: number }) => frontierAt(c.layer, layer, { width, reduced: space.reduced }).glow;

	$effect(() =>
		space.addPaint?.((p) => {
			const dim = token(visitedTone);
			const hot = token(tone);
			for (const c of split.visited) p.cell(c.x, c.y, dim);
			for (const c of split.frontier) {
				const g = glowOf(c);
				p.alpha(1);
				p.cell(c.x, c.y, dim);
				p.alpha(Math.min(1, g));
				p.cell(c.x, c.y, hot);
				if (g > 0.75) {
					p.alpha((g - 0.75) * 2.4);
					p.cell(c.x, c.y, '#ffffff');
				}
			}
		})
	);
</script>

{#if !painted}
	<g>
		{#each split.visited as c, i (i)}<polygon points={pointsAttr(cellCorners(space, c))} fill={css(visitedTone)} />{/each}
		{#each split.frontier as c, i (i)}
			<polygon points={pointsAttr(cellCorners(space, c))} fill={css(visitedTone)} />
			<polygon points={pointsAttr(cellCorners(space, c))} fill={css(tone)} opacity={glowOf(c)} />
		{/each}
	</g>
{/if}

<style>
	polygon {
		shape-rendering: crispEdges;
	}
</style>

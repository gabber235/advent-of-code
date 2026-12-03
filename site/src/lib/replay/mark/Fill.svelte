<script lang="ts">
	import { cellCorners, pointsAttr, useSpace, type Pos } from '../space/space';
	import { css, token, type Ink } from './tone';

	/**
	 * Cells coloured by state: walls, sand, lit tiles. Each cell takes its own `ink` or the mark's `tone`.
	 * A dense board passes `grid` (row-major values through a palette) instead. On a space with a canvas
	 * (Grid2D) it paints there, so thousands of cells cost one image; elsewhere it draws SVG cells.
	 */
	let {
		cells = [],
		grid,
		tone = 'cool',
		alpha = 1
	}: {
		cells?: readonly (Pos & { ink?: Ink })[];
		grid?: { values: ArrayLike<number>; palette: readonly (Ink | undefined)[] };
		tone?: Ink;
		alpha?: number;
	} = $props();

	const space = useSpace();
	const painted = !!space.addPaint;

	$effect(() =>
		space.addPaint?.((p) => {
			p.alpha(alpha);
			if (grid) p.grid(grid.values, grid.palette.map((c) => c && token(c)));
			const base = token(tone);
			for (const c of cells) p.cell(c.x, c.y, c.ink ? token(c.ink) : base);
		})
	);
</script>

{#if !painted}
	<g opacity={alpha}>
		{#each cells as c, i (i)}
			<polygon points={pointsAttr(cellCorners(space, c))} fill={css(c.ink ?? tone)} />
		{/each}
	</g>
{/if}

<style>
	polygon {
		shape-rendering: crispEdges;
	}
</style>

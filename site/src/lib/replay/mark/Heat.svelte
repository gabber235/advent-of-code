<script lang="ts">
	import { cellCorners, pointsAttr, useSpace, type Pos } from '../space/space';
	import { HEAT_RAMP, heatIndex } from './heat';
	import { css, token, type Ink } from './tone';

	/**
	 * Cells coloured by value along a ramp, dim to cool to warm: how often a tile was crossed, a
	 * distance, a count. `min` and `max` default to the values' own range. Paints on a canvas when the
	 * space has one.
	 */
	let {
		cells,
		min,
		max,
		ramp = HEAT_RAMP,
		alpha = 1
	}: { cells: readonly (Pos & { value: number })[]; min?: number; max?: number; ramp?: readonly Ink[]; alpha?: number } = $props();

	const space = useSpace();
	const painted = !!space.addPaint;
	const lo = $derived(min ?? Math.min(...cells.map((c) => c.value)));
	const hi = $derived(max ?? Math.max(...cells.map((c) => c.value)));
	const ink = (v: number) => ramp[heatIndex(v, lo, hi, ramp.length)];

	$effect(() =>
		space.addPaint?.((p) => {
			p.alpha(alpha);
			for (const c of cells) p.cell(c.x, c.y, token(ink(c.value)));
		})
	);
</script>

{#if !painted}
	<g opacity={alpha}>
		{#each cells as c, i (i)}
			<polygon points={pointsAttr(cellCorners(space, c))} fill={css(ink(c.value))} />
		{/each}
	</g>
{/if}

<style>
	polygon {
		shape-rendering: crispEdges;
	}
</style>

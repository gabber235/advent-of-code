<script lang="ts">
	import { steps } from '../motion/motion';
	import { cellCorners, pointsAttr, useSpace, type Pos } from '../space/space';
	import { pathD } from './path';
	import { outline, perimeter } from './region';
	import { css, type Ink } from './tone';

	/**
	 * An area of cells with its outline: the beam traces the border (holes too) over `progress` 0 to 0.7,
	 * then the inside fills in rows as the beam scans down. `label` (a word or a number, such as the
	 * perimeter) sits on the top edge once the outline closes; `perimeter` is passed to it.
	 */
	let {
		cells,
		progress = 1,
		tone = 'mid',
		fillOpacity = 0.22,
		label
	}: { cells: readonly Pos[]; progress?: number; tone?: Ink; fillOpacity?: number; label?: (perimeter: number) => string } = $props();

	const space = useSpace();
	const p = $derived(space.reduced ? 1 : Math.max(0, Math.min(1, progress)));
	const trace = $derived(Math.min(1, p / 0.7));
	const scan = $derived(steps(8)(Math.max(0, (p - 0.7) / 0.3)));
	const loops = $derived(outline(cells).map((loop) => loop.map((c) => space.corner(c))));
	const top = $derived(cells.length ? Math.min(...cells.map((c) => c.y)) : 0);
	const bottom = $derived(cells.length ? Math.max(...cells.map((c) => c.y)) : 0);
	const scanRow = $derived(top + (bottom - top + 1) * scan);
	const labelAt = $derived.by(() => {
		const row = cells.filter((c) => c.y === top);
		const x = row.length ? Math.min(...row.map((c) => c.x)) : 0;
		return space.corner({ x, y: top });
	});
</script>

<g style:color={css(tone)}>
	{#each cells as c, i (i)}
		{#if c.y < scanRow}<polygon points={pointsAttr(cellCorners(space, c))} opacity={fillOpacity} />{/if}
	{/each}
	{#each loops as loop, i (i)}
		<path d="{pathD(loop)}Z" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset={1 - trace} stroke-width={space.unit * 0.16} />
	{/each}
	{#if label && trace >= 1}
		<text x={labelAt.x + space.unit * 0.1} y={labelAt.y - space.unit * 0.2} font-size={space.unit * 1.1}>{label(perimeter(cells))}</text>
	{/if}
</g>

<style>
	polygon {
		fill: currentColor;
		shape-rendering: crispEdges;
	}
	path {
		fill: none;
		stroke: currentColor;
		stroke-linejoin: miter;
		filter: drop-shadow(0 0 0.3px currentColor);
	}
	text {
		fill: currentColor;
		font-family: var(--pixel);
	}
</style>

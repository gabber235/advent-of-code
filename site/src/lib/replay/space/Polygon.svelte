<script lang="ts">
	import { steps } from '../motion/motion';
	import { partialPath } from '../mark/path';
	import { css, type Ink } from '../mark/tone';
	import { pointsAttr, useSpace, type Pos } from './space';

	/**
	 * A polygon, drawn the way a vector CRT draws: the beam traces the outline (a bright head leads it),
	 * then the inside fills row by row as the beam scans down. `progress` runs both: the outline over the
	 * first 70%, the fill over the rest. Works in any space; made for Plane.
	 */
	let {
		points,
		progress = 1,
		tone = 'cool',
		fill = tone,
		fillOpacity = 0.16
	}: { points: readonly Pos[]; progress?: number; tone?: Ink; fill?: Ink | null; fillOpacity?: number } = $props();

	const space = useSpace();
	const id = $props.id();
	const placed = $derived(points.map((p) => space.place(p)));
	const p = $derived(space.reduced ? 1 : Math.max(0, Math.min(1, progress)));
	const line = $derived(Math.min(1, p / 0.7));
	const scan = $derived(steps(10)(Math.max(0, (p - 0.7) / 0.3)));
	const head = $derived(line < 1 && placed.length ? partialPath([...placed, placed[0]], line).at(-1) : undefined);
	const box = $derived.by(() => {
		const ys = placed.map((q) => q.y);
		const xs = placed.map((q) => q.x);
		return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
	});
</script>

{#if fill && scan > 0}
	<clipPath id="scan-{id}"><rect x={box.x - space.unit} y={box.y} width={box.w + 2 * space.unit} height={box.h * scan} /></clipPath>
	<polygon points={pointsAttr(placed)} fill={css(fill)} fill-opacity={fillOpacity} clip-path="url(#scan-{id})" />
{/if}
{#if line > 0}
	<polygon
		class="edge"
		points={pointsAttr(placed)}
		pathLength="1"
		stroke-dasharray="1 1"
		stroke-dashoffset={1 - line}
		stroke={css(tone)}
		stroke-width={space.unit * 0.3}
		style:color={css(tone)}
	/>
{/if}
{#if head}
	<circle class="head" cx={head.x} cy={head.y} r={space.unit * 0.55} style:color={css(tone)} />
{/if}

<style>
	.edge {
		fill: none;
		stroke-linejoin: miter;
		filter: drop-shadow(0 0 2px currentColor);
	}
	.head {
		fill: white;
		filter: drop-shadow(0 0 3px currentColor) drop-shadow(0 0 8px currentColor);
	}
</style>

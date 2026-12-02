<script lang="ts">
	import type { Snippet } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import type { Point } from '../motion/motion';
	import { fitView, niceStep, type View } from './plane';
	import { setSpace, type Space } from './space';

	/**
	 * Continuous coordinates for geometry: polygons, lines, points and where they cross. The view fits
	 * `fit` (every point that must show) with even padding, or takes a fixed `view`; a faint oscilloscope
	 * graticule runs behind at a round step. `flipY` puts y up, as maths draws it; the default keeps
	 * puzzle coordinates, y down.
	 */
	let {
		fit = [],
		view: fixed,
		aspect,
		pad = 0.08,
		flipY = false,
		graticule = true,
		reduced = prefersReducedMotion.current,
		label,
		children
	}: {
		fit?: readonly Point[];
		view?: View;
		/** Width over height of the drawing; defaults to the fitted points' own. */
		aspect?: number;
		pad?: number;
		flipY?: boolean;
		graticule?: boolean;
		reduced?: boolean;
		label: string;
		children?: Snippet;
	} = $props();

	const view = $derived(fixed ?? fitView(fit, { pad, aspect }));
	const unit = $derived(Math.max(view.w, view.h) / 64);
	// Screen y of a data y: flipped about the view's middle so the same box shows.
	const sy = (y: number) => (flipY ? 2 * view.y + view.h - y : y);

	const lines = $derived.by(() => {
		if (!graticule) return { xs: [], ys: [] };
		const step = niceStep(Math.max(view.w, view.h));
		const range = (lo: number, hi: number) => {
			const out: number[] = [];
			for (let v = Math.ceil(lo / step) * step; v <= hi && out.length < 200; v += step) out.push(+v.toPrecision(12));
			return out;
		};
		return { xs: range(view.x, view.x + view.w), ys: range(view.y, view.y + view.h) };
	});

	const space: Space = {
		kind: 'plane',
		place: (p) => ({ x: p.x, y: sy(p.y) }),
		corner: (p) => ({ x: p.x, y: sy(p.y) }),
		get unit() {
			return unit;
		},
		toward: (_, to) => to,
		copies: (p) => [p],
		get reduced() {
			return reduced;
		}
	};
	setSpace(space);
</script>

<svg class="plane" viewBox="{view.x} {view.y} {view.w} {view.h}" style:aspect-ratio="{view.w} / {view.h}" role="img" aria-label={label}>
	{#if graticule}
		<g class="graticule">
			{#each lines.xs as x (x)}<line x1={x} x2={x} y1={view.y} y2={view.y + view.h} class:axis={x === 0} />{/each}
			{#each lines.ys as y (y)}<line y1={sy(y)} y2={sy(y)} x1={view.x} x2={view.x + view.w} class:axis={y === 0} />{/each}
		</g>
	{/if}
	{@render children?.()}
</svg>

<style>
	.plane {
		display: block;
		width: 100%;
		max-height: 100%;
		overflow: visible;
	}
	.graticule line {
		stroke: var(--line);
		stroke-width: 1px;
		stroke-dasharray: 1 3;
		opacity: 0.8;
		vector-effect: non-scaling-stroke;
	}
	.graticule line.axis {
		stroke: var(--dim);
		stroke-dasharray: none;
	}
</style>

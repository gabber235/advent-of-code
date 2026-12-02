<script lang="ts">
	import { easeOut, glowLevel } from '../motion/motion';
	import { useSpace, type Pos } from '../space/space';
	import { css, type Ink } from './tone';

	/**
	 * Brackets around the cells the code is reading now, locking on like a reticle: at `t` 0 they snap
	 * in from a little way out, overshoot the glow and settle. Pass a new `t` from 0 on every change.
	 */
	let { cells, t = 1, tone = 'warm' }: { cells: readonly Pos[]; t?: number; tone?: Ink } = $props();

	const space = useSpace();
	const k = $derived(space.reduced ? 1 : easeOut(Math.max(0, Math.min(1, t))));
	const level = $derived(glowLevel(t, space.reduced));
	const box = $derived.by(() => {
		const pts = cells.flatMap((c) => [space.corner(c), space.corner({ x: c.x + 1, y: c.y + 1, z: c.z })]);
		const xs = pts.map((p) => p.x);
		const ys = pts.map((p) => p.y);
		const out = space.unit * 0.9 * (1 - k) + space.unit * 0.12;
		return { x0: Math.min(...xs) - out, y0: Math.min(...ys) - out, x1: Math.max(...xs) + out, y1: Math.max(...ys) + out };
	});
	const arm = $derived(space.unit * 0.4);
</script>

{#if cells.length}
	{@const { x0, y0, x1, y1 } = box}
	<path
		d="M{x0} {y0 + arm}V{y0}H{x0 + arm}M{x1 - arm} {y0}H{x1}V{y0 + arm}M{x1} {y1 - arm}V{y1}H{x1 - arm}M{x0 + arm} {y1}H{x0}V{y1 - arm}"
		stroke={css(tone)}
		stroke-width={space.unit * 0.14}
		style:color={css(tone)}
		style:filter="drop-shadow(0 0 {0.2 + 0.5 * level}px currentColor)"
		opacity={Math.min(1, 0.4 + k)}
	/>
{/if}

<style>
	path {
		fill: none;
		stroke-linecap: square;
		shape-rendering: crispEdges;
	}
</style>

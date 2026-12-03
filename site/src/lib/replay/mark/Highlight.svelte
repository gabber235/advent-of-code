<script lang="ts">
	import { easeInOut, easeOut, glowLevel } from '../motion/motion';
	import { useSpace, type Pos } from '../space/space';
	import { css, type Ink } from './tone';

	/**
	 * Brackets around the cells the code is reading now, locking on like a reticle. The first time they
	 * snap in from a little way out, overshoot the glow and settle; when the cells change they slide
	 * from where they are to the new cells, opening a little on the way and tightening as they lock on,
	 * so they never jump. Pass a new `t` from 0 on every change.
	 */
	let { cells, t = 1, tone = 'warm' }: { cells: readonly Pos[]; t?: number; tone?: Ink } = $props();

	type Box = { x0: number; y0: number; x1: number; y1: number; opacity?: number };

	const space = useSpace();
	const k = $derived(space.reduced ? 1 : easeOut(Math.max(0, Math.min(1, t))));
	const level = $derived(glowLevel(t, space.reduced));
	/** The tight box around the cells, a hair out from their edges. */
	const target = $derived.by((): Box | null => {
		if (!cells.length) return null;
		const pts = cells.flatMap((c) => [space.corner(c), space.corner({ x: c.x + 1, y: c.y + 1, z: c.z })]);
		const xs = pts.map((p) => p.x);
		const ys = pts.map((p) => p.y);
		const pad = space.unit * 0.12;
		return { x0: Math.min(...xs) - pad, y0: Math.min(...ys) - pad, x1: Math.max(...xs) + pad, y1: Math.max(...ys) + pad };
	});

	const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
	let shownBox: Box | null = null;
	let lastTarget: Box | null = null;
	let from: Box | null = null;
	const box = $derived.by((): Box | null => {
		const to = target;
		if (!to) return (shownBox = null);
		const same = lastTarget && to.x0 === lastTarget.x0 && to.y0 === lastTarget.y0 && to.x1 === lastTarget.x1 && to.y1 === lastTarget.y1;
		if (!same) from = shownBox;
		lastTarget = to;
		let next: Box;
		if (from) {
			// Slide from the old cells, leaving from rest, opening a little mid way and tightening as it locks on.
			const u = space.reduced ? 1 : easeInOut(Math.max(0, Math.min(1, t)));
			const open = space.unit * 0.35 * Math.sin(Math.PI * u);
			next = { x0: lerp(from.x0, to.x0, u) - open, y0: lerp(from.y0, to.y0, u) - open, x1: lerp(from.x1, to.x1, u) + open, y1: lerp(from.y1, to.y1, u) + open, opacity: 1 };
		} else {
			const out = space.unit * 0.9 * (1 - k);
			next = { x0: to.x0 - out, y0: to.y0 - out, x1: to.x1 + out, y1: to.y1 + out, opacity: Math.min(1, 0.4 + k) };
		}
		return (shownBox = next);
	});
	const arm = $derived(space.unit * 0.4);
</script>

{#if box}
	{@const { x0, y0, x1, y1, opacity } = box}
	<path
		d="M{x0} {y0 + arm}V{y0}H{x0 + arm}M{x1 - arm} {y0}H{x1}V{y0 + arm}M{x1} {y1 - arm}V{y1}H{x1 - arm}M{x0 + arm} {y1}H{x0}V{y1 - arm}"
		stroke={css(tone)}
		stroke-width={space.unit * 0.14}
		style:color={css(tone)}
		style:filter="drop-shadow(0 0 {0.2 + 0.5 * level}px currentColor)"
		{opacity}
	/>
{/if}

<style>
	path {
		fill: none;
		stroke-linecap: square;
		shape-rendering: crispEdges;
	}
</style>

<script lang="ts">
	import { binGrid } from './bins';

	/**
	 * A field of pixel cells on a canvas, for the developer's input: each cell takes the colour `paint`
	 * gives its value (a CSS token, such as a count's bucket on the cool to hot scale of `heat.ts`), an
	 * empty one (`paint` gives null) only a faint outline. It redraws only when the values change;
	 * anything that moves over it is drawn by the actor above it.
	 */
	let { values, paint, w, h, max = 12, label }: { values: readonly number[]; paint: (v: number) => string | null; w: number; h: number; max?: number; label: string } = $props();

	let canvas = $state<HTMLCanvasElement>();
	const g = $derived(binGrid(values.length, w, h, max));

	$effect(() => {
		const c = canvas;
		if (!c || w < 1 || h < 1) return;
		const dpr = window.devicePixelRatio || 1;
		c.width = Math.round(w * dpr);
		c.height = Math.round(h * dpr);
		const ctx = c.getContext('2d')!;
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		ctx.imageSmoothingEnabled = false;
		ctx.clearRect(0, 0, w, h);
		const css = getComputedStyle(c);
		const colours = new Map<string, string>();
		const resolve = (token: string) => {
			if (!colours.has(token)) colours.set(token, css.getPropertyValue(token).trim() || '#4fe3d0');
			return colours.get(token)!;
		};
		const empty = resolve('--line');
		values.forEach((v, i) => {
			const x = g.x0 + (i % g.cols) * g.pitch;
			const y = g.y0 + Math.floor(i / g.cols) * (g.cell + 1);
			const token = paint(v);
			ctx.fillStyle = token ? resolve(token) : empty;
			ctx.globalAlpha = token ? 1 : 0.5;
			ctx.fillRect(x, y, g.cell, g.cell);
			ctx.globalAlpha = 1;
		});
	});
</script>

<canvas bind:this={canvas} style:width="{w}px" style:height="{h}px" aria-label={label}></canvas>

<style>
	canvas {
		position: absolute;
		left: 0;
		top: 0;
		image-rendering: pixelated;
	}
</style>

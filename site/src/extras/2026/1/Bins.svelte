<script lang="ts">
	import { binGrid, level } from './bins';

	/**
	 * A field of pixel cells on a canvas, for the developer's input: each cell's brightness is its count
	 * (dim for one, up to bright ice for the most), an empty one only an outline. With `tall` each cell
	 * is two pixels high: the top half lit when the car holds a code (`targets`), the bottom half its
	 * count (`targetCounts`). It redraws only when the values change; anything that moves over it is
	 * drawn by the actor above it.
	 */
	let { values, most, w, h, max = 12, tall = 1, label }: { values: readonly number[]; most: number; w: number; h: number; max?: number; tall?: number; label: string } = $props();

	let canvas = $state<HTMLCanvasElement>();
	const g = $derived(binGrid(values.length, w, h, max, tall));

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
		const tone = ['--line', '--dim', '--cool-mid', '--cool-a', '--cool-b'].map((v) => css.getPropertyValue(v).trim() || '#4fe3d0');
		const fill = css.getPropertyValue('--cool-mid').trim();
		values.forEach((v, i) => {
			const x = g.x0 + (i % g.cols) * g.pitch;
			const y = g.y0 + Math.floor(i / g.cols) * (g.cell * tall + 1);
			const k = level(v, most);
			if (tall > 1) {
				ctx.fillStyle = k ? fill : tone[0];
				ctx.globalAlpha = k ? 0.55 : 0.5;
				ctx.fillRect(x, y, g.cell, g.cell);
				ctx.globalAlpha = 1;
				ctx.fillStyle = tone[k];
				ctx.fillRect(x, y + g.cell, g.cell, g.cell * (tall - 1));
			} else {
				ctx.fillStyle = tone[k];
				ctx.globalAlpha = k ? 1 : 0.5;
				ctx.fillRect(x, y, g.cell, g.cell);
				ctx.globalAlpha = 1;
			}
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

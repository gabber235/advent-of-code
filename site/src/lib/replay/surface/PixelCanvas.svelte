<script lang="ts">
	import { fitCells, pixelLine, type Painter } from './canvas';

	/**
	 * A grid of crisp square cells on a canvas, lit like phosphor: a blurred copy glows behind it and
	 * faint scanlines run across. It takes the largest whole cell size that fits its box, so pixels stay
	 * sharp at every stage size, and holds thousands of cells at 60 fps. `paint` draws in cell units and
	 * runs again whenever anything it reads changes.
	 */
	let {
		cols,
		rows,
		paint,
		maxCell = 32,
		glow = true,
		label
	}: {
		cols: number;
		rows: number;
		paint: (p: Painter) => void;
		maxCell?: number;
		glow?: boolean;
		/** What the picture shows, for screen readers. */
		label: string;
	} = $props();

	let boxWidth = $state(0);
	let boxHeight = $state(0);
	let canvas: HTMLCanvasElement | undefined = $state();
	let halo: HTMLCanvasElement | undefined = $state();
	const fit = $derived(fitCells(boxWidth, boxHeight || Infinity, cols, rows, { max: maxCell }));

	/** CSS colours resolved to RGBA once, for the fast grid path; tokens resolved against the canvas. */
	const rgba = new Map<string, number>();
	let probe: CanvasRenderingContext2D | null = null;

	function resolve(color: string): string {
		if (!color.startsWith('--') || !canvas) return color;
		return getComputedStyle(canvas).getPropertyValue(color).trim() || color;
	}

	function packed(color: string): number {
		let value = rgba.get(color);
		if (value !== undefined) return value;
		probe ??= Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })!;
		probe.clearRect(0, 0, 1, 1);
		probe.fillStyle = resolve(color);
		probe.fillRect(0, 0, 1, 1);
		const [r, g, b, a] = probe.getImageData(0, 0, 1, 1).data;
		// Little endian RGBA, as Uint32 over ImageData lays it out on every browser that matters.
		value = ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
		rgba.set(color, value);
		return value;
	}

	let scratch: HTMLCanvasElement | null = null;

	$effect(() => {
		if (!canvas || fit.cell < 1) return;
		const dpr = Math.max(1, Math.round(globalThis.devicePixelRatio ?? 1));
		const scale = fit.cell * dpr;
		canvas.width = cols * scale;
		canvas.height = rows * scale;
		const ctx = canvas.getContext('2d')!;
		ctx.imageSmoothingEnabled = false;
		ctx.setTransform(scale, 0, 0, scale, 0, 0);
		const target = canvas;
		const painter: Painter = {
			cols,
			rows,
			clear: () => ctx.clearRect(0, 0, cols, rows),
			cell(x, y, color) {
				ctx.fillStyle = resolve(color);
				ctx.fillRect(x, y, 1, 1);
			},
			rect(x, y, w, h, color) {
				ctx.fillStyle = resolve(color);
				ctx.fillRect(x, y, w, h);
			},
			line(x0, y0, x1, y1, color) {
				ctx.fillStyle = resolve(color);
				for (const c of pixelLine(x0, y0, x1, y1)) ctx.fillRect(c.x, c.y, 1, 1);
			},
			grid(values, palette) {
				scratch ??= document.createElement('canvas');
				scratch.width = cols;
				scratch.height = rows;
				const sctx = scratch.getContext('2d')!;
				const image = sctx.createImageData(cols, rows);
				const out = new Uint32Array(image.data.buffer);
				const colors = palette.map((c) => (c ? packed(c) : 0));
				const n = Math.min(values.length, cols * rows);
				for (let i = 0; i < n; i++) out[i] = colors[values[i]] ?? 0;
				sctx.putImageData(image, 0, 0);
				ctx.drawImage(scratch, 0, 0, cols, rows);
			},
			alpha(value) {
				ctx.globalAlpha = value;
			}
		};
		ctx.globalAlpha = 1;
		ctx.clearRect(0, 0, cols, rows);
		paint(painter);
		ctx.globalAlpha = 1;
		if (glow && halo) {
			halo.width = cols * fit.cell;
			halo.height = rows * fit.cell;
			const hctx = halo.getContext('2d')!;
			hctx.drawImage(target, 0, 0, halo.width, halo.height);
		}
	});
</script>

<div class="pixels" bind:clientWidth={boxWidth} bind:clientHeight={boxHeight} style:aspect-ratio="{cols} / {rows}">
	<div class="screen" role="img" aria-label={label} style:width="{fit.width}px" style:height="{fit.height}px">
		{#if glow}<canvas class="halo" bind:this={halo} aria-hidden="true"></canvas>{/if}
		<canvas class="cells" bind:this={canvas} aria-hidden="true"></canvas>
	</div>
</div>

<style>
	.pixels {
		position: relative;
		width: 100%;
		max-height: 100%;
		display: grid;
		place-items: center;
		overflow: hidden;
	}
	.screen {
		position: relative;
	}
	canvas {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		image-rendering: pixelated;
	}
	/* The phosphor bloom: a blurred, brightened copy behind the crisp cells. */
	.halo {
		filter: blur(5px) brightness(1.4) saturate(1.2);
		opacity: 0.55;
	}
	/* Scanlines, too faint to read as stripes, enough to read as glass. */
	.screen::after {
		content: '';
		position: absolute;
		inset: 0;
		pointer-events: none;
		background: repeating-linear-gradient(180deg, transparent 0 2px, rgba(2, 8, 6, 0.22) 2px 3px);
	}
</style>

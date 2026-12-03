<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import PixelCanvas from '../surface/PixelCanvas.svelte';
	import { fitCells, type Painter } from '../surface/canvas';
	import { cameraTransform, shortestDelta, sizeOf, toLocal, wrapCopies, type Bounds, type Camera } from './grid';
	import { setSpace, type CellPainter, type Pos, type Space } from './space';

	/**
	 * A 2D grid of cells: maps, mazes, sand, robots. Data cells map to screen cells from the bounds
	 * corner, so a sparse grid with negative coordinates just passes its bounds (grow them with `grow`).
	 * Cells paint on a PixelCanvas (marks such as Fill, Heat and Frontier paint there too), and SVG marks
	 * and an HTML `overlay` sit on top, aligned to the cells. `camera` zooms and pans; `follow` gives a
	 * camera that trails a point.
	 */
	let {
		cols,
		rows,
		bounds: given,
		wrap = false,
		camera,
		paint,
		maxCell = 28,
		glow = true,
		reduced = prefersReducedMotion.current,
		label,
		children,
		overlay
	}: {
		/** A fixed board from (0, 0); or pass `bounds`. */
		cols?: number;
		rows?: number;
		/** Inclusive data bounds, for sparse or growing boards. */
		bounds?: Bounds;
		/** The board wraps at its edges: positions fold in, moves take the short way round. */
		wrap?: boolean;
		camera?: Camera;
		/** Paints the board itself, in data cells, under the marks. */
		paint?: (p: CellPainter) => void;
		maxCell?: number;
		glow?: boolean;
		reduced?: boolean;
		label: string;
		/** SVG marks, in cell units. */
		children?: Snippet;
		/** HTML laid over the cells; position it with `cellBox`. */
		overlay?: Snippet<[{ cellBox: (p: Pos) => string }]>;
	} = $props();

	const bounds = $derived<Bounds>(given ?? { minX: 0, minY: 0, maxX: (cols ?? 1) - 1, maxY: (rows ?? 1) - 1 });
	const size = $derived(sizeOf(bounds));
	const view = $derived(cameraTransform(camera ?? { x: size.w / 2, y: size.h / 2, zoom: 1 }, size.w, size.h));

	let boxWidth = $state(0);
	let boxHeight = $state(0);
	const fit = $derived(fitCells(boxWidth, boxHeight || Infinity, size.w, size.h, { max: maxCell }));

	const local = (p: Pos) => toLocal(p, bounds, wrap);

	const painters: ((p: CellPainter) => void)[] = $state([]);

	const space: Space = {
		kind: 'grid',
		place: (p) => {
			const l = local(p);
			return { x: l.x + 0.5, y: l.y + 0.5 };
		},
		corner: (p) => ({ x: p.x - bounds.minX, y: p.y - bounds.minY }),
		unit: 1,
		toward: (from, to) => {
			if (!wrap) return to;
			const d = shortestDelta(from, to, size.w, size.h);
			return { x: from.x + d.x, y: from.y + d.y };
		},
		copies: (p) => (wrap ? wrapCopies({ x: p.x - 0.5, y: p.y - 0.5 }, size.w, size.h).map((c) => ({ x: c.x + 0.5, y: c.y + 0.5 })) : [p]),
		get reduced() {
			return reduced;
		},
		// Untracked, so a mark adding its painter from an effect does not depend on the list it changes.
		addPaint: (fn) => {
			untrack(() => painters.push(fn));
			return () =>
				untrack(() => {
					const i = painters.indexOf(fn);
					if (i >= 0) painters.splice(i, 1);
				});
		}
	};
	setSpace(space);

	/**
	 * The cells in view. Zoomed in, the canvas draws only these, at the zoomed cell size (rounded to a
	 * whole pixel, the small rest made up by a CSS scale), so cells stay crisp and the scanlines stay
	 * fine; the SVG marks look through the same window.
	 */
	const win = $derived.by(() => {
		const s = view.scale;
		const x0 = Math.max(0, Math.floor(view.x));
		const y0 = Math.max(0, Math.floor(view.y));
		const cols = Math.max(1, Math.min(size.w - x0, Math.ceil(view.x + size.w / s - 1e-9) - x0));
		const rows = Math.max(1, Math.min(size.h - y0, Math.ceil(view.y + size.h / s - 1e-9) - y0));
		const exact = fit.cell * s;
		const cell = Math.max(1, Math.round(exact));
		return { x0, y0, cols, rows, cell, exact, dx: (view.x - x0) * exact, dy: (view.y - y0) * exact };
	});

	let crop: Uint16Array | null = null;

	function draw(p: Painter) {
		const { x0, y0, cols, rows } = win;
		const full = cols === size.w && rows === size.h;
		const cells: CellPainter = {
			cell(x, y, color) {
				const l = local({ x, y });
				const cx = l.x - x0;
				const cy = l.y - y0;
				if (cx >= 0 && cy >= 0 && cx < cols && cy < rows) p.cell(cx, cy, color);
			},
			grid(values, palette) {
				if (full) return p.grid(values, palette);
				if (!crop || crop.length !== cols * rows) crop = new Uint16Array(cols * rows);
				for (let y = 0; y < rows; y++) {
					const from = (y + y0) * size.w + x0;
					for (let x = 0; x < cols; x++) crop[y * cols + x] = values[from + x];
				}
				p.grid(crop, palette);
			},
			alpha: (v) => p.alpha(v)
		};
		paint?.(cells);
		for (const fn of painters) {
			p.alpha(1);
			fn(cells);
		}
	}

	/** A CSS position and size for an HTML element covering cell `p`, in percent of the drawn window. */
	function cellBox(p: Pos) {
		const l = local(p);
		return `left:${((l.x - win.x0) / win.cols) * 100}%;top:${((l.y - win.y0) / win.rows) * 100}%;width:${100 / win.cols}%;height:${100 / win.rows}%`;
	}
</script>

<div class="grid2d" bind:clientWidth={boxWidth} bind:clientHeight={boxHeight} style:aspect-ratio="{size.w} / {size.h}">
	<div class="viewport" class:zoomed={view.scale > 1} class:wrapped={wrap} role="img" aria-label={label} style:width="{fit.width}px" style:height="{fit.height}px">
		<div
			class="world"
			style:width="{win.cols * win.cell}px"
			style:height="{win.rows * win.cell}px"
			style:transform="translate({-win.dx}px, {-win.dy}px) scale({win.exact / win.cell})"
		>
			<PixelCanvas cols={win.cols} rows={win.rows} paint={draw} maxCell={win.cell} {glow} label="" />
			<svg class="marks" viewBox="{win.x0} {win.y0} {win.cols} {win.rows}" preserveAspectRatio="none" aria-hidden="true">
				{@render children?.()}
			</svg>
			{#if overlay}<div class="overlay">{@render overlay({ cellBox })}</div>{/if}
		</div>
	</div>
</div>

<style>
	.grid2d {
		position: relative;
		width: 100%;
		max-height: 100%;
		display: grid;
		place-items: center;
	}
	.viewport {
		position: relative;
	}
	/*
	 * Clip only when zoomed in, or on a wrapping board, where a thing crossing an edge is drawn on both
	 * sides and the copy past the edge must not show outside the board; at rest, thrown sparks may fly
	 * past an ordinary board's edge.
	 */
	.zoomed,
	.wrapped {
		overflow: hidden;
	}
	.world {
		position: absolute;
		left: 0;
		top: 0;
		transform-origin: 0 0;
	}
	.world :global(.pixels) {
		position: absolute;
		inset: 0;
	}
	.marks,
	.overlay {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		overflow: visible;
	}
	.overlay {
		pointer-events: none;
	}
	.overlay :global(> *) {
		position: absolute;
	}
</style>

<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import PixelCanvas from '../surface/PixelCanvas.svelte';
	import { fitCells, pixelLine, type Painter } from '../surface/canvas';
	import { cameraTransform, shortestDelta, sizeOf, toLocal, viewWindow, wrapCopies, type Bounds, type Camera } from './grid';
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
		fade = 'smooth',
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
		/**
		 * How the window's edges fade while zoomed in: `smooth`, a soft mask; `cells`, whole cells dimmed
		 * by how near the edge they stand, each flat. A board of big flat tiles (blocks) takes `cells`: a
		 * soft mask across tiles of different tones ends in a hard column where it meets the next tile.
		 */
		fade?: 'smooth' | 'cells';
		reduced?: boolean;
		label: string;
		/** SVG marks, in cell units. */
		children?: Snippet;
		/**
		 * HTML laid over the cells; position it with `cellBox`. The overlay sits in the zoomed world, which
		 * carries a CSS scale that steps as the drawn cell size rounds to the next whole pixel: `scale` is
		 * that factor now, so text meant to keep its pixel size divides its size by it (`12 / scale` px).
		 */
		overlay?: Snippet<[{ cellBox: (p: Pos) => string; scale: number }]>;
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
	 * The cells drawn. Zoomed in, the canvas draws at the zoomed cell size (rounded to a whole pixel, the
	 * small rest made up by a CSS scale), so cells stay crisp and the scanlines stay fine; a board too big
	 * to draw whole at that size draws only the cells in view (`viewWindow`). The SVG marks look through
	 * the same window.
	 */
	const win = $derived(viewWindow(view, size.w, size.h, fit.cell));

	let crop: Uint16Array | null = null;

	/** Stepped fade: how far in from the window's edge, in cells, a cell reaches full strength. */
	const CELL_FADE = 2;
	const stepped = $derived(fade === 'cells' && view.scale > 1);

	function draw(p: Painter) {
		const { x0, y0, cols, rows } = win;
		const full = cols === size.w && rows === size.h;
		const vw = size.w / view.scale;
		const vh = size.h / view.scale;
		const zoomK = Math.min(1, view.scale - 1);
		let alpha = 1;
		/**
		 * How far the board runs on past each side of the view, up to a cell: only a side that cuts the
		 * board fades; where the board ends inside the view (the camera at its edge) nothing is cut.
		 */
		const past = [view.x, size.w - view.x - vw, view.y, size.h - view.y - vh].map((b) => Math.max(0, Math.min(1, b)));
		/** A cell's strength by how far its centre stands inside the view, flat across the cell. */
		const edgeK = (lx: number, ly: number) => {
			const d = [lx + 0.5 - view.x, view.x + vw - lx - 0.5, ly + 0.5 - view.y, view.y + vh - ly - 0.5];
			// Linear, so neighbouring cells differ by at most half: no tile jumps from faint to full.
			const k = Math.min(...d.map((di, i) => 1 - past[i] * (1 - Math.max(0, Math.min(1, (di - 0.5) / CELL_FADE)))));
			return 1 - zoomK * (1 - k);
		};
		const cells: CellPainter = {
			cell(x, y, color) {
				const l = local({ x, y });
				const cx = l.x - x0;
				const cy = l.y - y0;
				if (!(cx >= 0 && cy >= 0 && cx < cols && cy < rows)) return;
				if (stepped) {
					const k = edgeK(l.x, l.y);
					if (k <= 0) return;
					p.alpha(alpha * k);
					p.cell(cx, cy, color);
					p.alpha(alpha);
				} else p.cell(cx, cy, color);
			},
			// Cell by cell through `cell`, so a line is cropped to the window and fades at its edges like any cell.
			line(x0, y0, x1, y1, color) {
				for (const c of pixelLine(x0, y0, x1, y1)) cells.cell(c.x, c.y, color);
			},
			grid(values, palette) {
				if (stepped) {
					// Cell by cell, so each takes its own strength.
					for (let y = 0; y < rows; y++)
						for (let x = 0; x < cols; x++) {
							const c = palette[values[(y + y0) * size.w + x + x0]];
							if (!c) continue;
							const k = edgeK(x + x0, y + y0);
							if (k <= 0) continue;
							p.alpha(alpha * k);
							p.cell(x, y, c);
						}
					p.alpha(alpha);
					return;
				}
				if (full) return p.grid(values, palette);
				if (!crop || crop.length !== cols * rows) crop = new Uint16Array(cols * rows);
				for (let y = 0; y < rows; y++) {
					const from = (y + y0) * size.w + x0;
					for (let x = 0; x < cols; x++) crop[y * cols + x] = values[from + x];
				}
				p.grid(crop, palette);
			},
			alpha: (v) => {
				alpha = v;
				p.alpha(v);
			}
		};
		paint?.(cells);
		for (const fn of painters) {
			cells.alpha(1);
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
	<div
		class="viewport"
		class:zoomed={view.scale > 1}
		class:stepped
		class:wrapped={wrap}
		role="img"
		aria-label={label}
		style:width="{fit.width}px"
		style:height="{fit.height}px"
		style:--edge="{Math.min(1, view.scale - 1) * Math.min(18, fit.cell * 0.8)}px"
	>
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
			{#if overlay}<div class="overlay">{@render overlay({ cellBox, scale: win.exact / win.cell })}</div>{/if}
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
	/*
	 * Zoomed in, the view is a window onto a bigger board: its edges fade into the background, so the
	 * cells' glow never stops at a hard straight line. The fade grows with the zoom (`--edge`), so it
	 * comes in smoothly as the camera closes in. A board of big flat tiles takes `fade="cells"` instead.
	 */
	.zoomed:not(.stepped) {
		--fade: linear-gradient(to right, transparent, #000 var(--edge), #000 calc(100% - var(--edge)), transparent);
		mask-image: var(--fade), linear-gradient(to bottom, transparent, #000 var(--edge), #000 calc(100% - var(--edge)), transparent);
		mask-composite: intersect;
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

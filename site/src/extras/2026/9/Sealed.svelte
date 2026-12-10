<script lang="ts">
	import { PixelCanvas, clamp01, easeOut, flareFilter, glowLevel, shutOff, within, type Painter } from '#lib/replay/index.js';
	import { ActorTitle, NARROW, titled, type ActorView } from '#lib/replay/stage/index.js';
	import { LINKS, TRAYS, seeded, type Shape } from './board';
	import { eventOf } from './staging';

	/**
	 * `grid` on the developer's input. Where each pad, trace and burnt tile sits is the input, so the
	 * board stays sealed: its frame, with a burn texture from a fixed seed that holds nothing of the
	 * input, filling in row by row as the parse reads it and lightening as burnt tiles are placed. Beside
	 * it stand the tile trays, one pile per kind (burnt, pad, the six shapes), each as high as its share
	 * of the board in percent: every chunk of the deduction and of the search moves share from the burnt
	 * pile to the shape piles. The printer head sweeps the sealed board, and the final check runs its
	 * current round the frame.
	 */
	let { view }: { view: ActorView } = $props();

	const box = $derived(titled(view.size));
	const step = $derived(view.steps[view.now.index]);
	const ev = $derived(step ? eventOf(step) : 'return');
	const d = $derived(step?.data ?? {});
	const one = $derived(view.prev.index === view.now.index - 1);
	/** A merged beat plays its steps' combined change as one move, from the stage before it (`prev`). */
	const t = $derived(view.t);
	const W = $derived(Number(d.w ?? view.now.vars.w ?? 140));
	const H = $derived(Number(d.h ?? view.now.vars.h ?? 140));

	type Trays = Record<string, number>;
	const traysAt = (i: number): Trays | null => {
		for (let k = i; k >= 0; k--) {
			const v = view.steps[k]?.data?.trays;
			if (v && typeof v === 'object') return v as Trays;
		}
		return null;
	};
	const now = $derived(traysAt(view.now.index));
	const was = $derived(view.prev.index >= 0 ? traysAt(view.prev.index) : null);
	const share = (key: string) => {
		const a = was?.[key] ?? 0;
		const b = now?.[key] ?? 0;
		return a + (b - a) * easeOut(t);
	};

	/** How far down the parse has read the board this part, 0 to 1. */
	const parsed = $derived.by(() => {
		for (let k = view.now.index; k >= 0 && view.steps[k].part === view.now.part; k--) {
			const s = view.steps[k];
			if (s.line === 105) {
				const r = (Number(s.data?.row ?? 0) + 1) / H;
				if (k !== view.now.index) return 1;
				const p = view.prev.index >= 0 && view.steps[view.prev.index]?.line === 105 && view.steps[view.prev.index].part === s.part ? (Number(view.steps[view.prev.index].data?.row ?? 0) + 1) / H : 0;
				return p + (r - p) * easeOut(t);
			}
		}
		return 1;
	});

	/**
	 * The trays stand below the board on a phone, beside it on a wider stage. Chosen by the stage, not the
	 * box, so the layout does not flip when the stack of guesses takes room at the side; the box glides.
	 */
	const narrow = $derived(view.stage.w < NARROW);
	/** The sealed board's square and the trays' room beside or below it. */
	const lay = $derived.by(() => {
		const b = box.body;
		if (narrow) {
			// The trays keep 84 px for their piles, shares and labels; the board takes all the rest.
			const side = Math.max(40, Math.min(b.w - 16, b.h - 102));
			return { board: { x: b.x + (b.w - side) / 2, y: b.y + 4, s: side }, trays: { x: b.x + 8, y: b.y + side + 14, w: b.w - 16, h: b.h - side - 18 } };
		}
		const side = Math.max(60, Math.min(b.h - 8, b.w * 0.55));
		const gap = 24;
		const tw = Math.min(b.w - side - gap - 8, 360);
		const x0 = b.x + (b.w - side - gap - tw) / 2;
		return { board: { x: x0, y: b.y + (b.h - side) / 2, s: side }, trays: { x: x0 + side + gap, y: b.y + 8, w: tw, h: b.h - 16 } };
	});

	/** The burn texture: a fixed seed, a burn mark per texel, lit cooler as the board's burnt share drops. */
	const TEX = 48;
	const marks = (() => {
		const r = seeded(9);
		return Array.from({ length: TEX * TEX }, () => r());
	})();
	function paint(p: Painter) {
		const rows = Math.round(parsed * TEX);
		const left = clamp01(share('.') / 100);
		for (let y = 0; y < rows; y++)
			for (let x = 0; x < TEX; x++) {
				const v = marks[y * TEX + x];
				// Only the quiet scenery tones: `deep` is the pad tone, and a texel in it would read as a pad at a real place.
				p.alpha(0.18 + v * 0.3);
				p.cell(x, y, v < left * 1.6 ? '--dim' : '--line');
			}
		p.alpha(1);
	}

	/** The printer head's row on the sealed board, 0 to 1. */
	const printRow = $derived.by(() => {
		if (ev !== 'line') return -1;
		const r = (Number(d.row ?? 0) + 1) / H;
		const prev = view.steps[view.prev.index];
		const p = prev && prev.line === 228 && prev.part === step?.part ? (Number(prev.data?.row ?? 0) + 1) / H : 0;
		return p + (r - p) * t;
	});
	/** The final current round the frame. */
	const current = $derived(ev === 'final' ? (one ? within(view.t, 0.02, 0.9) : 1) : -1);

	const TRAY_TONE: Record<string, string> = { '.': 'var(--dim)', '#': 'var(--cool-c)' };
	const trayTone = (k: string) => TRAY_TONE[k] ?? (ev === 'final' || ev === 'return' || ev === 'line' ? 'var(--cool-b)' : 'var(--cool-a)');
	const bars = $derived(TRAYS.map((k) => ({ k, v: share(k) })));
	const barW = $derived(Math.max(10, Math.min(34, (lay.trays.w - 7 * 6) / 8)));
	const barGap = $derived((lay.trays.w - barW * 8) / 7);
	const label = 18;
	const pile = $derived(Math.max(10, lay.trays.h - label - 18));
	/** The tallest share any tray reaches in the run fills the pile's height, so the scale never changes mid run. */
	const top = $derived.by(() => {
		let most = 10;
		for (const s of view.steps) {
			const v = s.data?.trays;
			if (v && typeof v === 'object') for (const n of Object.values(v as Trays)) most = Math.max(most, Number(n));
		}
		return most;
	});
	const glyph = (s: Shape, cx: number, cy: number, r: number) => LINKS[s].map(([dx, dy]) => `M${cx} ${cy}L${cx + dx * r} ${cy + dy * r}`).join('');
	const off = $derived(shutOff(view.leaving ? view.t : 0));
	const enter = $derived(view.entering ? easeOut(view.t) : 1);
	const pulse = $derived(ev === 'chunk' || ev === 'tries' || ev === 'count' ? glowLevel(within(t, 0, 0.8)) : 1);
</script>

<div class="sealed" style:transform={off.transform} style:filter={off.filter} style:opacity={Math.min(off.fade, enter)}>
	<ActorTitle name="grid" type="DenseGrid<Placement>" note="{W}×{H}" typeShown={view.size.w > 380} />
	<div class="plate" style:left="{lay.board.x}px" style:top="{lay.board.y}px" style:width="{lay.board.s}px" style:height="{lay.board.s}px">
		<PixelCanvas cols={TEX} rows={TEX} {paint} label="the sealed board: a burn texture from a fixed seed" />
		<svg class="over" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
			<!-- Each chunk, try and the count light the frame a step past full and back (a stepped glow, never on and off). -->
			<rect class="frame" x="0.5" y="0.5" width="99" height="99" style:opacity={0.8} style:filter={flareFilter(pulse)} />
			{#if parsed < 1}
				<rect class="beam" x="0" y={parsed * 100 - 0.6} width="100" height="1.2" />
			{/if}
			{#if printRow >= 0}
				<rect class="head" x="0" y={printRow * 100 - 2} width="100" height="4" />
			{/if}
			{#if current >= 0}
				<rect class="current" x="0.5" y="0.5" width="99" height="99" pathLength="100" stroke-dasharray="{current * 100} 100" />
			{/if}
		</svg>
		{#if current >= 0 && current < 1}
			{@const s = current * 4}
			{@const side = Math.floor(s)}
			{@const f = s - side}
			{@const pos = [
				[f, 0],
				[1, f],
				[1 - f, 1],
				[0, 1 - f]
			][Math.min(3, side)]}
			<span class="spark" style:left="{pos[0] * 100}%" style:top="{pos[1] * 100}%"></span>
		{/if}
	</div>
	<svg class="trays" style:left="{lay.trays.x}px" style:top="{lay.trays.y}px" width={lay.trays.w} height={lay.trays.h} aria-label="tile trays: each kind's share of the board">
		{#each bars as b, i (b.k)}
			{@const x = i * (barW + barGap)}
			{@const h = (b.v / top) * pile}
			<rect class="bar" x={x} y={pile - h + 16} width={barW} height={h} style:fill={trayTone(b.k)} />
			<text class="pct" x={x + barW / 2} y={pile - h + 12}>{Math.round(b.v)}%</text>
			{@const cy = pile + 16 + label / 2 + 2}
			{#if b.k === '.'}
				<circle class="dot" cx={x + barW / 2} cy={cy} r="2" />
			{:else if b.k === '#'}
				<rect x={x + barW / 2 - 5} y={cy - 5} width="10" height="10" style:fill="var(--cool-c)" />
			{:else}
				<path class="glyph" d={glyph(b.k as Shape, x + barW / 2, cy, 7)} />
			{/if}
		{/each}
	</svg>
</div>

<style>
	.sealed {
		position: absolute;
		inset: 0;
		transform-origin: 50% 50%;
	}
	.plate {
		position: absolute;
	}
	.plate :global(.pixels) {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}
	.over {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		overflow: visible;
	}
	.frame {
		fill: none;
		stroke: var(--line);
		stroke-width: 1;
		vector-effect: non-scaling-stroke;
	}
	.beam {
		fill: var(--warm-a);
		opacity: 0.7;
	}
	.head {
		fill: color-mix(in srgb, var(--warm-a) 30%, transparent);
		stroke: var(--warm-a);
		stroke-width: 1;
		vector-effect: non-scaling-stroke;
	}
	.current {
		fill: none;
		stroke: var(--cool-b);
		stroke-width: 3;
		vector-effect: non-scaling-stroke;
	}
	.spark {
		position: absolute;
		width: 8px;
		height: 8px;
		margin: -4px 0 0 -4px;
		background: var(--spark);
		box-shadow: 0 0 10px var(--spark);
	}
	.trays {
		position: absolute;
		overflow: visible;
	}
	.bar {
		shape-rendering: crispEdges;
	}
	.pct {
		fill: var(--text);
		font-family: var(--pixel);
		font-size: 14px;
		text-anchor: middle;
	}
	.dot {
		fill: var(--dim);
	}
	.glyph {
		fill: none;
		stroke: var(--cool-a);
		stroke-width: 2.4;
		stroke-linecap: square;
	}
</style>

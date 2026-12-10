<script lang="ts">
	import { PixelCanvas, clamp01, easeOut, flareFilter, glowLevel, lerp, shutOff, within, type Painter } from '#lib/replay/index.js';
	import { ActorTitle, NARROW, slotRects, titled, type ActorView } from '#lib/replay/stage/index.js';
	import { LINKS, TRAYS, printerTime, queueFold, seeded, type Shape } from './board';
	import script, { eventOf } from './staging';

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

	/** Chosen by the stage, not the box, so the wide layout does not flip when the stack of guesses takes room at the side. */
	const narrow = $derived(view.stage.w < NARROW);

	/** The sealed board's square, and each tray's pile: its left edge, the top of its room, its width and its pile's height. */
	type Bar = { x: number; y: number; w: number; pile: number };
	type Geo = { board: { x: number; y: number; s: number }; bars: Bar[] };
	/** A tray's label under its pile, and the room over it for its share. */
	const LABEL = 18;
	const SHARE = 16;
	/** `n` trays side by side in a box. */
	function row(x: number, y: number, w: number, h: number, n: number): Bar[] {
		const bw = Math.max(10, Math.min(34, (w - (n - 1) * 6) / n));
		const gap = n > 1 ? (w - bw * n) / (n - 1) : 0;
		const pile = Math.max(10, h - LABEL - SHARE - 2);
		return Array.from({ length: n }, (_, i) => ({ x: x + i * (bw + gap), y, w: bw, pile }));
	}
	/** The trays' width beside the board on a phone: four piles across with room for their shares. */
	const BESIDE = 116;
	type Body = { x: number; y: number; w: number; h: number };
	/** Below, the trays keep 84 px for their piles, shares and labels; beside, a column of two rows. */
	const belowSide = (b: Body) => Math.max(40, Math.min(b.w - 16, b.h - 102));
	const besideSide = (b: Body) => (b.h - 8 >= 2 * (LABEL + SHARE + 24) + 8 ? Math.min(b.h - 8, b.w - BESIDE - 24) : 0);
	/** Where the trays stand in a body: beside on a wide stage; on a phone, whichever leaves the board the bigger square. */
	const modeOf = (b: Body): 'below' | 'beside' => (!narrow || besideSide(b) > belowSide(b) ? 'beside' : 'below');
	/**
	 * Where the board and the trays stand in a body. On a wide stage the trays stand beside the board in
	 * one row. On a phone they stand below it in one row, or beside it in two rows of four, whichever
	 * leaves the board the bigger square: the board fills the room it has.
	 */
	function layout(b: Body): Geo {
		if (!narrow) {
			const side = Math.max(60, Math.min(b.h - 8, b.w * 0.55));
			const gap = 24;
			const tw = Math.min(b.w - side - gap - 8, 360);
			const x0 = b.x + (b.w - side - gap - tw) / 2;
			return { board: { x: x0, y: b.y + (b.h - side) / 2, s: side }, bars: row(x0 + side + gap, b.y + 8, tw, b.h - 16, 8) };
		}
		const below = belowSide(b);
		const beside = besideSide(b);
		if (modeOf(b) === 'below')
			return { board: { x: b.x + (b.w - below) / 2, y: b.y + 4, s: below }, bars: row(b.x + 8, b.y + below + 14, b.w - 16, Math.min(b.h - below - 18, 140), 8) };
		const gap = 16;
		const x0 = b.x + (b.w - beside - gap - BESIDE) / 2;
		const y0 = b.y + (b.h - beside) / 2;
		const half = (beside - 8) / 2;
		const tx = x0 + beside + gap;
		return { board: { x: x0, y: y0, s: beside }, bars: [...row(tx, y0, BESIDE, half, 4), ...row(tx, y0 + half + 8, BESIDE, half, 4)] };
	}
	const mixGeo = (a: Geo, b: Geo, k: number): Geo => ({
		board: { x: lerp(a.board.x, b.board.x, k), y: lerp(a.board.y, b.board.y, k), s: lerp(a.board.s, b.board.s, k) },
		bars: a.bars.map((p, i) => ({ x: lerp(p.x, b.bars[i].x, k), y: lerp(p.y, b.bars[i].y, k), w: lerp(p.w, b.bars[i].w, k), pile: lerp(p.pile, b.bars[i].pile, k) }))
	});
	/** How far the queue under the board has folded away (`queueFold`), now and at the step before. */
	const fold = $derived(queueFold(view));
	const foldBefore = $derived(view.prev.index >= 0 ? queueFold({ ...view, now: view.prev, prev: view.prev, t: 1 }) : 0);
	/**
	 * The queue's band under the board while the queue stands in it: the room the main slot gains without
	 * it. Once the queue has folded away the board takes that room (it stays empty until the print).
	 */
	function band(state: ActorView['now']): number {
		const used = state.actors.map((a) => a.slot);
		if (!used.includes('tray')) return 0;
		const open = slotRects(script.slots, used, view.stage.w, view.stage.h).main;
		const shut = slotRects(
			script.slots,
			used.filter((s) => s !== 'tray'),
			view.stage.w,
			view.stage.h
		).main;
		return shut.h - open.h;
	}
	const grown = (body: { x: number; y: number; w: number; h: number }, ext: number) => ({ ...body, h: body.h + ext });
	/**
	 * While the box glides (the queue folding away, the stack leaving, the sum opening), the board glides
	 * from the square its old box had to the one its new box has. Where the trays stand is picked once per
	 * box, so it changes only on these glides, at a phase's opening: when it stays, the trays glide with
	 * the board; when it changes (below to beside), their piles never slide across each other. The trays
	 * switch off to a line where they stood, like a picture tube, and switch back on in their new place
	 * (`switching`, 0 to 1 off, then 1 to 0 on).
	 */
	const glided = $derived.by(() => {
		const to = grown(box.body, band(view.now) * fold);
		if (!view.glide) return { geo: layout(to), switching: 0 };
		const fromBody = grown(titled(view.glide.from).body, band(view.prev) * foldBefore);
		const toBody = grown(titled(view.rect).body, band(view.now) * fold);
		const a = layout(fromBody);
		const b = layout(toBody);
		const k = view.glide.k;
		if (modeOf(fromBody) === modeOf(toBody)) return { geo: mixGeo(a, b, k), switching: 0 };
		const board = mixGeo(a, b, k).board;
		return { geo: { board, bars: k < 0.5 ? a.bars : b.bars }, switching: k < 0.5 ? within(k, 0, 0.5) : 1 - within(k, 0.5, 0.5) };
	});
	const lay = $derived(glided.geo);
	/** The trays switching off and on: the picture tube's squeeze, round the middle of the trays. */
	const tube = $derived(shutOff(glided.switching));
	const trayMid = $derived.by(() => {
		const xs = lay.bars.flatMap((g) => [g.x, g.x + g.w]);
		const ys = lay.bars.flatMap((g) => [g.y, g.y + SHARE + g.pile + LABEL + 4]);
		return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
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

	/**
	 * The printer head's row on the sealed board, 0 to 1. On the step the sum opens it holds at the top
	 * until the sum stands (`printerTime`), so the layout settles before the bar moves.
	 */
	const printRow = $derived.by(() => {
		if (ev !== 'line') return -1;
		const r = (Number(d.row ?? 0) + 1) / H;
		const prev = view.steps[view.prev.index];
		const p = prev && prev.line === 228 && prev.part === step?.part ? (Number(prev.data?.row ?? 0) + 1) / H : 0;
		const opening = view.now.actors.some((a) => a.id === 'result' && a.since === view.now.index);
		return p + (r - p) * printerTime(view.now.beats, opening, t);
	});
	/** The final current round the frame. */
	const current = $derived(ev === 'final' ? (one ? within(view.t, 0.02, 0.9) : 1) : -1);

	const TRAY_TONE: Record<string, string> = { '.': 'var(--dim)', '#': 'var(--cool-c)' };
	const trayTone = (k: string) => TRAY_TONE[k] ?? (ev === 'final' || ev === 'return' || ev === 'line' ? 'var(--cool-b)' : 'var(--cool-a)');
	const bars = $derived(TRAYS.map((k) => ({ k, v: share(k) })));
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
	<svg class="trays" width={view.size.w} height={view.size.h} aria-label="tile trays: each kind's share of the board">
		<g style:transform-origin="{trayMid.x}px {trayMid.y}px" style:transform={glided.switching > 0 ? tube.transform : null} style:filter={glided.switching > 0 ? tube.filter : null} opacity={tube.fade}>
		{#each bars as b, i (b.k)}
			{@const g = lay.bars[i]}
			{@const h = (b.v / top) * g.pile}
			{@const mid = g.x + g.w / 2}
			<rect class="bar" x={g.x} y={g.y + SHARE + g.pile - h} width={g.w} height={h} style:fill={trayTone(b.k)} />
			<text class="pct" x={mid} y={g.y + SHARE + g.pile - h - 4}>{Math.round(b.v)}%</text>
			{@const cy = g.y + SHARE + g.pile + LABEL / 2 + 2}
			{#if b.k === '.'}
				<circle class="dot" cx={mid} cy={cy} r="2" />
			{:else if b.k === '#'}
				<rect x={mid - 5} y={cy - 5} width="10" height="10" style:fill="var(--cool-c)" />
			{:else}
				<path class="glyph" d={glyph(b.k as Shape, mid, cy, 7)} />
			{/if}
		{/each}
		</g>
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
		left: 0;
		top: 0;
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

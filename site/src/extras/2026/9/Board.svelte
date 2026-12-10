<script lang="ts">
	import { Grid2D, Path, clamp01, easeIn, easeOut, glowLevel, shutOff, within, fitCells, type CellPainter } from '#lib/replay/index.js';
	import { ActorTitle, Tag, slotRects, titled, wave, type ActorView } from '#lib/replay/stage/index.js';
	import { From, LINKS, NONE, PAD, SHAPES, TIME, changes, pts, single, snapshots, type Pt, type Shape, type Snap } from './board';
	import Sealed from './Sealed.svelte';
	import script, { eventOf } from './staging';

	/**
	 * `grid`, the mainboard face down under the lamp, a one cell rim of edge pads round it. A trace tile
	 * shows its copper (`cool` as the sketch gave it, `ice` where the deduction placed it, `violet` where
	 * a guess put it); a burnt tile holds the shapes it may still take as six small ghosts; a pad is a
	 * solid block. Each pop lights its tile `warm` and points at its neighbours; every shape a neighbour
	 * is ruled out of falls off it, and a tile down to one shape clicks its trace in. In part 2 a closed
	 * loop runs round as a current, red when it is too small and the try rolls back tile by tile in the
	 * reverse order it was placed; the printer head rides the rows and each tile's price flies into the
	 * sum. On the developer's input the board is sealed (`Sealed`).
	 */
	let { view }: { view: ActorView } = $props();

	const box = $derived(titled(view.size));
	const steps = $derived(view.steps);
	const snaps = $derived(snapshots(steps));
	const step = $derived(steps[view.now.index]);
	const d = $derived(step?.data ?? {});
	const ev = $derived(step ? eventOf(step) : 'return');
	const now = $derived(snaps[view.now.index] ?? null);
	const was = $derived(view.prev.index >= 0 ? (snaps[view.prev.index] ?? null) : null);
	/** One step forward plays its move; a merged beat plays the change of its steps as one move. */
	const one = $derived(view.prev.index === view.now.index - 1);
	const t = $derived(view.t);
	const W = $derived(now?.w ?? 1);
	const H = $derived(now?.h ?? 1);

	/** The cells this step changes, in the order they change, and each one's local time. */
	const order = $derived.by(() => {
		if (!now) return new Map<number, number>();
		let list: number[];
		if (one) list = changes(steps, view.now.index);
		else {
			list = [];
			for (let c = 0; c < now.masks.length; c++) if (!was || was.w !== now.w || was.masks[c] !== now.masks[c] || was.from[c] !== now.from[c]) list.push(c);
		}
		const m = new Map<number, number>();
		// A loop's rollback waits for the ring to flare first; a probe's current runs before nothing changes.
		const start = ev === 'loop' || ev === 'clash' || ev === 'giveup' ? 0.35 : 0;
		list.forEach((c, k) => m.set(c, wave(clamp01((t - start) / (1 - start)), k, list.length, { flight: Math.min(0.5, 0.25 + 1 / (list.length + 1)), gap: 0.1 })));
		return m;
	});

	const lx = (x: number) => x + 1;
	const ly = (y: number) => y + 1;
	/** Where shape `i`'s ghost sits in its cell: three across, two down. */
	const slot = (i: number) => ({ x: ((i % 3) + 0.5) / 3, y: 0.27 + Math.floor(i / 3) * 0.46 });
	const glyph = (s: Shape, cx: number, cy: number, r: number) => LINKS[s].map(([dx, dy]) => `M${cx} ${cy}L${cx + dx * r} ${cy + dy * r}`).join('');

	const TONE = ['var(--text)', 'var(--cool-a)', 'var(--cool-b)', 'var(--violet-a)'];

	/** The final check: the current's head along the loop, and where each loop tile stands on it. */
	const ring = $derived(pts(d.ring));
	const ringAt = $derived(new Map(ring.map(([x, y], j) => [y * W + x, j])));
	const finalRun = $derived(ev === 'final' && ring.length > 0 ? easeIn(within(t, 0.02, 0.9)) * 0.4 + within(t, 0.02, 0.9) * 0.6 : -1);

	type Cell = { c: number; x: number; y: number; m: number; pm: number; from: number; pfrom: number; k: number };
	const cells = $derived.by(() => {
		const out: Cell[] = [];
		if (!now) return out;
		for (let c = 0; c < now.masks.length; c++) {
			const m = now.masks[c];
			const pm = was && was.w === now.w ? was.masks[c] : NONE;
			if (m === NONE && pm === NONE) continue;
			const k = order.get(c) ?? 1;
			out.push({ c, x: c % now.w, y: Math.floor(c / now.w), m, pm: order.has(c) ? pm : m, from: now.from[c], pfrom: was && order.has(c) ? was.from[c] : now.from[c], k });
		}
		return out;
	});

	/** The tone a trace shows now: a guess turns ice once the final current has passed it. */
	function toneOf(cell: Cell): string {
		if (cell.from === From.Guess && finalRun >= 0) {
			const j = ringAt.get(cell.c);
			if (j !== undefined && finalRun * ring.length > j + 1) return TONE[From.Deduced];
		}
		return TONE[cell.from] ?? TONE[0];
	}

	/** The board paint: the rim of edge pads, each tile's ground, the pads. */
	const rimGlow = $derived(ev === 'rim' ? glowLevel(t) : 1);
	function paint(p: CellPainter) {
		if (!now) return;
		p.alpha(Math.min(1, 0.5 * rimGlow));
		for (let x = -1; x <= W; x++) {
			p.cell(x, -1, '--line');
			p.cell(x, H, '--line');
		}
		for (let y = 0; y < H; y++) {
			p.cell(-1, y, '--line');
			p.cell(W, y, '--line');
		}
		for (let c = 0; c < now.masks.length; c++) {
			const m = now.masks[c];
			const x = c % W;
			const y = Math.floor(c / W);
			if (m === NONE) continue;
			if (m === PAD) {
				p.alpha(Math.min(1, order.has(c) ? (order.get(c) ?? 1) : 1));
				p.cell(x, y, '--cool-c');
			} else {
				p.alpha(single(m) ? 0.22 : 0.12);
				p.cell(x, y, single(m) ? '--line' : '--dim');
			}
		}
		p.alpha(1);
	}

	/** The tile the code holds, the neighbour it looks at, and what it allows there. */
	const point = $derived.by(() => {
		const keep = ['pop', 'look', 'arrow', 'collapse', 'narrow', 'pass', 'branch', 'guess'];
		const v = view.now.partVars.point;
		return keep.includes(ev) && Array.isArray(v) ? (v as unknown as Pt) : null;
	});
	const neighbor = $derived(['arrow', 'collapse', 'narrow'].includes(ev) && Array.isArray(view.now.partVars.neighbor) ? (view.now.partVars.neighbor as unknown as Pt) : null);
	const possible = $derived(ev === 'arrow' && typeof d.possible === 'string' ? d.possible : null);
	const failAt = $derived(ev === 'clash' && Array.isArray(d.failAt) ? (d.failAt as unknown as Pt) : null);
	const probe = $derived(ev === 'probe' ? pts(d.probe) : []);

	/** Layout of the board in the actor's px, as Grid2D lays it out (centred in the body). */
	const MAX = 56;
	const fit = $derived(fitCells(box.body.w, box.body.h, W + 2, H + 2, { max: MAX }));
	const ox = $derived(box.body.x + (box.body.w - fit.width) / 2);
	const oy = $derived(box.body.y + (box.body.h - fit.height) / 2);
	const px = (x: number) => ox + (lx(x) + 0.5) * fit.cell;
	const py = (y: number) => oy + (ly(y) + 0.5) * fit.cell;

	/** The printer: the row and column its head is over, and the prices flying from it into the sum. */
	const printing = $derived(ev === 'cell' || ev === 'line');
	const row = $derived(Number(d.row ?? 0));
	/** A row step: the carriage returns to the row's start over `RETURN` of the move, then sweeps it. */
	const RETURN = 0.15;
	const SWEEP = 0.7;
	const head = $derived.by(() => {
		if (!printing) return null;
		const k = t;
		if (ev === 'cell') {
			const col = Number(d.col ?? 0);
			const from = col === 0 ? col : col - 1;
			return { x: from + (col - from) * easeOut(within(k, 0, 0.3)), y: row };
		}
		const back = easeOut(within(k, 0, RETURN));
		if (k < RETURN) return { x: (W - 1) * (1 - back), y: row - 1 + back };
		return { x: Math.min(W - 1, ((k - RETURN) / SWEEP) * (W - 1)), y: row };
	});
	/** Where the sum stands: the result's box, or where the source slot will put it while it is still entering. */
	const target = $derived.by(() => {
		const r = view.place('result') ?? slotRects(script.slots, ['source', 'main'], view.stage.w, view.stage.h).source;
		return { x: r.x - view.rect.x + r.w / 2, y: r.y - view.rect.y + r.h * 0.6 };
	});
	const flights = $derived.by(() => {
		if (!printing || !now || !one || view.ms < 260) return [];
		const out: { key: string; text: string; x: number; y: number; k: number }[] = [];
		const xs = ev === 'cell' ? [Number(d.col ?? 0)] : Array.from({ length: W }, (_, x) => x);
		for (const x of xs) {
			const m = now.masks[row * W + x];
			const s = single(m);
			if (!s) continue;
			const factor = 1 + row + x * 1000;
			const start = ev === 'cell' ? 0.2 : RETURN + (x / Math.max(1, W - 1)) * SWEEP;
			const k = within(t, start, ev === 'cell' ? 0.65 : Math.min(0.3, 1 - start));
			if (k <= 0 || k >= 1) continue;
			const sx = px(x);
			const sy = py(row);
			const e = easeOut(k);
			const lift = Math.sin(Math.PI * k) * 40;
			out.push({ key: `${row}:${x}`, text: ev === 'cell' ? `${TIME[s]}×${factor}` : String(TIME[s] * factor), x: sx + (target.x - sx) * e, y: sy + (target.y - sy) * easeIn(k) - lift, k });
		}
		return out;
	});

	const off = $derived(shutOff(view.leaving ? view.t : 0));
	const enter = $derived(view.entering ? easeOut(t) : 1);
</script>

{#if view.mine}
	<Sealed {view} />
{:else}
	<div class="board" style:transform={off.transform} style:filter={off.filter} style:opacity={Math.min(off.fade, enter)}>
		<ActorTitle name="grid" type="DenseGrid<Placement>" note="{W}×{H}" typeShown={view.size.w > 380} />
		<div class="body" style:top="{box.body.y}px" style:height="{box.body.h}px">
			<!-- Sized to the board: Grid2D keeps its aspect from its width, so a wide body would make it taller than the body. -->
			<div class="fit" style:width="{fit.width}px" style:height="{fit.height}px">
			<Grid2D bounds={{ minX: -1, minY: -1, maxX: W, maxY: H }} {paint} maxCell={fit.cell} label="the mainboard: traces, burnt tiles and pads">
				{#each cells as cell (cell.c)}
					{@const X = lx(cell.x)}
					{@const Y = ly(cell.y)}
					{@const s = single(cell.m)}
					{@const ps = single(cell.pm)}
					{@const fresh = cell.pm === NONE}
					<g class="cell" opacity={fresh ? cell.k : 1}>
						{#if cell.m > 0 || cell.pm > 0}
							<!-- Ghosts: the shapes a burnt tile may still take. One ruled out falls off; one restored rises back. -->
							{#each SHAPES as shape, i (shape)}
								{@const hadIt = cell.pm > 0 && !ps && (cell.pm & (1 << i)) !== 0}
								{@const hasIt = cell.m > 0 && !s && (cell.m & (1 << i)) !== 0}
								{#if hadIt || hasIt}
									{@const g = slot(i)}
									{@const fall = hadIt && !hasIt ? easeIn(within(cell.k, 0, 0.6)) : 0}
									{@const rise = hasIt && !hadIt && !fresh ? easeOut(within(cell.k, 0.4, 0.6)) : 1}
									{#if fall < 1}
										<path
											class="ghost"
											d={glyph(shape, X + g.x, Y + g.y + fall * 0.4 + (1 - rise) * 0.25, 0.11)}
											opacity={(1 - fall) * rise * (hadIt && !hasIt ? 1 + 0.6 * (1 - fall) : 1)}
											style:stroke={hadIt && !hasIt ? 'var(--red-a)' : null}
										/>
									{/if}
								{/if}
							{/each}
						{/if}
						{#if ps && ps !== s}
							<!-- A trace taken back (a rollback): it fades out before the ghosts rise. -->
							<path class="trace" d={glyph(ps, X + 0.5, Y + 0.5, 0.5)} style:stroke={TONE[cell.pfrom]} opacity={1 - easeOut(within(cell.k, 0, 0.45))} />
						{/if}
						{#if s}
							{@const clicks = !fresh && ps !== s}
							{@const draw = clicks ? easeOut(within(cell.k, 0.45, 0.4)) : 1}
							{@const flare = clicks ? glowLevel(within(cell.k, 0.45, 0.55)) : 1}
							{#if draw > 0}
								{#if clicks}<path class="halo" d={glyph(s, X + 0.5, Y + 0.5, 0.5 * draw)} style:stroke={toneOf(cell)} opacity={0.5 * Math.max(0, flare - 0.6)} />{/if}
								<path class="trace" d={glyph(s, X + 0.5, Y + 0.5, 0.5 * draw)} style:stroke={toneOf(cell)} />
							{/if}
						{/if}
					</g>
				{/each}

				{#if ev === 'placed' && now}
					<!-- Every given trace and pad pulses once as `placed` counts it. -->
					{#each cells.filter((c) => c.from === From.Given || c.m === PAD) as cell, j (cell.c)}
						{@const k = wave(t, j, 30)}
						<rect class="pulse" x={lx(cell.x) + 0.06} y={ly(cell.y) + 0.06} width="0.88" height="0.88" opacity={Math.sin(Math.PI * k) * 0.9} />
					{/each}
				{/if}

				{#if ev === 'count' && now}
					<!-- `totalTraces`: every tile that is not a pad ticks once as the count passes it. -->
					{@const tiles = cells.filter((c) => c.m !== PAD)}
					{#each tiles as cell, j (cell.c)}
						{@const k = wave(t, j, tiles.length, { flight: 0.2 })}
						<rect class="tick" x={lx(cell.x) + 0.3} y={ly(cell.y) + 0.3} width="0.4" height="0.4" opacity={Math.sin(Math.PI * k)} />
					{/each}
				{/if}

				{#each probe as [x, y], j (x * 64 + y)}
					<!-- The loop check: a current runs out through the tiles the guess placed. -->
					{@const k = within(t, (j / Math.max(1, probe.length)) * 0.5, 0.4)}
					<rect class="probe" x={lx(x) + 0.08} y={ly(y) + 0.08} width="0.84" height="0.84" opacity={Math.sin(Math.PI * k) * 0.8} />
				{/each}

				{#if ring.length > 2 && (ev === 'probe' || ev === 'loop')}
					{@const closed = [...ring, ring[0]].map(([x, y]) => ({ x, y }))}
					{#if ev === 'probe'}
						<Path points={closed} progress={easeOut(within(t, 0.2, 0.75))} tone="warm" width={0.22} />
					{:else}
						<g opacity={1 - easeIn(within(t, 0.3, 0.4))}>
							<Path points={closed} progress={1} tone="red" width={0.22 * glowLevel(within(t, 0, 0.35))} head={false} />
						</g>
					{/if}
				{/if}
				{#if finalRun >= 0}
					<Path points={[...ring, ring[0]].map(([x, y]) => ({ x, y }))} progress={finalRun} tone="ice" width={0.16} />
				{/if}

				{#if failAt}
					<rect class="fail" x={lx(failAt[0]) + 0.04} y={ly(failAt[1]) + 0.04} width="0.92" height="0.92" opacity={Math.sin(Math.PI * within(t, 0, 0.5))} />
				{/if}

				{#if point}
					<rect class="point" x={lx(point[0]) + 0.05} y={ly(point[1]) + 0.05} width="0.9" height="0.9" />
				{/if}
				{#if point && neighbor}
					{@const ax = lx(point[0]) + 0.5}
					{@const ay = ly(point[1]) + 0.5}
					{@const dx = neighbor[0] - point[0]}
					{@const dy = neighbor[1] - point[1]}
					{@const reach = ev === 'arrow' ? easeOut(within(t, 0, 0.5)) : 1}
					<path class="arrow" d="M{ax + dx * 0.32} {ay + dy * 0.32}L{ax + dx * (0.32 + 0.4 * reach)} {ay + dy * (0.32 + 0.4 * reach)}" />
					<path class="arrow" d="M{ax + dx * (0.72 * reach) - dy * 0.12 - dx * 0.12} {ay + dy * (0.72 * reach) + dx * 0.12 - dy * 0.12}L{ax + dx * 0.72 * reach} {ay + dy * 0.72 * reach}L{ax + dx * (0.72 * reach) + dy * 0.12 - dx * 0.12} {ay + dy * (0.72 * reach) - dx * 0.12 - dy * 0.12}" />
				{/if}

				{#if head}
					<!-- The printer's head: a carriage riding the row it prints. -->
					<rect class="head" x={lx(head.x) - 0.02} y={ly(head.y) - 0.12} width="1.04" height="1.24" />
					<rect class="row" x={lx(0)} y={ly(head.y) + 0.02} width={W} height="0.96" />
				{/if}
			</Grid2D>
			</div>
		</div>
		{#if possible && neighbor}
			<!-- The shapes the tile allows its neighbour: a fan beside the neighbour. -->
			<Tag x={px(neighbor[0]) + (neighbor[0] - (point?.[0] ?? 0)) * fit.cell * 0.9} y={py(neighbor[1]) + (neighbor[1] - (point?.[1] ?? 0)) * fit.cell * 0.9 - (neighbor[1] === point?.[1] ? fit.cell * 0.9 : 0)} within={view.size} opacity={within(t, 0.3, 0.3)} size={14}>{possible === 'all' ? 'all' : [...possible].join(' ')}</Tag>
		{/if}
		{#each flights as f (f.key)}
			<Tag x={f.x} y={f.y} size={12} look="chip" opacity={Math.min(1, f.k * 4, (1 - f.k) * 6)} z={4}>{f.text}</Tag>
		{/each}
	</div>
{/if}

<style>
	.board {
		position: absolute;
		inset: 0;
		transform-origin: 50% 50%;
	}
	.body {
		position: absolute;
		left: 0;
		right: 0;
		display: grid;
		place-items: center;
	}
	.ghost {
		fill: none;
		stroke: var(--dim);
		stroke-width: 0.06;
		stroke-linecap: square;
	}
	.trace {
		fill: none;
		stroke-width: 0.24;
		stroke-linecap: square;
	}
	.halo {
		fill: none;
		stroke-width: 0.42;
		stroke-linecap: square;
	}
	.pulse {
		fill: none;
		stroke: var(--warm-a);
		stroke-width: 0.08;
	}
	.tick {
		fill: var(--warm-a);
	}
	.probe {
		fill: color-mix(in srgb, var(--warm-a) 25%, transparent);
		stroke: var(--warm-a);
		stroke-width: 0.05;
	}
	.fail {
		fill: color-mix(in srgb, var(--red-a) 45%, transparent);
		stroke: var(--red-a);
		stroke-width: 0.08;
	}
	.point {
		fill: color-mix(in srgb, var(--warm-a) 14%, transparent);
		stroke: var(--warm-a);
		stroke-width: 0.08;
	}
	.arrow {
		fill: none;
		stroke: var(--warm-a);
		stroke-width: 0.08;
		stroke-linecap: square;
	}
	.head {
		fill: none;
		stroke: var(--warm-a);
		stroke-width: 0.1;
	}
	.row {
		fill: color-mix(in srgb, var(--warm-a) 8%, transparent);
	}
</style>

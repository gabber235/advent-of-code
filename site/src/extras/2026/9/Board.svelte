<script lang="ts">
	import { Grid2D, Path, clamp01, easeIn, easeInOut, easeOut, glowLevel, lerp, shutOff, within, fitCells, type CellPainter } from '#lib/replay/index.js';
	import { ActorTitle, Tag, finishFont, slotRects, titled, wave, type ActorView } from '#lib/replay/stage/index.js';
	import { From, LINKS, NONE, PAD, SHAPES, TAG_LANDS, TIME, changes, price, printerTime, pts, single, snapshots, type Pt, type Shape } from './board';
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
	/** The rim's cells clockwise from the top left corner, for the wall of edge pads lighting round on line 110. */
	const rim = $derived.by(() => {
		const out: Pt[] = [];
		for (let x = -1; x <= W; x++) out.push([x, -1]);
		for (let y = 0; y <= H; y++) out.push([W, y]);
		for (let x = W - 1; x >= -1; x--) out.push([x, H]);
		for (let y = H - 1; y >= 0; y--) out.push([-1, y]);
		return out;
	});
	function paint(p: CellPainter) {
		if (!now) return;
		p.alpha(0.5);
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

	/** Text widths for keeping a tag's way clear: a 12 px mono letter (the titles), a pixel font letter per px of size (the tags and the sum). */
	const MONO_12 = 7.2;
	const PIXEL_EM = 0.41;
	const TAG_FONT = 12;

	/** The printer: the row and column its head is over, and the prices flying from it into the sum. */
	const printing = $derived(ev === 'cell' || ev === 'line');
	const row = $derived(Number(d.row ?? 0));
	/**
	 * The printer's head, as a span of the row it is over (`x`, `w` in cells): on a cell step it is one
	 * cell wide and rides to that cell; on a row step it is a line printer's bar as wide as the board,
	 * which prints the whole row at once (its hammers strike left to right) and steps down a row. Every
	 * move starts where the head stood at the end of the step before (`from`), so a merged beat of cell
	 * steps glides once over the cells it prints, and the first row step widens the head into the bar
	 * from the cell it stopped on. It fades in on the first print step, where it stood nowhere before.
	 */
	type Head = { x: number; w: number; y: number };
	const headOf = (s: (typeof steps)[number] | undefined): Head | null => {
		if (!s || s.line !== 228 || s.part !== step?.part) return null;
		const r = Number(s.data?.row ?? 0);
		return 'col' in (s.data ?? {}) ? { x: Number(s.data?.col ?? 0), w: 1, y: r } : { x: 0, w: W, y: r };
	};
	/** The sum opens on this step: the printer waits until it stands on screen (`printerTime`). */
	const opening = $derived(printing && view.now.actors.some((a) => a.id === 'result' && a.since === view.now.index));
	/** The printer's own time in this step: the head, the hammers and the tags run on it. */
	const pt = $derived(printing ? printerTime(view.now.beats, opening, t) : t);
	const head = $derived.by(() => {
		const to = printing ? headOf(step) : null;
		if (!to) return null;
		const from = view.prev.index < view.now.index ? headOf(steps[view.prev.index]) : null;
		const e = easeInOut(within(pt, 0, ev === 'cell' ? 0.45 : 0.4));
		const a = from ?? to;
		return { x: lerp(a.x, to.x, e), w: lerp(a.w, to.w, e), y: lerp(a.y, to.y, e), shown: from ? 1 : within(pt, 0, 0.3) };
	});
	/** On a row step, when each hammer strikes its cell (0 to 1 of the move), left to right after the bar arrives. */
	const strike = (x: number) => 0.3 + (x / Math.max(1, W - 1)) * 0.2;
	/**
	 * Where a tag lands: on the sum's wheels, right of its `part N =`, in the result's box (or where its
	 * slot will put it while it is still entering), in this actor's px. The answer is centred in the box,
	 * so the wheels' centre sits half the label's width and half the gap right of the box's middle,
	 * whatever their number.
	 */
	const target = $derived.by(() => {
		const r = view.place('result') ?? slotRects(script.slots, ['sum', 'main'], view.stage.w, view.stage.h).sum;
		const mid = titled(r).mid;
		const font = finishFont(r);
		const label = 'part 1 ='.length * PIXEL_EM * 0.75 * font;
		return { x: r.x - view.rect.x + mid.x + label / 2 + 6, y: r.y - view.rect.y + mid.y };
	});
	/** The board's title, `grid: DenseGrid<Placement> · W×H`, as wide as `ActorTitle` sets it (12 px mono). */
	const titleWidth = $derived(8 + ((view.size.w > 380 ? 'grid: DenseGrid<Placement> · ' : 'grid · ') + `${W}×${H}`).length * MONO_12);
	/**
	 * A tag's way from its cell to the sum, clear of every other mark: straight up its own column to the
	 * board's rim (so it never rises out of a pad it passes on a slant), along the rim to a lane right of
	 * the board's title, up through the gap over the board, and into the wheels from below (or from the
	 * right, when the title pushes the lane past them), never over the board's title or the sum's label.
	 */
	function way(sx: number, sy: number, half: number): { x: number; y: number }[] {
		const lane = Math.max(target.x, Math.min(titleWidth + half + 10, view.size.w - half));
		const top = oy + fit.cell * 0.5;
		const out = [
			{ x: sx, y: sy },
			{ x: sx, y: top },
			{ x: lane, y: top }
		];
		if (lane - target.x > 1) out.push({ x: lane, y: target.y });
		out.push({ x: target.x, y: target.y });
		return out;
	}
	/** The point a share `e` of the way along a path of straight legs. */
	function along(points: { x: number; y: number }[], e: number): { x: number; y: number } {
		const legs = points.slice(1).map((p, i) => Math.hypot(p.x - points[i].x, p.y - points[i].y));
		let left = e * legs.reduce((a, b) => a + b, 0);
		for (let i = 0; i < legs.length; i++) {
			if (left <= legs[i] || i === legs.length - 1) {
				const f = legs[i] > 0 ? Math.min(1, left / legs[i]) : 1;
				return { x: lerp(points[i].x, points[i + 1].x, f), y: lerp(points[i].y, points[i + 1].y, f) };
			}
			left -= legs[i];
		}
		return points[points.length - 1];
	}
	/**
	 * The price flying from the printer into the sum: one tag per step, so tags never cross each other.
	 * A cell step sends `time×positionFactor` from its cell; a row step sends the row's total from the
	 * middle of the bar once its hammers have struck. It leaves and lands at rest, on the printer's time,
	 * so on the step the sum opens it waits for the sum and lands on it as the sum takes its value.
	 */
	const flights = $derived.by(() => {
		// A trip shorter than this cannot read as travel (craft, Timing): the sum still rolls up, no tag flies.
		if (!printing || !now || !one || view.ms < 400) return [];
		let text = '';
		let sx = 0;
		let start = opening ? 0 : 0.2;
		if (ev === 'cell') {
			const x = Number(d.col ?? 0);
			const s = single(now.masks[row * W + x]);
			if (!s) return [];
			text = `${TIME[s]}×${1 + row + x * 1000}`;
			sx = px(x);
		} else {
			let total = 0;
			// The total leaves from the priced tile nearest the bar's middle, in a column with no pad above it where
			// one has none: a pad prints 0 and stays quiet, so no tag rises from or through one.
			const clear = (x: number) => !Array.from({ length: row }, (_, y) => now.masks[y * W + x]).includes(PAD);
			const rank = (x: number) => Math.abs(x - (W - 1) / 2) + (clear(x) ? 0 : W);
			let from = -1;
			for (let x = 0; x < W; x++) {
				const p = price(now.masks[row * W + x], x, row);
				total += p;
				if (p > 0 && (from < 0 || rank(x) < rank(from))) from = x;
			}
			if (total === 0) return [];
			text = String(total);
			sx = px(from);
			start = strike(W - 1) + 0.05;
		}
		const k = within(pt, start, TAG_LANDS - start);
		if (k <= 0 || k >= 1) return [];
		const at = along(way(sx, py(row), (text.length * PIXEL_EM * TAG_FONT + 8) / 2), easeInOut(k));
		return [{ key: `${row}:${ev}`, text, x: at.x, y: at.y, k }];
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

				{#if ev === 'rim' && now}
					<!-- `outsideSides`: the rim lights round the board as a wall of edge pads, a pad lamp running clockwise. -->
					{#each rim as [x, y], j (j)}
						{@const k = wave(t, j, rim.length, { flight: 0.3 })}
						{#if k > 0 && k < 1}<rect class="rimlit" x={lx(x) + 0.06} y={ly(y) + 0.06} width="0.88" height="0.88" opacity={Math.sin(Math.PI * k) * 0.9} />{/if}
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

				<!-- A probe that closes the whole circuit (the last try) draws no ring of its own: the final check's current lights it as it passes, so the loop is never lit whole before the spark runs. -->
				{#if ring.length > 2 && ((ev === 'probe' && ring.length < Number(view.now.partVars.totalTraces ?? Infinity)) || ev === 'loop')}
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
					<!-- The printer's head: a carriage riding the row, then a line printer's bar over it. -->
					<g opacity={head.shown}>
						<rect class="row" x={lx(0)} y={ly(head.y) + 0.02} width={W} height="0.96" />
						{#if ev === 'line' && now}
							<!-- Each hammer strikes its trace as the bar prints the row, left to right. -->
							{#each Array.from({ length: W }, (_, x) => x) as x (x)}
								{#if single(now.masks[row * W + x])}
									{@const k = within(pt, strike(x), 0.25)}
									{#if k > 0 && k < 1}<rect class="hit" x={lx(x) + 0.1} y={ly(row) + 0.1} width="0.8" height="0.8" opacity={Math.sin(Math.PI * k) * 0.7} />{/if}
								{/if}
							{/each}
						{/if}
						<rect class="head" x={lx(head.x) - 0.02} y={ly(head.y) - 0.12} width={head.w + 0.04} height="1.24" />
					</g>
				{/if}
			</Grid2D>
			</div>
		</div>
		{#if possible && neighbor}
			<!-- The shapes the tile allows its neighbour: a fan beside the neighbour. -->
			<Tag x={px(neighbor[0]) + (neighbor[0] - (point?.[0] ?? 0)) * fit.cell * 0.9} y={py(neighbor[1]) + (neighbor[1] - (point?.[1] ?? 0)) * fit.cell * 0.9 - (neighbor[1] === point?.[1] ? fit.cell * 0.9 : 0)} within={view.size} opacity={within(t, 0.3, 0.3)} size={14}>{possible === 'all' ? 'all' : [...possible].join(' ')}</Tag>
		{/if}
		{#each flights as f (f.key)}
			<Tag x={f.x} y={f.y} size={TAG_FONT} look="chip" opacity={Math.min(1, f.k * 4, (1 - f.k) * 6)} z={4}>{f.text}</Tag>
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
	/* The flare round a trace clicking in: blurred, so the glow fades out instead of ending at the stroke's square edge. */
	.halo {
		fill: none;
		stroke-width: 0.42;
		stroke-linecap: square;
		filter: blur(2px);
	}
	.pulse {
		fill: none;
		stroke: var(--warm-a);
		stroke-width: 0.08;
	}
	.tick {
		fill: var(--warm-a);
	}
	.rimlit {
		fill: var(--cool-c);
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
	.hit {
		fill: color-mix(in srgb, var(--warm-a) 30%, transparent);
	}
</style>

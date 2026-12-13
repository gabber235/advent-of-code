<script lang="ts">
	import { Redact, arc, easeIn, easeOut, flareFilter, glowLevel, shutOff, within } from '#lib/replay/index.js';
	import { ActorTitle, NARROW, titled, wave, type ActorView } from '#lib/replay/stage/index.js';
	import { ARROWS, boardBox, rootOf, short, toneOf, worldAt, type Card, type Cell, type Row, type World } from './model';

	/**
	 * `ledger`, the schematic's room cards: one per letter, each with its two squares (an example's) and
	 * its door table, four rows `from` ↑ → ↓ ← by four columns `to`. A row the code writes (96, 121)
	 * flies in from the plan's doors and waits in small warm type over its cells; when the level is done
	 * (the next 136, or the return) the waiting numbers drop into their cells, pushing the old ones out,
	 * and that level becomes `below`. During the detailed search the card of the block the code reads
	 * lights the row of the side it entered by. On the developer's input a cell shows only how many
	 * digits its number has; the 36 cards stand as a stack of card edges with `T` pinned on top and the
	 * card being written pulled out; a phone shows two cards, the one being written and the one read.
	 */
	let { view }: { view: ActorView } = $props();

	const index = $derived(view.leaving ? view.prev.index : view.now.index);
	const world = $derived(worldAt(view.steps, index));
	const before = $derived(worldAt(view.steps, view.prev.index));
	const step = $derived(view.steps[index]);
	const mine = $derived(view.mine || world.rooms.some((r) => !r.recursive));
	/** A phone: the ledger is a band over the plan, with room for two cards side by side. */
	const narrow = $derived(view.stage.w < NARROW);
	const box = $derived(titled(view.size));
	const off = $derived(shutOff(view.leaving ? view.t : 0));
	const root = $derived(rootOf(world));
	/** The move into this step plays forward (not a jump or a step back). */
	const forward = $derived(view.prev.index === view.now.index - 1);
	const t = $derived(forward ? view.t : 1);

	/** The card being read now (the detailed search's block letter), by room index. */
	const read = $derived(world.spot ? world.rooms.findIndex((r) => r.name === world.spot!.letter) : -1);
	/** The card being written: the room worked on, or during the parse the last card made. */
	const writing = $derived(world.room >= 0 ? world.room : world.level < 0 ? world.carded - 1 : -1);

	interface Place {
		room: number;
		x: number;
		y: number;
		w: number;
		h: number;
	}
	const HEAD = 16;
	const many = $derived(world.rooms.length > 8);
	/** Where each card shown stands, and on the developer's input the stack of the others. */
	const places = $derived.by((): Place[] => {
		const n = world.rooms.length;
		const top = box.body.y + (narrow ? 0 : HEAD);
		const h = box.body.h - (narrow ? 0 : HEAD);
		if (narrow) {
			// Two fixed places: the card being written on the left, the card read (or `T`, or the one before) on the right.
			const first = writing >= 0 ? writing : Math.max(0, root);
			const other = read >= 0 && read !== first ? read : first !== root && root >= 0 ? root : first - 1;
			const w = (view.size.w - 18) / 2;
			return [first, other].flatMap((room, i) => (room >= 0 && room < world.carded ? [{ room, x: 6 + i * (w + 6), y: top + 2, w, h: h - 4 }] : []));
		}
		if (!many) {
			const ch = Math.min(118, (h - 4) / Math.max(1, n));
			return world.rooms.map((_, room) => ({ room, x: 6, y: top + 2 + room * ch, w: view.size.w - 12, h: ch - 6 }));
		}
		const ch = Math.min(112, (h - 4) * 0.36);
		const out: Place[] = [];
		if (root >= 0) out.push({ room: root, x: 6, y: top + 2, w: view.size.w - 12, h: ch - 6 });
		if (writing >= 0 && writing !== root) out.push({ room: writing, x: 6, y: top + 2 + ch, w: view.size.w - 12, h: ch - 6 });
		return out;
	});
	/** The stack of card edges on the developer's input: one per room, lit once its row is written this level. */
	const stack = $derived.by(() => {
		if (!many || narrow) return null;
		const ch = Math.min(112, (box.body.h - HEAD - 4) * 0.36);
		const y = box.body.y + HEAD + 2 + 2 * ch + 4;
		const h = box.body.y + box.body.h - y - 4;
		return { y, h, gap: Math.max(2, Math.min(6, h / world.rooms.length)) };
	});

	/** Row height inside a card: a waiting number over the cell's own. */
	const geom = (p: Place) => {
		const side = narrow ? 14 : mine ? 26 : 30;
		const rowH = (p.h - 6) / 4;
		// On a wide stage a row holds two lines (the waiting number over the cell's own), so its type is half the row.
		const font = Math.max(10, Math.min(15, narrow ? rowH * 0.62 : rowH * 0.5));
		// The table spans the card less the side column, its gap and the arrow column.
		const cellW = (p.w - 2 - side - 8 - 14) / 4;
		return { side, rowH, font, cellW };
	};

	/** The card a step draws in: made at 84, its letter stamped at 79. */
	const drawn = (room: number) => {
		if (room < world.carded - 1) return 1;
		if (room === world.carded - 1) return step?.line === 84 ? easeOut(t) : 1;
		if (room === world.titled - 1 && step?.line === 79) return 0.18 * easeOut(t);
		return room < world.titled ? 0.18 : 0;
	};

	/** A row's cells, or nothing yet. */
	const cellOf = (row: Row | undefined, to: number): Cell | undefined | 'hidden' => (row === 'hidden' ? 'hidden' : row?.[to]);

	/** The numbers flying in this step: the row just written, from the plan's doors to the card. */
	const flight = $derived.by(() => {
		// A throw needs time to read as travel: in a fast stretch the numbers land in place instead.
		if (!world.row || writing < 0 || !forward || view.ms < 450) return null;
		const plan = view.place('plan');
		if (!plan) return null;
		const b = boardBox(plan.w, plan.h);
		const ox = plan.x - view.rect.x + b.x;
		const oy = plan.y - view.rect.y + b.y;
		const doors = [
			{ x: ox + b.s / 2, y: oy },
			{ x: ox + b.s, y: oy + b.s / 2 },
			{ x: ox + b.s / 2, y: oy + b.s },
			{ x: ox, y: oy + b.s / 2 }
		];
		return { doors, from: world.from };
	});

	/** Whether the waiting numbers drop into their cells on this step (a level is done). */
	const dropping = $derived(forward && (step?.line === 136 || step?.line === 137) && before.cards.some((c) => c.pending.some((r) => r !== undefined)));

	const fmt = (v: Cell | undefined | 'hidden') => (v === undefined ? '·' : v === null ? '-' : v === 'hidden' ? '' : short(v));
</script>

{#snippet value(v: Cell | undefined | 'hidden', font: number)}
	{#if v === 'hidden'}
		<Redact hidden width={2} />
	{:else if mine && typeof v === 'number'}
		<span class="digits" title="digits"><Redact hidden width={1} /><span style:font-size="{font}px">{v}</span></span>
	{:else}
		{fmt(v)}
	{/if}
{/snippet}

<!-- On a phone a waiting number is a warm mark over its cell (it flew in a moment before); it drops in as a number. -->
{#snippet waiting(v: Cell | undefined | 'hidden', font: number, filter: string | null)}
	{#if narrow}
		<span class="mark" style:filter title="waiting: {fmt(v)}"></span>
	{:else}
		<span class="pend" style:font-size="{Math.max(10, font * 0.8)}px" style:filter>{@render value(v, Math.max(10, font * 0.8))}</span>
	{/if}
{/snippet}

{#snippet card(p: Place, c: Card, was: Card)}
	{@const g = geom(p)}
	{@const room = world.rooms[p.room]}
	{@const k = drawn(p.room)}
	{@const tone = mine ? '--cool-b' : toneOf(world.rooms, room?.name ?? null)}
	<div
		class="card"
		class:writing={p.room === writing}
		class:read={p.room === read}
		style:left="{p.x}px"
		style:top="{p.y}px"
		style:width="{p.w}px"
		style:height="{p.h}px"
		style:clip-path="inset(0 0 {100 - k * 100}% 0)"
		style:--tone="var({tone})"
	>
		{#if !narrow}
			<div class="side" style:width="{g.side}px">
				<span class="letter" style:font-size="{Math.min(26, g.rowH * 1.2)}px">
					{#if room?.name}{room.name}{:else}<Redact hidden width={1} />{/if}
				</span>
				{#if room?.recursive && room.mundane && p.h > 70}
					{@const n = room.recursive.length}
					{@const px = Math.max(2, Math.floor((g.side - 6) / n))}
					<svg class="mini" width={n * px} height={n * px} viewBox="0 0 {n} {n}" shape-rendering="crispEdges" aria-hidden="true">
						{#each room.recursive as line, y (y)}
							{#each [...line] as ch, x (x)}<rect {x} {y} width="1" height="1" fill="var({toneOf(world.rooms, ch)})" />{/each}
						{/each}
					</svg>
					<svg class="mini" width={n * px} height={n * px} viewBox="0 0 {n} {n}" shape-rendering="crispEdges" aria-hidden="true">
						{#each room.mundane as line, y (y)}
							{#each [...line] as ch, x (x)}<rect {x} {y} width="1" height="1" fill={ch === '#' ? 'var(--line)' : 'var(--dim)'} />{/each}
						{/each}
					</svg>
				{/if}
			</div>
		{:else}
			<span class="tab">{#if room?.name}{room.name}{:else}<Redact hidden width={1} />{/if}</span>
		{/if}
		<div class="table" style:left="{g.side + 4}px" style:font-size="{g.font}px">
			{#each [0, 1, 2, 3] as from (from)}
				{@const lit = p.room === read && world.spot?.side === from}
				<div class="row" class:lit style:height="{g.rowH}px" style:top="{2 + from * g.rowH}px">
					<span class="arrow">{ARROWS[from]}</span>
					{#each [0, 1, 2, 3] as to (to)}
						{@const cur = cellOf(c.cur[from], to)}
						{@const pend = cellOf(c.pending[from], to)}
						{@const old = cellOf(was.cur[from], to)}
						{@const drop = dropping && c.level !== was.level && c.cur[from] !== undefined ? easeIn(step?.line === 137 ? within(t, 0, 0.25) : t) : 1}
						{@const landing = p.room === writing && world.row && from === world.from && !(before.cards[p.room]?.pending[from] === c.pending[from])}
						{@const land = landing && flight ? wave(t, to, 4, { flight: 0.55 }) : 1}
						{@const hot = lit && world.inside.some((i) => i.side === to)}
						<span class="cell" class:hot style:width="{g.cellW}px" style:left="{14 + to * g.cellW}px">
							{#if pend !== undefined && land >= 1}
								{@render waiting(pend, g.font, landing ? flareFilter(glowLevel(within(t, 0.55 + to * 0.1, 0.3))) : null)}
							{/if}
							{#if drop < 1}
								<!--
									The old number squeezes shut like a line on the tube while the waiting one still waits over it
									(a mark on a phone); then the waiting one drops into its slot.
								-->
								{@const out = within(drop, 0, 0.4)}
								{@const fall = within(drop, 0.4, 0.6)}
								{@const lift = narrow ? g.rowH * 0.35 : Math.max(0, g.rowH - 2 - g.font)}
								{#if out < 1}
									<span class="val" style:transform="scaleY({1 - out})" style:opacity={1 - out * 0.6}>{@render value(old, g.font)}</span>
									{@render waiting(cur, g.font, null)}
								{:else}
									<span class="val now" style:transform="translateY({(fall - 1) * lift}px)">{@render value(cur, g.font)}</span>
								{/if}
							{:else}
								<span class="val" class:empty={cur === undefined}>{@render value(cur, g.font)}</span>
							{/if}
						</span>
					{/each}
				</div>
			{/each}
		</div>
	</div>
{/snippet}

<div class="ledger" style:transform={off.transform} style:filter={off.filter} style:opacity={off.fade}>
	<ActorTitle name="ledger" note={world.level >= 1 ? `below = level ${world.level - 1}` : `${world.carded} rooms`} />
	{#if !narrow}
		<div class="heads" style:top="{box.body.y}px" style:left="{(mine ? 26 : 30) + 6 + 4 + 14}px" style:right="10px">
			{#each ARROWS as a (a)}<span>{a}</span>{/each}
		</div>
	{/if}
	<!-- Keyed by place on a phone (a card's role changes, its place does not); by room on a wide stage. -->
	{#each places as p, i (narrow ? i : p.room)}
		{@const c = world.cards[p.room]}
		{@const was = before.cards[p.room] ?? c}
		{#if c}{@render card(p, c, was)}{/if}
	{/each}
	{#if stack}
		<div class="stack" style:top="{stack.y}px" style:height="{stack.h}px" aria-hidden="true">
			{#each world.cards as c, room (room)}
				{@const done = c.pending.every((r) => r !== undefined)}
				{@const made = room < world.carded}
				<span
					class="edge"
					class:done
					class:made
					class:now={room === writing}
					style:top="{room * stack.gap}px"
					style:height="{Math.max(1, stack.gap - 1)}px"
				></span>
			{/each}
		</div>
	{/if}
	{#if flight && world.row && writing >= 0}
		{@const p = places.find((q) => q.room === writing)}
		{#if p}
			{@const g = geom(p)}
			{#each [0, 1, 2, 3] as to (to)}
				{@const v = cellOf(world.row, to)}
				{@const k = wave(t, to, 4, { flight: 0.55 })}
				{#if v !== undefined && v !== null && k > 0 && k < 1}
					{@const a = flight.doors[to]}
					{@const b = { x: p.x + g.side + 4 + 14 + (to + 0.5) * g.cellW, y: p.y + 2 + world.from * g.rowH + g.rowH * 0.3 }}
					{@const q = arc(a, b, k, 40)}
					<span class="fly" style:left="{q.x}px" style:top="{q.y}px" style:font-size="{g.font}px">{@render value(v, g.font)}</span>
				{/if}
			{/each}
		{/if}
	{/if}
</div>

<style>
	.ledger {
		position: absolute;
		inset: 0;
		transform-origin: 50% 55%;
	}
	.heads,
	.card,
	.fly {
		font-family: var(--pixel);
		line-height: 1;
	}
	.heads {
		position: absolute;
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		color: var(--dim);
		font-size: 13px;
		text-align: center;
	}
	.card {
		position: absolute;
		border: 1px solid var(--line);
		background: color-mix(in srgb, var(--bg) 70%, transparent);
		transition: border-color 220ms var(--ease-out);
	}
	.card.writing {
		border-color: var(--cool-b);
	}
	.card.read {
		border-color: var(--warm-a);
	}
	.side {
		position: absolute;
		left: 3px;
		top: 3px;
		bottom: 3px;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 3px;
	}
	.letter {
		color: var(--tone);
	}
	.tab {
		position: absolute;
		left: 3px;
		top: 3px;
		color: var(--tone);
		font-size: 15px;
	}
	.mark {
		position: absolute;
		left: 32%;
		right: 32%;
		top: 1px;
		height: 2px;
		background: var(--warm-a);
	}
	.mini {
		display: block;
	}
	.table {
		position: absolute;
		top: 0;
		right: 4px;
		bottom: 0;
	}
	.row {
		position: absolute;
		left: 0;
		right: 0;
		transition: background-color 200ms var(--ease-out);
	}
	.row.lit {
		background: color-mix(in srgb, var(--warm-a) 14%, transparent);
	}
	.arrow {
		position: absolute;
		left: 0;
		bottom: 2px;
		color: var(--dim);
		font-size: 0.8em;
	}
	.cell {
		position: absolute;
		top: 0;
		bottom: 0;
		overflow: hidden;
		text-align: center;
		color: var(--text);
	}
	.cell.hot .val {
		color: var(--warm-a);
	}
	.val {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 2px;
		white-space: nowrap;
	}
	.val.empty {
		color: var(--dim);
	}
	.pend {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		color: var(--warm-a);
		white-space: nowrap;
	}
	.digits {
		display: inline-flex;
		align-items: baseline;
		gap: 2px;
	}
	.stack {
		position: absolute;
		left: 10px;
		right: 10px;
	}
	.edge {
		position: absolute;
		left: 0;
		right: 0;
		background: var(--line);
		opacity: 0;
		transition:
			background-color 200ms var(--ease-out),
			opacity 200ms var(--ease-out);
	}
	.edge.made {
		opacity: 1;
	}
	.edge.done {
		background: var(--cool-mid);
	}
	.edge.now {
		background: var(--cool-b);
	}
	.fly {
		position: absolute;
		transform: translate(-50%, -50%);
		color: var(--warm-a);
		white-space: nowrap;
		text-shadow: 0 0 8px color-mix(in srgb, var(--warm-a) 60%, transparent);
		z-index: 3;
	}
	@media (prefers-reduced-motion: reduce) {
		.card,
		.row,
		.edge {
			transition: none;
		}
	}
</style>

<script lang="ts">
	import { Redact, arc, easeIn, easeInOut, easeOut, flareFilter, glowLevel, shutOff, within } from '#lib/replay/index.js';
	import { PAD } from '#lib/replay/stage/layout.js';
	import { ActorTitle, NARROW, TITLE, finishFont, titled, wave, type ActorView } from '#lib/replay/stage/index.js';
	import { along, heldFrame, rounded } from './board';
	import { ARROWS, LAND, RESULT_NARROW, WALK, boardBox, inputLayout, inputSquare, opened, rootOf, short, toneOf, worldAt, type Card, type Cell, type Row } from './model';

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
	const off = $derived(shutOff(view.leaving ? view.t : 0));
	const root = $derived(rootOf(world));
	/** The move into this step plays forward (not a jump or a step back). */
	const forward = $derived(view.prev.index === view.now.index - 1);
	const t = $derived(forward ? view.t : 1);
	/**
	 * A phone's return: the ledger keeps its box while the walker crosses and moves into its new one as
	 * the result's column opens on its arrival (`heldFrame`).
	 */
	const open = $derived(opened(t));
	const held = $derived(narrow && world.done && forward && t < 1 ? heldFrame(view, 'side', open) : null);
	const size = $derived(held ?? view.size);
	const box = $derived(titled(size));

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
		/** A card on its way off (a phone's second card at the return), fading. */
		fade?: number;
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
			// At the return `T`'s card keeps its width while the result's column narrows the band, until
			// it fills what is left; the card beside it fades out as the band closes over it.
			const w = (view.size.w - 18) / 2;
			if (world.done && root >= 0) {
				const kept = Math.min(size.w - 12, (view.stage.w - 2 * PAD - 18) / 2);
				// While the walker crosses, the two cards stay as the last level left them, `T`'s on the right.
				// As the result's column opens, the other card fades out first, then `T`'s slides into its place.
				const prior = before.room >= 0 && before.room !== root ? before.room : -1;
				if (held && open < 1 && prior >= 0) {
					const slide = easeInOut(within(open, 0.4, 0.6));
					return [
						{ room: root, x: 6 + (kept + 6) * (1 - slide), y: top + 2, w: kept, h: h - 4 },
						{ room: prior, x: 6, y: top + 2, w: kept, h: h - 4, fade: 1 - within(open, 0, 0.45) }
					];
				}
				return [{ room: root, x: 6, y: top + 2, w: kept, h: h - 4 }];
			}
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
		// Every edge fits the room left under the cards, however short.
		return { y, h, gap: Math.max(0, Math.min(6, h / world.rooms.length)) };
	});

	/** The room has its two squares to show (an example's). */
	const squares = (room: number) => !!world.rooms[room]?.recursive && !!world.rooms[room]?.mundane;

	/** Row height inside a card: a waiting number over the cell's own. */
	const geom = (p: Place) => {
		const side = narrow ? (squares(p.room) ? 24 : 14) : mine ? 26 : 30;
		const rowH = (p.h - 6) / 4;
		// On a wide stage a row holds two lines (the waiting number over the cell's own), so its type is half the row.
		const font = Math.max(10, Math.min(15, narrow ? rowH * 0.62 : rowH * 0.5));
		// The table spans the card less the side column, its gap and the arrow column.
		const cellW = (p.w - 2 - side - 8 - 14) / 4;
		// The letter heads the side column; the two squares stand under it, as large as the column allows.
		const letter = narrow ? 15 : Math.min(26, rowH * 1.2);
		return { side, rowH, font, cellW, letter };
	};

	/**
	 * Where a card's two squares (letters, then walls) stand, in the card's px: under its letter, sized
	 * smoothly with the card, so a card that grows (the input leaving at level 0) grows them with it.
	 */
	const minis = (p: Place, g: ReturnType<typeof geom>) => {
		const s = Math.max(4, Math.min(g.side - 6, (p.h - 12 - g.letter - 3) / 2));
		const x = 3 + (g.side - s) / 2;
		const y = 3 + g.letter + 3;
		return [
			{ x, y, s },
			{ x, y: y + s + 3, s }
		];
	};

	/**
	 * `Room(name, …)` (84): the room's letter square and wall square lift off the printed schematic and
	 * drop into its new card, one after the other, landing as the card finishes drawing in. Their
	 * printed squares dim where they were (the input's own move).
	 */
	const falling = $derived.by(() => {
		if (step?.line !== 84 || !forward || view.ms < 300) return null;
		const room = world.carded - 1;
		const r = world.rooms[room];
		const ip = view.place('input');
		const p = places.find((q) => q.room === room);
		if (!r?.recursive || !r.mundane || !ip || !p) return null;
		const g = geom(p);
		const m = minis(p, g);
		const lay = inputLayout(titled({ w: ip.w, h: ip.h }).body, world.rooms.length, narrow);
		const ox = ip.x - view.rect.x;
		const oy = ip.y - view.rect.y;
		return [1, 2].map((block, i) => {
			const a = inputSquare(lay, room, block, r.recursive!.length);
			const k = within(t, 0.08 + i * 0.16, 0.62);
			const from = { x: ox + a.x + a.w / 2, y: oy + a.y + a.h / 2 };
			const to = { x: p.x + m[i].x + m[i].s / 2, y: p.y + m[i].y + m[i].s / 2 };
			// A drop: across with a soft start, down under its weight, a little hop off the page first.
			const at = { x: from.x + (to.x - from.x) * easeInOut(k), y: from.y + (to.y - from.y) * easeIn(k) - 14 * Math.sin(Math.PI * Math.min(1, k * 1.6)) * (1 - k) };
			return { room, block, k, x: at.x, y: at.y, w: a.w + (m[i].s - a.w) * easeIn(k), h: a.h + (m[i].s - a.h) * easeIn(k) };
		});
	});
	/** A square of a card still in the air: its place in the card waits for it. */
	const aloft = (room: number, block: number) => !!falling?.some((f) => f.room === room && f.block === block && f.k < 1);

	/**
	 * The return (137): once the walker reaches the → door, `T`'s ← → cell lifts out of its card and flies
	 * to the result, where it lands and flares; the cell keeps its number, lit warm.
	 */
	/** A route whose corners round off within `r` px of them, so its legs keep to their lanes. */
	const tight = (pts: { x: number; y: number }[], r: number) =>
		pts.flatMap((p, i) => {
			if (i === 0 || i === pts.length - 1) return [p];
			const toward = (q: { x: number; y: number }) => {
				const d = Math.hypot(q.x - p.x, q.y - p.y) || 1;
				const f = Math.min(0.5, r / d);
				return { x: p.x + (q.x - p.x) * f, y: p.y + (q.y - p.y) * f };
			};
			return [toward(pts[i - 1]), p, toward(pts[i + 1])];
		});
	const lifting = $derived(step?.line === 137 && root >= 0 ? (forward ? within(t, WALK, 1 - WALK) : 1) : 0);
	const lifted = $derived.by(() => {
		const k = within(t, WALK, LAND - WALK);
		if (step?.line !== 137 || !forward || k <= 0 || k >= 1) return null;
		const res = view.place('result');
		const p = places.find((q) => q.room === root);
		if (!res || !p) return null;
		const g = geom(p);
		const a = { x: p.x + g.side + 4 + 14 + 1.5 * g.cellW, y: p.y + 2 + 3 * g.rowH + g.rowH - 2 - g.font / 2 };
		const font = narrow ? RESULT_NARROW : finishFont({ w: res.w, h: res.h });
		// The answer stands right of `part 1 =` at the result's centre (alone in a phone's column).
		const top = res.y - view.rect.y;
		const b = { x: res.x - view.rect.x + res.w / 2 + (narrow ? 0 : (font * 0.3 * 8 + 12) / 2), y: top + TITLE + (res.h - TITLE) / 2 };
		/**
		 * Its own lane, clear of every title it passes. On a wide stage it rises straight up out of its
		 * column (the ledger's note folds away for it) into the result's band, runs along the band under
		 * `part 1 =`, and rises onto its place; on a phone it slides out of its row to the result's
		 * column, which stands empty under the answer, and rises up it.
		 */
		const lane = top + res.h - 6 - g.font * 0.6;
		const route = narrow ? [a, { x: b.x, y: a.y }, b] : [a, { x: a.x, y: lane }, { x: b.x, y: lane }, b];
		const s = easeInOut(k);
		const q = along(rounded(tight(route, 8)), s);
		// It takes the answer's size and its wheels' spacing on its last rise, past `part 1 =`, so it lands as the answer is.
		const grow = easeInOut(within(s, 0.88, 0.12));
		const f = g.font + (font * 0.9 - g.font) * grow;
		return { x: q.x, y: q.y, font: f, spacing: (0.05 * f + 1) * grow, fade: 1 - within(k, 0.9, 0.1) };
	});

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
		const b = boardBox(plan.w, plan.h, narrow);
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
		<Redact hidden width={narrow ? 1 : 2} />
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

<!-- A room's letter square (block 1, a tone per letter) or wall square (block 2), one cell a char. -->
{#snippet square(room: number, block: number)}
	{@const r = world.rooms[room]}
	{#each (block === 1 ? r?.recursive : r?.mundane) ?? [] as line, y (y)}
		{#each [...line] as ch, x (x)}<rect {x} {y} width="1" height="1" fill={block === 1 ? `var(${toneOf(world.rooms, ch)})` : ch === '#' ? 'var(--line)' : 'var(--dim)'} />{/each}
	{/each}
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
		style:opacity={p.fade}
		style:--tone="var({tone})"
	>
		<div class="side" style:width="{g.side}px">
			<span class="letter" style:font-size="{g.letter}px">
				{#if room?.name}{room.name}{:else}<Redact hidden width={1} />{/if}
			</span>
		</div>
		{#if squares(p.room)}
			<!-- A square still in the air is not in its card yet: it arrives with its landing. -->
			{#each minis(p, g).filter((_, i) => !aloft(p.room, i + 1)) as m, i (i)}
				<svg
					class="mini"
					style:left="{m.x}px"
					style:top="{m.y}px"
					width={m.s}
					height={m.s}
					viewBox="0 0 {room.recursive!.length} {room.recursive!.length}"
					shape-rendering="crispEdges"
					aria-hidden="true">{@render square(p.room, i + 1)}</svg
				>
			{/each}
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
						{@const answer = lifting > 0 && p.room === root && from === 3 && to === 1}
						<span class="cell" class:hot={hot || answer} style:width="{g.cellW}px" style:left="{14 + to * g.cellW}px" style:filter={answer ? flareFilter(glowLevel(lifting)) : null}>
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

<div
	class="ledger"
	style:transform={held ? `translate(${held.x}px, ${held.y}px)` : off.transform}
	style:width={held ? `${held.w}px` : null}
	style:height={held ? `${held.h}px` : null}
	style:filter={off.filter}
	style:opacity={off.fade}
>
	<ActorTitle name="ledger" note={world.level >= 1 ? `below = level ${world.level - 1}` : `${world.carded} rooms`} noteShown={narrow ? size.w > 230 : !world.done} />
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
					<!-- Its own lane: the arc never rises into the ledger's title or its door heads. -->
					{@const lane = box.body.y + (narrow ? 0 : HEAD) + g.font * 0.6 + 4}
					{@const q = arc(a, b, k, Math.max(0, Math.min(40, (a.y + b.y) / 2 - lane)))}
					<span class="fly" style:left="{q.x}px" style:top="{q.y}px" style:font-size="{g.font}px">{@render value(v, g.font)}</span>
				{/if}
			{/each}
		{/if}
	{/if}
	{#if falling}
		{#each falling as f (f.block)}
			{#if f.k > 0 && f.k < 1}
				{@const n = world.rooms[f.room]?.recursive?.length ?? 5}
				<svg
					class="falling"
					style:left="{f.x - f.w / 2}px"
					style:top="{f.y - f.h / 2}px"
					width={f.w}
					height={f.h}
					viewBox="0 0 {n} {n}"
					preserveAspectRatio="none"
					shape-rendering="crispEdges"
					aria-hidden="true">{@render square(f.room, f.block)}</svg
				>
			{/if}
		{/each}
	{/if}
	{#if lifted}
		<span class="fly" style:left="{lifted.x}px" style:top="{lifted.y}px" style:font-size="{lifted.font}px" style:letter-spacing="{lifted.spacing}px" style:opacity={lifted.fade}>
			{#if mine || world.answer === null}<Redact hidden width={3} />{:else}{world.answer}{/if}
		</span>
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
	.mark {
		position: absolute;
		left: 32%;
		right: 32%;
		top: 1px;
		height: 2px;
		background: var(--warm-a);
	}
	.mini,
	.falling {
		position: absolute;
		display: block;
	}
	.falling {
		z-index: 3;
		filter: drop-shadow(0 2px 3px rgba(0, 0, 0, 0.6));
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

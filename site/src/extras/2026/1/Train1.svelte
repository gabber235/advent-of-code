<script lang="ts">
	import { easeIn, easeInOut, glowLevel, hoist } from '#lib/replay/index.js';
	import type { ActorView } from '#lib/replay/stage/index.js';
	import Box from './Box.svelte';
	import Engine from './Engine.svelte';
	import Hook from './Hook.svelte';
	import { counted, GUTTER, hookOver, parkOf, RAIL, rows } from './chain';
	import { enginePlate, train } from './train';
	import { pickLight, toneOf } from './tone';
	import { heatColour, heatOf } from './heat';
	import { finalOf, isList, mix, moment, num, partId, route, swing, within, type Point } from './world';

	/**
	 * v1's `.take(3).map { it.key }.reduce { acc, i -> acc * i }` on the train. The shed's crane (the
	 * one that laid the sorted row; the train draws it from here on, so it can reach down to the cars)
	 * lowers each of the first three sorted cards straight down out of its slot onto the flat car standing
	 * under it (line 13; on an example the cars stand under the row's first three slots, so its cable only
	 * ever passes the slot it empties); `map { it.key }` knocks the `=count` half off each card, leaving the key on a crate (14);
	 * each fold of `reduce` has the crane lift the next car's key over the cab and set it into the
	 * engine's plate, which turns over to the product (15). The last fold lights the head lamp and the
	 * product holds: the part is done. On the developer's input keys and products are sealed, counts are colours (`heat.ts`).
	 */
	let { view }: { view: ActorView } = $props();

	const m = $derived(moment(view));
	const at = $derived(m.part === 2 ? 19 : 7);
	const off = $derived(m.line - at);
	const t = $derived(view.leaving ? 1 : view.t);
	const fresh = $derived(view.prev.index === view.now.index - 1 && !view.leaving);
	const w = $derived(view.size.w);
	const h = $derived(view.size.h);
	const mine = $derived(view.mine);

	const top = $derived(isList(m.vars['take(3)']) ? (m.vars['take(3)'] as unknown[]) : []);
	const keys = $derived(m.vars['map { it.key }']);
	const mapped = $derived(isList(keys) ? keys.length : (num(keys) ?? 0));
	const folds = $derived(view.steps.slice(0, m.i + 1).filter((s) => s.part === m.part && s.line === at + 8).length);
	const keyText = (c: number) => (isList(keys) && c < keys.length ? String(keys[c]) : isList(top[c]) ? String((top[c] as unknown[])[0]) : '');
	const countOf = (e: unknown) => (isList(e) ? Number(e[1]) : Number(e));
	/** Car `c`'s code's colour (none on the developer's input), and the light on a pick: warm in part 1, violet in part 2. */
	const toneAt = (c: number) => (mine ? null : toneOf(view.steps, keyText(c)));
	const pick = $derived(pickLight(m.part));
	/** On the developer's input an entry card is its count's colour, cool to hot, with its key sealed on its left (`heat.ts`). */
	const heat = $derived(heatOf(view.steps));
	const fillOf = (e: unknown) => (mine ? heatColour(heat, countOf(e)) : null);
	const cardText = (c: number, e: unknown) => (mine ? '' : `${keyText(c)}=${countOf(e)}`);

	// ---- Where the chain stands, in this box ----
	const me = $derived(view.place(view.actor.id) ?? view.rect);
	const chain = $derived(view.place(partId('chain', m.part)));
	const shift = $derived(chain ? { x: chain.x - me.x, y: chain.y - me.y } : { x: 0, y: -h });
	const inBox = (p: Point): Point => ({ x: p.x + shift.x, y: p.y + shift.y });
	const shape = $derived(counted(finalOf(view.steps, m.part, 'eachCount()'), mine));
	const rw = $derived(chain ? rows(chain.w, chain.h, shape.cols, shape.most, mine) : null);
	/** On an example the cars stand under the sorted row's first three slots. */
	const g = $derived(train(w, h, 3, rw?.pitch ?? undefined));
	const ep = $derived(enginePlate(g.engineX, g.engineW, h));
	const cardW = $derived(rw?.pitch ? Math.min(rw.cardW, g.carW) : Math.min(g.carW * 0.7, 70));
	const cardH = $derived(Math.max(16, Math.min(28, (g.deck - 4) * 0.55)));
	const crateW = $derived(Math.min(cardH * 1.6, g.carW));
	const spot = (c: number): Point => ({ x: g.car(c).x, y: g.deck - cardH / 2 - 1 });
	const railY = $derived(shift.y + RAIL);
	/** The hook's height while it carries over the cab: clear of the engine's roof and of the cars' loads. */
	const over = $derived(Math.min(ep.roof, g.deck - cardH * 1.5) - cardH / 2 - 8);

	/** Where the crane left off when the sorted row was laid: over its last card, or at its park on the developer's input. */
	const chainRest = $derived.by((): Point => {
		if (!rw || !chain) return { x: w - 22, y: railY + 10 };
		const name = m.part === 2 ? 'sortedBy { it.value }' : 'sortedByDescending { it.value }';
		const n = isList(m.vars[name]) ? (m.vars[name] as unknown[]).length : 0;
		return inBox(mine || n === 0 ? parkOf(chain.w) : hookOver(rw.sorted(n - 1), rw.cardH));
	});

	/** The step's trips: the hook reaches over (the first share), then carries. */
	const REACH = 0.35;

	/** Line 13: card `c` from its slot in the sorted row onto car `c`: straight down on an example, through the lane under the field on the developer's input. */
	const taking = $derived.by(() => {
		if (off !== 6 || !rw) return null;
		const c = top.length - 1;
		const from = inBox(rw.sorted(c));
		const to = spot(c);
		const f = fresh ? within(t, REACH, 0.92 - REACH) : 1;
		const lane = inBox({ x: 0, y: rw.under }).y;
		const p = route(mine ? [from, { x: from.x, y: lane }, { x: to.x, y: lane }, to] : [from, to], f);
		return { c, p, f, w: mix(rw.cardW, cardW, easeInOut(f)), h: mix(rw.cardH, cardH, easeInOut(f)), grip: hookOver(from, rw.cardH) };
	});

	/** Line 15: the trips of this fold (the first fold sets two keys into the plate, the second one), one at a time. */
	const trips = $derived(off === 8 ? (folds === 1 ? [0, 1] : [2]) : []);
	/**
	 * Each trip's share of the step: the first fold's two one after another; the last fold's one as long
	 * as each of those (its step holds as long as the first, see `pace` in staging.ts), then its product rolls in and
	 * the lamp warms.
	 */
	const tripSlot = (k: number): [number, number] => (trips.length === 2 ? ([[0, 0.46], [0.5, 0.96]] as [number, number][])[k] : [0, 0.46]);
	/** Where a key is set into the plate: its middle, or on a phone a little right of it, so the cable stays 6 px clear of the gutter that names the sorted row. */
	const plateIn = $derived({ x: Math.min(ep.x + ep.w / 2 - crateW / 2, Math.max(ep.x, GUTTER + 6)), y: ep.y });
	const tripOf = (c: number) => {
		const k = trips.indexOf(c);
		if (k < 0) return null;
		const [a, b] = tripSlot(k);
		const split = a + (b - a) * REACH;
		const from = spot(c);
		const f = fresh ? within(t, split, b - split) : 1;
		const reach = fresh ? within(t, a, split - a) : 1;
		return { a, b, f, reach, p: route([from, { x: from.x, y: over }, { x: plateIn.x, y: over }, plateIn], f) };
	};
	const landedBy = (c: number) => {
		const k = trips.indexOf(c);
		return k >= 0 && (!fresh || t >= tripSlot(k)[1]);
	};
	const product = $derived(num(m.vars['acc * i']));
	const acc = $derived(num(m.vars.acc));
	/** The plate takes each key as it is set in: the first fold's two keys make `acc`, then `acc * i`. */
	const plate = $derived(off !== 8 ? null : folds === 1 ? (landedBy(1) ? product : landedBy(0) ? acc : null) : landedBy(2) ? product : acc);
	const finished = $derived(off === 8 && folds === 2);
	/** The finish beat: the product rolls in, then the head lamp warms and the result holds to the end of the part. */
	const lamp = $derived(finished ? glowLevel(fresh ? within(t, 0.52, 0.2) : 1) : 0);

	/** The crane, in this box, from line 13 on. */
	const crane = $derived.by((): { x: number; y: number; busy: number } | null => {
		if (off < 6 || !rw) return null;
		if (off === 6 && taking) {
			// From where it stood: over the last sorted card, or over the car it loaded before.
			const rest = taking.c === 0 ? chainRest : hookOver(spot(taking.c - 1), cardH);
			// It rises clear of the row (it left a card on the car below), crosses over it and comes down onto the next card.
			if (fresh && t < REACH) return { ...(mine ? swing(rest, taking.grip, railY + 10, within(t, 0, REACH)) : hoist(rest, taking.grip, within(t, 0, REACH), { clear: railY + 10 })), busy: 0.4 };
			return { ...hookOver(taking.p, taking.h), busy: taking.f >= 1 ? 0 : 1 };
		}
		if (off === 7) return { ...hookOver(spot(2), cardH), busy: 0 };
		// Line 15: over to each car in turn, then over the cab into the plate.
		let rest = folds === 1 ? hookOver(spot(2), cardH) : hookOver(plateIn, cardH);
		for (const c of trips) {
			const trip = tripOf(c)!;
			if (fresh && t < trip.a) return { ...rest, busy: 0 };
			if (trip.reach < 1) return { ...swing(rest, hookOver(spot(c), cardH), over, trip.reach), busy: 0.4 };
			if (trip.f < 1) return { ...hookOver(trip.p, cardH), busy: 1 };
			rest = hookOver(plateIn, cardH);
		}
		return { ...rest, busy: 0 };
	});
	const craneLevel = $derived(view.leaving ? 1 - within(view.t, 0, 0.4) : 1);

	/** It rolls in from the right end of its track at speed and brakes to rest (its nose shows at once), and leaves out to the left; its track window clips it at the box edges. */
	const shiftX = $derived(view.entering ? (1 - within(view.t, 0, 1)) ** 2 * (w - 6) : view.leaving ? -easeIn(within(view.t, 0, 1)) * (w + 40) : 0);
</script>

<div class="window"><div class="train" style:transform="translateX({shiftX}px)">
	<Engine x={g.engineX} w={g.engineW} {h} value={mine ? null : plate} name="acc" hidden={mine && off === 8} {lamp} />
	{#each [0, 1, 2] as c (c)}
		{@const x = g.carX(c)}
		<svg class="car" style:left="{x}px" width={g.carW} height={h} shape-rendering="crispEdges" aria-hidden="true">
			<rect class="deck" x="0" y={g.deck} width={g.carW} height="5" />
			<rect class="wheel" x="5" y={g.deck + 6} width="6" height="6" />
			<rect class="wheel" x={g.carW - 11} y={g.deck + 6} width="6" height="6" />
			<!-- The track runs on past the last car to the box's edge. -->
			<line class="rail" x1={-g.gap} x2={c === 2 ? Math.max(g.carW, w - x) : g.carW} y1={g.rail} y2={g.rail} />
			<line class="link" x1={-g.gap} x2="0" y1={g.deck + 3} y2={g.deck + 3} />
		</svg>
		<span class="index" style:left="{x + 2}px" style:top="{g.deck - 11}px">{c}</span>
		{@const e = top[c]}
		{@const p = spot(c)}
		{@const trip = tripOf(c)}
		{#if e !== undefined && !(taking && taking.c === c && taking.f < 1)}
			{#if (off === 8 && c < (folds === 1 ? 0 : 2)) || (trip && trip.f > 0)}
				<!-- Where its key stood before the crane lifted it into the plate. -->
				<span class="ghost" style:left="{p.x}px" style:top="{p.y}px" style:width="{crateW}px" style:height="{cardH}px"></span>
			{:else if c < mapped && !(c === mapped - 1 && off === 7 && fresh && t < 0.45)}
				{@const knock = off === 7 && c === mapped - 1 && fresh ? t : 1}
				<Box x={p.x} y={p.y} w={mix(cardW, crateW, within(knock, 0.45, 0.4))} h={cardH} kind="crate" text={mine ? '' : keyText(c)} tone={toneAt(c)} hidden={mine} lit={knock < 1 ? glowLevel(within(knock, 0.45, 0.55)) - 1 : 0} light={pick} />
			{:else}
				<Box x={p.x} y={p.y} w={cardW} h={cardH} kind="card" text={cardText(c, e)} tone={toneAt(c)} hidden={mine} fill={fillOf(e)} keyed={mine} />
			{/if}
			{#if c === mapped - 1 && off === 7 && fresh && t < 1}
				<!-- The `=count` half drops off the card's end, tipping as it falls. -->
				<span class="half" style:left="{p.x + cardW * 0.2}px" style:top="{p.y + easeIn(within(t, 0.1, 0.8)) * (h - p.y)}px" style:opacity={1 - within(t, 0.55, 0.4)} style:transform="translate(-50%, -50%) rotate({easeIn(within(t, 0.1, 0.8)) * 40}deg)">{#if mine}<span class="chip" style:--fill={fillOf(e)}></span>{:else}={countOf(e)}{/if}</span>
			{/if}
		{/if}
	{/each}
</div></div>

<!-- The crane and what it carries, outside the rolling train so they stay with the shed. -->
{#if crane}
	<div class="crane" style:opacity={craneLevel}>
		<div class="rig" style:transform="translateX({shift.x}px)">
			<Hook x={crane.x - shift.x} y={crane.y} rail={railY} w={chain?.w ?? w} busy={crane.busy} />
		</div>
		{#if taking && taking.f > 0 && taking.f < 1}
			{@const e = top[taking.c]}
			<Box x={taking.p.x} y={taking.p.y} w={taking.w} h={taking.h} kind="card" text={cardText(taking.c, e)} tone={toneAt(taking.c)} hidden={mine} fill={fillOf(e)} keyed={mine} lit={1} light={pick} />
		{:else if taking && taking.f <= 0 && fresh}
			{@const e = top[taking.c]}
			<!-- Still in its slot while the hook comes over. -->
			<Box x={taking.p.x} y={taking.p.y} w={taking.w} h={taking.h} kind="card" text={cardText(taking.c, e)} tone={toneAt(taking.c)} hidden={mine} fill={fillOf(e)} keyed={mine} />
		{/if}
		{#each trips as c (c)}
			{@const trip = tripOf(c)!}
			{#if trip.f > 0 && trip.f < 1}
				<!-- Set into the plate: it fades into the plate over the last of the lowering, keeping its size so its code stays whole. -->
				{@const sink = within(trip.f, 0.86, 0.14)}
				<!-- Its glow fades out as it is lowered toward the plate, gone before it touches, so no halo is cut off by the plate edge. -->
				{@const glow = 1 - within(trip.f, 0.66, 0.2)}
				<Box x={trip.p.x} y={trip.p.y} w={crateW} h={cardH} kind="crate" text={mine ? '' : keyText(c)} tone={toneAt(c)} hidden={mine} lit={glow} light={pick} opacity={1 - sink} />
			{/if}
		{/each}
	</div>
{/if}

<style>
	/* The track's window: the train rolls in and out through its side edges, never past them. */
	.window {
		position: absolute;
		inset: 0;
		overflow-x: clip;
	}
	.train {
		position: absolute;
		inset: 0;
	}
	.crane,
	.rig {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}
	.car {
		position: absolute;
		top: 0;
		overflow: visible;
	}
	.deck {
		fill: color-mix(in srgb, var(--cool-mid) 18%, var(--bg));
		stroke: var(--cool-mid);
	}
	.wheel {
		fill: var(--bg);
		stroke: var(--cool-b);
	}
	.rail {
		stroke: var(--line);
		stroke-width: 2;
	}
	.link {
		stroke: var(--dim);
		stroke-width: 2;
	}
	.index {
		position: absolute;
		font-family: var(--mono);
		font-size: 10px;
		line-height: 13px;
		color: var(--dim);
	}
	.ghost {
		position: absolute;
		transform: translate(-50%, -50%);
		box-sizing: border-box;
		border: 1px dashed var(--line);
	}
	.half {
		position: absolute;
		font-family: var(--pixel);
		font-size: 16px;
		color: var(--dim);
		pointer-events: none;
	}
	/* The count half on the developer's input: its colour, nothing written on it. */
	.half .chip {
		display: block;
		width: 14px;
		height: 10px;
		background: color-mix(in srgb, var(--fill) 58%, var(--bg));
		border: 1px solid color-mix(in srgb, var(--fill) 70%, var(--line));
	}
</style>

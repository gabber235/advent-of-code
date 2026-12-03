<script lang="ts">
	import { easeIn, easeInOut, easeOut, glowLevel, hoist } from '#lib/replay/index.js';
	import type { ActorView } from '#lib/replay/stage/index.js';
	import Box from './Box.svelte';
	import Engine from './Engine.svelte';
	import { rows } from './chain';
	import { train } from './train';
	import { along, entriesOf, finalOf, isList, mix, moment, num, numbers, within } from './world';

	/**
	 * v1's `.take(3).map { it.key }.reduce { acc, i -> acc * i }` on the train. `take(3)` rolls each of
	 * the first three sorted cards down onto a flat car (line 12); `map { it.key }` knocks the `=count`
	 * half off each card, leaving the key on a crate (13); each fold of `reduce` lifts the next car's
	 * key into the engine's plate, which turns over to the product (14). The last fold lights the head
	 * lamp: the part is done. On the developer's input keys and products are hidden; counts show.
	 */
	let { view }: { view: ActorView } = $props();

	const m = $derived(moment(view));
	const at = $derived(m.part === 2 ? 18 : 6);
	const off = $derived(m.line - at);
	const t = $derived(view.leaving ? 1 : view.t);
	const w = $derived(view.size.w);
	const h = $derived(view.size.h);
	const mine = $derived(view.mine);
	const g = $derived(train(w, h, 3));

	const top = $derived(isList(m.vars['take(3)']) ? (m.vars['take(3)'] as unknown[]) : []);
	const keys = $derived(m.vars['map { it.key }']);
	const mapped = $derived(isList(keys) ? keys.length : (num(keys) ?? 0));
	const folds = $derived(view.steps.slice(0, m.i + 1).filter((s) => s.part === m.part && s.line === at + 8).length);
	const keyText = (c: number) => (isList(keys) && c < keys.length ? String(keys[c]) : isList(top[c]) ? String((top[c] as unknown[])[0]) : '');
	const countOf = (e: unknown) => (isList(e) ? Number(e[1]) : Number(e));

	const cardW = $derived(Math.min(g.carW * 0.7, 70));
	const cardH = $derived(Math.max(16, Math.min(28, (g.deck - 4) * 0.55)));
	const spot = (c: number) => ({ x: g.car(c).x, y: g.deck - cardH / 2 - 1 });

	/** The card `take(3)` rolls down this step, from its slot in the chain's sorted row. */
	const me = $derived(view.place(view.actor.id) ?? view.rect);
	const rolling = $derived.by(() => {
		if (off !== 6) return null;
		const c = top.length - 1;
		const chain = view.now.actors.find((a) => a.kind === 'chain');
		const r = chain ? view.place(chain.id) : null;
		const final = finalOf(view.steps, m.part, 'eachCount()');
		const n = mine ? numbers(final).length : entriesOf(final).length;
		const to = spot(c);
		if (!r) return { c, p: to };
		const src = rows(r.w, r.h, n, mine).sorted(c);
		const from = { x: r.x + src.x - me.x, y: r.y + src.y - me.y };
		const lane = -7;
		const f = easeInOut(within(t, 0, 0.85));
		return { c, p: along([from, { x: from.x, y: lane }, { x: to.x, y: lane }, to], f) };
	});

	/** Line 13: the card on car `c` loses its `=count` half; the key stays, now a crate. */
	const knocking = $derived(off === 7 ? mapped - 1 : -1);
	const knock = $derived(off === 7 ? t : 1);

	/** Line 14: which cars go into the plate on this fold, one trip at a time. */
	const plateAt = $derived({ x: g.engineX + g.engineW / 2 - 8, y: h - 14 - Math.max(24, h - 14) * 0.36 });
	const trips = $derived(off === 8 ? (folds === 1 ? [0, 1] : [folds]) : []);
	const tripOf = (c: number) => {
		const k = trips.indexOf(c);
		if (k < 0) return null;
		const n = trips.length;
		return easeInOut(within(t, (k * 0.8) / n, 0.8 / n));
	};
	const used = (c: number) => (off === 8 ? c < (folds === 1 ? 0 : folds) : false);
	const product = $derived(num(m.vars['acc * i']));
	const acc = $derived(num(m.vars.acc));
	/** The plate takes each car's key as it lands: the first fold brings two cars, the second one. */
	const plate = $derived(off !== 8 ? null : folds === 1 ? (t < 0.4 ? null : t < 0.8 ? acc : product) : t < 0.8 ? acc : product);
	const finished = $derived(off === 8 && folds === 2);
	const lamp = $derived(finished ? glowLevel(within(t, 0.8, 0.2)) : 0);

	const roll = $derived(view.entering ? 1 - easeOut(within(view.t, 0, 1)) : view.leaving ? -easeIn(within(view.t, 0, 1)) : 0);
</script>

<div class="train" style:transform="translateX({roll * (w + 40)}px)">
	<Engine x={g.engineX} w={g.engineW} {h} value={mine ? null : plate} name="acc" hidden={mine && off === 8} {lamp} />
	{#each [0, 1, 2] as c (c)}
		{@const x = g.carX(c)}
		<svg class="car" style:left="{x}px" width={g.carW} height={h} shape-rendering="crispEdges" aria-hidden="true">
			<rect class="deck" x="0" y={g.deck} width={g.carW} height="5" />
			<rect class="wheel" x="5" y={g.deck + 6} width="6" height="6" />
			<rect class="wheel" x={g.carW - 11} y={g.deck + 6} width="6" height="6" />
			<line class="rail" x1={-g.gap} x2={g.carW} y1={g.rail} y2={g.rail} />
			<line class="link" x1={-g.gap} x2="0" y1={g.deck + 3} y2={g.deck + 3} />
		</svg>
		<span class="index" style:left="{x + 2}px" style:top="{g.deck - 11}px">{c}</span>
		{@const e = top[c]}
		{@const p = spot(c)}
		{#if e !== undefined && !(rolling && rolling.c === c)}
			{@const tr = tripOf(c)}
			{#if used(c) || (tr !== null && tr >= 1)}
				<span class="ghost" style:left="{p.x}px" style:top="{p.y}px" style:width="{cardH * 1.6}px" style:height="{cardH}px"></span>
			{:else if tr !== null && tr > 0}
				{@const q = hoist(p, plateAt, tr, { clear: Math.min(p.y, plateAt.y) - cardH })}
				<Box x={q.x} y={q.y} w={cardH * 1.6 * (1 - 0.3 * tr)} h={cardH * (1 - 0.3 * tr)} kind="crate" text={mine ? '' : keyText(c)} hidden={mine} lit={0.8} />
			{:else if c < mapped && !(c === knocking && knock < 0.45)}
				<Box x={p.x} y={p.y} w={mix(cardW, cardH * 1.6, c === knocking ? within(knock, 0.45, 0.4) : 1)} h={cardH} kind="crate" text={mine ? '' : keyText(c)} hidden={mine} lit={c === knocking ? glowLevel(within(knock, 0.45, 0.55)) - 1 : 0} />
			{:else}
				<Box x={p.x} y={p.y} w={cardW} h={cardH} kind="card" text={mine ? `=${countOf(e)}` : `${keyText(c)}=${countOf(e)}`} hidden={mine} />
			{/if}
			{#if c === knocking && knock < 1}
				<!-- The `=count` half drops off the card's end, tipping as it falls. -->
				<span class="half" style:left="{p.x + cardW * 0.2}px" style:top="{p.y + easeIn(within(knock, 0.1, 0.8)) * (h - p.y)}px" style:opacity={1 - within(knock, 0.55, 0.4)} style:transform="translate(-50%, -50%) rotate({easeIn(within(knock, 0.1, 0.8)) * 40}deg)">={countOf(e)}</span>
			{/if}
		{/if}
	{/each}
	{#if rolling}
		{@const e = top[rolling.c]}
		<Box x={rolling.p.x} y={rolling.p.y} w={cardW} h={cardH} kind="card" text={mine ? `=${countOf(e)}` : `${keyText(rolling.c)}=${countOf(e)}`} hidden={mine} lit={0.6} />
	{/if}
</div>

<style>
	.train {
		position: absolute;
		inset: 0;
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
</style>

<script lang="ts">
	import { arc, easeOut, easeIn, glowLevel } from '#lib/replay/index.js';
	import type { ActorView } from '#lib/replay/stage/index.js';
	import { COLORS, INK, LETTER, countsOf, isColor, listOf, ordinal } from './colors';
	import { cells, LABEL, within } from './geometry';
	import { drop, ENTER } from './timing';

	/**
	 * `program` after `groupingBy { it }.eachCount()`: one pile of chips per colour. The chips fall from
	 * the list into their piles when it is counted. Then each turn every pile shows how far it is from
	 * `current`, the farthest lights up and gives one chip, which lifts off and fades; a pile that runs
	 * out leaves a dent where it stood.
	 */
	let { view }: { view: ActorView } = $props();

	const w = $derived(view.size.w);
	const h = $derived(view.size.h);
	const colW = $derived(w / COLORS.length);
	const base = $derived(h - 40);
	const vars = $derived(view.now.vars);
	const line = $derived(view.steps[view.now.index]?.line ?? 0);

	const counts = $derived(countsOf(view.actor.value));
	const before = $derived(view.prev.actors.find((a) => a.id === view.actor.id));
	const was = $derived(before ? countsOf(before.value) : counts);
	/** The counts right after counting, so the piles keep one scale for the whole loop. */
	const full = $derived(countsOf(view.steps.find((s) => s.part === 2)?.data.program));
	const most = $derived(Math.max(1, ...full));
	const wide = $derived(Math.max(1, Math.min(12, Math.ceil(Math.sqrt(most / 2.5)))));
	const rows = $derived(Math.ceil(most / wide));
	const s = $derived(Math.max(2, Math.min((colW - 14) / wide, (base - LABEL - 52) / rows, 22)));

	const cx = (k: number) => (k + 0.5) * colW;
	const cell = (k: number, j: number) => ({ x: cx(k) - (wide * s) / 2 + ((j % wide) + 0.5) * s, y: base - (Math.floor(j / wide) + 0.5) * s });

	/** The chips flying from the list into the piles while it is counted. */
	const birth = $derived.by(() => {
		if (!view.entering || !view.origin) return null;
		const o = view.origin;
		const list = listOf(view.actor.from?.value);
		const seen = COLORS.map(() => 0);
		if (list) {
			const from = cells(list.length, o.w, o.h, 40);
			return list.map((c, i) => {
				const k = ordinal(c);
				const p = from.at(i);
				return { k, j: seen[k]++, from: { x: o.x - view.rect.x + p.x, y: o.y - view.rect.y + p.y }, f: drop(view.t, i, list.length) };
			});
		}
		// The developer's input: the list's order stays hidden, so a few sparks stand for its chips.
		const total = full.reduce((a, b) => a + b, 0);
		const sparks = 36;
		const centre = { x: o.x - view.rect.x + o.w / 2, y: o.y - view.rect.y + LABEL + (o.h - LABEL) / 2 };
		return Array.from({ length: sparks }, (_, i) => {
			let at = Math.floor(((i + 0.5) * total) / sparks);
			let k = 0;
			while (k < COLORS.length - 1 && at >= full[k]) at -= full[k++];
			return { k, j: -1, from: centre, f: drop(view.t, i, sparks) };
		});
	});

	/** How many chips each pile shows now. */
	const shown = $derived.by(() => {
		if (birth) {
			if (birth[0]?.j === -1) return counts.map((n) => Math.round(n * easeOut(within(view.t, 0.32, 0.6))));
			return counts.map((_, k) => birth.filter((b) => b.k === k && b.f >= 1).length);
		}
		return counts.map((n, k) => (view.t >= 1 ? n : Math.round(was[k] + (n - was[k]) * easeOut(view.t))));
	});

	const distances = $derived.by(() => {
		const d = vars['current.distance(it.key)'];
		return d && typeof d === 'object' ? (d as Record<string, number>) : null;
	});
	const farthest = $derived(line === 40 && isColor(vars.nextColor) ? ordinal(vars.nextColor) : -1);
	/** The chip taken on this step: it lifts off the top of the pile that was farthest. */
	const taken = $derived(line === 43 && isColor(view.prev.vars.nextColor) ? ordinal(view.prev.vars.nextColor) : -1);
	const current = $derived(isColor(vars.current) ? ordinal(vars.current) : 0);
	const wasCurrent = $derived(isColor(view.prev.vars.current) ? ordinal(view.prev.vars.current) : current);
	const caret = $derived(cx(wasCurrent) + (cx(current) - cx(wasCurrent)) * easeOut(view.t));
	const loop = $derived(view.now.phase >= 3);
	/** Its label and letters come up once the slot is free (see timing.ts). */
	const dress = $derived(view.entering && view.origin ? within(view.t, ENTER - 0.12, 0.2) : 1);
	const badge = $derived(line === 40 ? glowLevel(within(view.t, 0, 0.6)) : 1);
</script>

<svg class="piles" width={w} height={h} overflow="visible" shape-rendering="crispEdges">
	<text x="8" y="16" class="label" opacity={dress}>program<tspan class="type">: Map&lt;Color, Int&gt;</tspan></text>
	{#each COLORS as c, k (c)}
		{@const n = shown[k]}
		{@const empty = full[k] > 0 && counts[k] === 0 && !birth}
		{@const lit = k === farthest}
		{@const top = base - Math.ceil(Math.max(n, 1) / wide) * s}
		<g style:--ink={INK[c]} class:lit>
			{#if lit}
				<rect class="frame" x={cx(k) - (wide * s) / 2 - 5} y={top - 50} width={wide * s + 10} height={base - top + 56} opacity={Math.min(1, badge)} />
			{/if}
			{#if empty}
				<rect class="dent" x={cx(k) - (wide * s) / 2} y={base - s} width={wide * s} height={s} />
			{/if}
			{#each { length: n } as _, j (j)}
				{@const p = cell(k, j)}
				<rect class="chip" x={p.x - s / 2 + 0.5} y={p.y - s / 2 + 0.5} width={s - 1} height={s - 1} />
			{/each}
			<text class="count" x={cx(k)} y={top - 6}>{n > 0 ? n : ''}</text>
			<text class="letter" class:gone={empty} x={cx(k)} y={base + 18} opacity={dress}>{LETTER[c]}</text>
			{#if loop && distances && distances[c] !== undefined}
				<text class="badge" class:far={lit} x={cx(k)} y={top - 28} opacity={Math.min(1, badge)} style:filter={lit && badge > 1 ? `brightness(${badge})` : null}>+{distances[c]}</text>
			{/if}
		</g>
	{/each}
	{#if loop}
		<g class="caret" transform="translate({caret}, {base + 32})">
			<path d="M-5 0h10l-5 -6z" />
			<text x="9" y="0">current</text>
		</g>
	{/if}
	{#if birth}
		{#each birth as b, i (i)}
			{#if b.f > 0 && b.f < 1}
				{@const to = b.j >= 0 ? cell(b.k, b.j) : { x: cx(b.k), y: base - Math.ceil(Math.max(1, shown[b.k]) / wide) * s }}
				{@const p = arc(b.from, to, b.f, 40)}
				<rect class="fly" style:--ink={INK[COLORS[b.k]]} x={p.x - s / 2} y={p.y - s / 2} width={s} height={s} />
			{/if}
		{/each}
	{/if}
	{#if taken >= 0 && view.t < 1}
		{@const top = cell(taken, Math.max(0, was[taken] - 1))}
		{@const up = easeIn(within(view.t, 0.1, 0.8))}
		{@const big = Math.max(s, 12)}
		<rect class="fly taken" style:--ink={INK[COLORS[taken]]} x={top.x - big / 2} y={top.y - big / 2 - 46 * easeOut(within(view.t, 0, 0.7))} width={big} height={big} opacity={1 - up} />
	{/if}
</svg>

<style>
	.piles {
		position: absolute;
		inset: 0;
		font-family: var(--pixel);
	}
	.label {
		font-family: var(--mono);
		font-size: 12px;
		fill: var(--cool-b);
	}
	.type {
		fill: var(--dim);
	}
	.chip {
		fill: color-mix(in srgb, var(--ink) 22%, transparent);
		stroke: var(--ink);
		stroke-width: 1;
	}
	.lit .chip {
		fill: color-mix(in srgb, var(--ink) 45%, transparent);
	}
	.lit {
		filter: drop-shadow(0 0 6px rgba(255, 226, 122, 0.45));
	}
	.frame {
		fill: none;
		stroke: var(--warm-a);
		stroke-width: 1.5;
		filter: drop-shadow(0 0 5px rgba(255, 226, 122, 0.6));
	}
	.dent {
		fill: none;
		stroke: var(--line);
		stroke-dasharray: 3 3;
	}
	.count {
		text-anchor: middle;
		font-size: 18px;
		fill: var(--ink);
	}
	.letter {
		text-anchor: middle;
		font-size: 22px;
		fill: var(--ink);
	}
	.letter.gone {
		fill: var(--dim);
	}
	.badge {
		text-anchor: middle;
		font-size: 20px;
		fill: var(--cool-mid);
	}
	.badge.far {
		fill: var(--warm-a);
	}
	.caret {
		fill: var(--cool-b);
		font-family: var(--mono);
		font-size: 11px;
	}
	.fly {
		fill: color-mix(in srgb, var(--ink) 40%, transparent);
		stroke: var(--ink);
	}
	.taken {
		filter: drop-shadow(0 0 6px var(--warm-a));
	}
</style>

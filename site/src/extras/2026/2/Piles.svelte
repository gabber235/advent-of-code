<script lang="ts">
	import { Redact, easeIn, easeInOut, easeOut, glowLevel } from '#lib/replay/index.js';
	import { wave, type ActorView } from '#lib/replay/stage/index.js';
	import { COLORS, INK, LETTER, countsOf, isColor, ordinal, takenOf } from './colors';
	import { along, cells, LABEL, lanePath, within } from './geometry';

	/**
	 * `program` as part 2 builds it, `input.map { it.toColor() }.groupingBy { it }.eachCount()`: one pile
	 * per colour, each letter of the input falling into its pile in turn. Then each pass of the loop
	 * takes four steps: every pile shows how far it is from `current` and the farthest lights up
	 * (line 40), `distance` grows by that much (41), the `current` caret moves under it (42), and it
	 * gives up one chip, which lifts off and fades (43); a pile that runs out leaves a dent.
	 *
	 * On the developer's input the counts would give the answer away, so the trace holds only each
	 * colour's share of the input: the piles are smooth bars of that height, with no chips to count, and
	 * their numbers are hidden.
	 */
	let { view }: { view: ActorView } = $props();

	const w = $derived(view.size.w);
	const h = $derived(view.size.h);
	const colW = $derived(w / COLORS.length);
	/**
	 * Bands from the top, so no word ever meets a line or another word: the free lane letters fly in
	 * along, the head row (the chosen frame's top, the distance badges and the counts), the piles down
	 * to `base`, then the colour letters, the `current` caret with its word under it, and the actor's name.
	 */
	const LANE = 24;
	const HEAD = 52;
	const base = $derived(h - 76);
	const vars = $derived(view.now.vars);
	const line = $derived(view.steps[view.now.index]?.line ?? 0);
	const prevLine = $derived(view.steps[view.now.index - 1]?.line ?? 0);
	const mine = $derived(view.mine);

	const counts = $derived(countsOf(view.actor.value));
	const before = $derived(view.prev.actors.find((a) => a.id === view.actor.id));
	const was = $derived(before ? countsOf(before.value) : COLORS.map(() => 0));
	/** The piles once counted, so they keep one scale from the first letter to the last chip. */
	const full = $derived(countsOf(view.steps.filter((s) => s.part === 2 && s.line === 34).at(-1)?.data.program));
	const most = $derived(Math.max(1, ...full));
	const wide = $derived(Math.max(1, Math.min(12, Math.ceil(Math.sqrt(most / 2.5)))));
	const rows = $derived(Math.ceil(most / wide));
	const room = $derived(Math.max(8, base - LANE - HEAD));
	const s = $derived(Math.max(2, Math.min((colW - 14) / wide, room / rows, 22)));
	/** A bar's height for a count (or share), on the scale of the fullest pile. */
	const barH = (n: number) => (n / most) * room;
	/** A pile's frame is never narrower than its badge, so the badge stays inside it. */
	const frameW = $derived(Math.max(wide * s, 30) + 10);

	const cx = (k: number) => (k + 0.5) * colW;
	const cell = (k: number, j: number) => ({ x: cx(k) - (wide * s) / 2 + ((j % wide) + 0.5) * s, y: base - (Math.floor(j / wide) + 0.5) * s });
	const topOf = (n: number) => (mine ? base - barH(n) : base - Math.ceil(Math.max(n, 1) / wide) * s);

	/** Counting: the letter just taken from the input flies into its pile (one per step on an example). */
	const counting = $derived(line === 34 && view.t < 1);
	const arriving = $derived.by(() => {
		if (!counting || mine) return null;
		const k = counts.findIndex((n, i) => n > was[i]);
		const source = view.place('input');
		const text = typeof vars.input === 'string' ? vars.input : '';
		if (k < 0 || !source || !text) return null;
		const letters = cells(text.length, source.w, source.h, 34);
		const o = letters.at(takenOf(vars.program) - 1);
		const from = { x: source.x - view.rect.x + o.x, y: source.y - view.rect.y + o.y };
		const f = easeInOut(within(view.t, 0, 0.85));
		return { k, f, at: along(lanePath(from, cell(k, counts[k] - 1), LANE / 2), f) };
	});
	/** On the developer's input the piles fill in one go, a stream of sparks standing for the hidden letters. */
	const sparks = $derived.by(() => {
		if (!counting || !mine) return null;
		const source = view.place('input');
		if (!source) return null;
		const centre = { x: source.x - view.rect.x + source.w / 2, y: source.y - view.rect.y + LABEL + (source.h - LABEL) / 2 };
		const total = full.reduce((a, b) => a + b, 0) || 1;
		return Array.from({ length: 36 }, (_, i) => {
			let at = ((i + 0.5) * total) / 36;
			let k = 0;
			while (k < COLORS.length - 1 && at >= full[k]) at -= full[k++];
			return { k, at: (top: number) => along(lanePath(centre, { x: cx(k), y: top }, LANE / 2), wave(view.t, i, 36, { flight: 0.3 })), f: wave(view.t, i, 36, { flight: 0.3 }) };
		});
	});

	const distancesOf = (d: unknown) => (d && typeof d === 'object' ? (d as Record<string, number>) : null);
	const distances = $derived(distancesOf(vars['current.distance(it.key)']));
	/** Last pass's distances, so the badge of a pile that ran out fades instead of vanishing. */
	const lastDistances = $derived(distancesOf(view.prev.vars['current.distance(it.key)']));
	const loop = $derived(line >= 40 && line <= 43);
	/** The pile chosen this pass: lit from line 40 until its chip is taken on line 43. */
	const farthest = $derived(loop && isColor(vars.nextColor) ? ordinal(vars.nextColor) : -1);
	/** The pile chosen last pass, whose frame fades as the new one comes up. */
	const lastFarthest = $derived(line === 40 && prevLine === 43 && isColor(view.prev.vars.nextColor) ? ordinal(view.prev.vars.nextColor) : -1);
	const taken = $derived(line === 43 ? farthest : -1);
	/** How much of each pile shows now. */
	const shown = $derived.by(() => {
		if (sparks) return counts.map((n) => n * easeOut(within(view.t, 0.15, 0.8)));
		if (arriving) return counts.map((n, k) => (k === arriving.k && arriving.f < 1 ? n - 1 : n));
		if (view.entering) return counts.map((n) => n * easeOut(view.t));
		return counts;
	});
	/** A pile's number while counting: the receiving one fades out as its letter comes down, and back in once it has landed. */
	const countLevel = (k: number) => {
		if (sparks) return within(view.t, 0.85, 0.15);
		if (!arriving || k !== arriving.k) return 1;
		return arriving.f < 1 ? 1 - within(arriving.f, 0.4, 0.2) : within(view.t, 0.85, 0.15);
	};

	const current = $derived(isColor(vars.current) ? ordinal(vars.current) : 0);
	const wasCurrent = $derived(isColor(view.prev.vars.current) ? ordinal(view.prev.vars.current) : current);
	const caret = $derived(cx(wasCurrent) + (cx(current) - cx(wasCurrent)) * easeOut(view.t));
	const dress = $derived(view.entering ? within(view.t, 0, 0.3) : 1);
	/** The loop's marks (caret, badges) come up with the first pass and go with the return. */
	const loopLevel = $derived(loop ? (prevLine === 34 ? within(view.t, 0, 0.4) : 1) : line === 45 && prevLine >= 40 && prevLine <= 43 ? 1 - within(view.t, 0, 0.4) : 0);
	const marks = $derived(loop || loopLevel > 0);
	const badge = $derived(line === 40 ? glowLevel(within(view.t, 0, 0.6)) : 1);
	/** Line 41 adds the farthest pile's distance: its badge flares. */
	const adding = $derived(line === 41 ? glowLevel(within(view.t, 0, 0.7)) : 1);
	/** Line 43 takes a chip: the top one of the chosen pile flares and shrinks away where it stands. */
	const going = $derived(taken >= 0 && view.t < 1 ? within(view.t, 0.1, 0.7) : 1);
</script>

<div class="piles">
	<svg width={w} height={h} overflow="visible" shape-rendering="crispEdges">
		{#each COLORS as c, k (c)}
			{@const n = shown[k]}
			{@const empty = full[k] > 0 && counts[k] === 0 && line !== 34}
			{@const lit = k === farthest}
			{@const top = topOf(n)}
			{@const left = cx(k) - frameW / 2}
			<g style:--ink={INK[c]} class:lit>
				{#if lit || k === lastFarthest}
					<!-- A frame that moves to another pile fades there; one that stays on its pile stays lit. -->
					<rect class="frame" x={left} y={top - HEAD + 4} width={frameW} height={base + 24 - (top - HEAD + 4)} opacity={lit && k === lastFarthest ? 1 : lit ? Math.min(1, badge) : 1 - within(view.t, 0, 0.3)} />
				{/if}
				{#if empty}
					<rect class="dent" x={cx(k) - (wide * s) / 2} y={base - s} width={wide * s} height={s} />
				{:else if mine}
					<rect class="bar" x={cx(k) - (wide * s) / 2} y={base - barH(n)} width={wide * s} height={barH(n)} />
				{:else}
					<!-- While a chip is taken, its pile still holds it: it shrinks away on top. -->
					{@const held = k === taken && going < 1 ? was[k] : Math.round(n)}
					{#each { length: held } as _, j (j)}
						{@const p = cell(k, j)}
						{@const last = k === taken && j === was[k] - 1 && going < 1}
						{@const z = last ? 1 - easeIn(going) : 1}
						<rect class="chip" class:taken={last} x={p.x - (s * z) / 2 + 0.5} y={p.y - (s * z) / 2 + 0.5} width={Math.max(0, s * z - 1)} height={Math.max(0, s * z - 1)} />
					{/each}
				{/if}
				{#if !mine}
					{@const shownN = k === taken && going < 1 ? was[k] : Math.round(n)}
					<text class="count" x={cx(k)} y={top - 6} opacity={countLevel(k)}>{shownN > 0 ? shownN : ''}</text>
				{/if}
				<text class="letter" class:gone={empty} x={cx(k)} y={base + 18} opacity={dress}>{LETTER[c]}</text>
				{#if marks && distances && distances[c] !== undefined}
					<!-- A badge stays up while the loop runs; a new distance flares, the added one flares again. -->
					{@const glow = lit ? Math.max(badge, adding) : badge}
					<text class="badge" class:far={lit} x={cx(k)} y={top - 30} opacity={loopLevel} style:filter={glow > 1 ? `brightness(${glow})` : null}>+{distances[c]}</text>
				{:else if marks && line === 40 && lastDistances?.[c] !== undefined}
					<text class="badge" x={cx(k)} y={top - 30} opacity={loopLevel * (1 - within(view.t, 0, 0.4))}>+{lastDistances[c]}</text>
				{/if}
			</g>
		{/each}
		{#if marks}
			<g class="caret" transform="translate({caret}, {base + 34})" opacity={loopLevel}>
				<path d="M-5 0h10l-5 -6z" />
				<text x="0" y="13" text-anchor="middle">current</text>
			</g>
		{/if}
		<text x="8" y={h - 6} class="label" opacity={dress}>program<tspan class="type">: Map&lt;Color, Int&gt;</tspan></text>
		{#if arriving && arriving.f > 0 && arriving.f < 1}
			{@const fly = Math.min(s, 16)}
			<rect class="fly" style:--ink={INK[COLORS[arriving.k]]} x={arriving.at.x - fly / 2} y={arriving.at.y - fly / 2} width={fly} height={fly} />
		{/if}
		{#if sparks}
			{#each sparks as b, i (i)}
				{#if b.f > 0 && b.f < 1}
					{@const p = b.at(base - barH(shown[b.k]))}
					<rect class="fly" style:--ink={INK[COLORS[b.k]]} x={p.x - 3} y={p.y - 3} width={6} height={6} />
				{/if}
			{/each}
		{/if}
	</svg>
	{#if mine}
		{#each COLORS as c, k (c)}
			{#if shown[k] > 0}
				<span class="secret" style:left="{cx(k)}px" style:top="{topOf(shown[k]) - 14}px" style:opacity={countLevel(k)} style:--ink={INK[c]}><Redact hidden width={3} /></span>
			{/if}
		{/each}
	{/if}
</div>

<style>
	.piles {
		position: absolute;
		inset: 0;
		font-family: var(--pixel);
	}
	svg {
		position: absolute;
		inset: 0;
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
	.bar {
		fill: color-mix(in srgb, var(--ink) 24%, transparent);
		stroke: var(--ink);
		stroke-width: 1;
	}
	.lit .chip,
	.lit .bar {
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
	.secret {
		position: absolute;
		transform: translate(-50%, -50%);
		font-size: 18px;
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
	.chip.taken {
		fill: color-mix(in srgb, var(--warm-a) 50%, transparent);
		stroke: var(--warm-a);
		filter: drop-shadow(0 0 6px var(--warm-a));
	}
</style>

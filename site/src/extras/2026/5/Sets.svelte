<script lang="ts">
	import { Redact, easeInOut, easeOut, glowLevel, shutOff, within } from '#lib/replay/index.js';
	import { ActorTitle, wave as stagger, type ActorView } from '#lib/replay/stage/index.js';
	import { eventOf } from './staging';
	import { HIDDEN_FIT, LANE, MIN_NOISE, chipFont, glidingGrid, lane, lanes, lastWhere, maxSize, mid, numbers, partStart, setsLayout, sizeOf, type Box, type Grid } from './model';

	/**
	 * Part 1's two sets as the code holds them: `values` on top, `newValues` below, each a grid of number
	 * chips. A press reads each value in turn: its chip lights and a copy flies onto the microwave's
	 * screen; the result flies back down into `newValues`, a new number as a fresh chip, one already there
	 * landing on its twin, which pulses (a set does not grow). `values = newValues` switches the old row
	 * off like a picture tube and lifts the new one up into its place. On the developer's input every chip
	 * is hidden; only how many there are shows.
	 */
	let { view }: { view: ActorView } = $props();

	const i = $derived(view.leaving ? view.prev.index : view.now.index);
	const step = $derived(view.steps[view.now.index]);
	const ev = $derived(step && !view.leaving ? eventOf(step) : null);
	const u = $derived(view.t);
	const vars = $derived(view.leaving ? view.prev.partVars : view.now.partVars);
	const prevVars = $derived(view.prev.partVars);

	const lay = $derived(setsLayout(view.size.w, view.size.h));
	const cap = $derived(maxSize(view.steps, 1, ['values', 'newValues']));
	const topGrid = $derived(glidingGrid(view, cap, (w, h) => setsLayout(w, h).top));
	const lowGrid = $derived(glidingGrid(view, cap, (w, h) => setsLayout(w, h).bottom));

	/** A set's chips: the numbers on an example, a count of hidden chips on the developer's input. */
	const chips = (v: unknown): (number | null)[] => numbers(v) ?? Array.from({ length: sizeOf(v) }, () => null);

	const from = $derived(partStart(view.steps, Math.max(0, i)));
	/** `newValues` holds something only after `val newValues = mutableSetOf()` in this round. */
	const lastLift = $derived(lastWhere(view.steps, i, (s) => s.line === 103, from));
	const lastNew = $derived(lastWhere(view.steps, i, (s) => s.part === 1 && 'newValues' in s.data && s.line !== 103, from));
	const lowOpen = $derived(lastNew > lastLift);
	const lifting = $derived(ev === 'lift' && u < 1);

	const values = $derived(chips(lifting ? prevVars.values : vars.values));
	const fresh = $derived(lowOpen || lifting ? chips(lifting ? prevVars.newValues : vars.newValues) : []);
	const before = $derived(ev === 'drop' || ev === 'sweep' ? chips(prevVars.newValues) : fresh);

	/** The value being read now: lit from its flight (line 96) until the next key or round. */
	const reading = $derived.by(() => {
		const k = lastWhere(view.steps, i, (s) => s.part === 1 && (s.line === 96 || s.line === 95 || s.line === 103), from);
		return k >= 0 && view.steps[k].line === 96 ? (view.steps[k].data.at as number) : -1;
	});

	/** The microwave's screen and the lanes beside it, in this actor's px, where chips fly to and from. */
	const road = $derived.by(() => {
		const l = lanes(view);
		if (!l) return null;
		const c = mid(l.screen);
		return { screen: { x: c.x - view.rect.x, y: c.y - view.rect.y }, x: l.x - view.rect.x };
	});
	const screen = $derived(road?.screen ?? null);

	/**
	 * A flight between the screen and a chip place in the sets, in its own lane: out of the screen to
	 * the right, down the gap beside the microwave, along `under` (a free row, or the gap under the
	 * grid) to under the place, and up into it, so it crosses no chip and no title.
	 */
	function toSets(to: { x: number; y: number }, under: number) {
		if (!road) return null;
		return lane([road.screen, { x: road.x, y: road.screen.y }, { x: road.x, y: under }, { x: to.x, y: under }, to]);
	}
	/** The free row under chip `j` of a grid of `g` in `box` (or the gap under the grid when it has none). */
	function under(g: Grid, j: number, box: Box, gapBelow: number) {
		const row = Math.floor(j / g.cols) + 1;
		return row < g.rows ? g.at(row * g.cols).y : box.y + box.h + gapBelow;
	}

	/** The value flying to the screen this step (line 96): a copy of its chip, out under the set and along the lane, landing as the screen lights. */
	const outbound = $derived.by(() => {
		if (ev !== 'fly' || u >= 0.86 || !screen) return null;
		const at = step.data.at as number;
		const p = topGrid.at(at);
		const f = within(u, 0.05, 0.77);
		const path = toSets(p, under(topGrid, Math.max(at, values.length - 1), lay.top, 6));
		if (!path) return null;
		// The lane is laid from the screen; this copy walks it the other way.
		const q = path(1 - easeInOut(f));
		return { ...q, value: values[at] ?? null, alpha: 1 - within(u, 0.8, 0.06), s: 1 - 0.25 * f };
	});

	/**
	 * The result flying down into `newValues` (line 98), always to the next free place: a new number
	 * stays there; one already in the set finds its twin there, fades, and the twin pulses.
	 */
	const inbound = $derived.by(() => {
		if (ev !== 'drop' || u >= 0.9 || !screen) return null;
		const added = step.data.added === true;
		const list = chips(vars.newValues);
		const v = (view.now.partVars.newValue as number | null | undefined) ?? null;
		const at = added ? list.length - 1 : v === null ? -1 : list.indexOf(v);
		if (at < 0) return null;
		const slot = added ? at : list.length;
		const path = toSets(lowGrid.at(slot), under(lowGrid, slot, lay.bottom, 8));
		if (!path) return null;
		const f = within(u, 0, 0.7);
		const q = path(easeInOut(f));
		return { ...q, at, added, value: v, landed: f >= 1, s: 0.75 + 0.25 * f, alpha: added ? 1 : 1 - within(u, 0.7, 0.15) };
	});

	/** In a sweep, which chips of `newValues` are new this step and when each lands. */
	function landing(j: number): number {
		if (ev === 'drop' && inbound?.added && j === inbound.at) return inbound.landed ? 1 : 0;
		if (ev === 'sweep' && j >= before.length) return wave(j - before.length, fresh.length - before.length);
		return 1;
	}
	/** A sweep's new chips go down the lane in the first half; the tray's copies follow in the second (`Found`). */
	const wave = (k: number, count: number) => stagger(within(u, 0.02, 0.5), k, Math.max(1, count), { flight: 0.6 });

	/**
	 * A sweep lands many new chips at once, as the tray does (`Found`): each sends a small copy down the
	 * lanes, sized to fit a lane with room each side, and the copy sinks into its place over the last
	 * `SLOT` of its trip while the chip strikes in there, too bright and settling. Nothing full sized
	 * crosses the gap or the `newValues` title.
	 */
	const SLOT = 0.18;
	const small = $derived(Math.min(0.7, (2 * LANE - 4) / Math.max(1, lowGrid.w), (2 * LANE - 4) / Math.max(1, lowGrid.h)));
	function sweepCopy(j: number, l: number) {
		if (l <= 0 || l >= 1) return null;
		const p = lowGrid.at(j);
		const path = toSets(p, under(lowGrid, j, lay.bottom, 8));
		if (!path) return null;
		const q = path(easeInOut(within(l, 0, 1 - SLOT)));
		const sink = within(l, 1 - SLOT, SLOT);
		return { ...q, s: small * (1 - sink), alpha: 1 - sink };
	}
	/** How far a sweep's chip has struck in at its place: as its copy sinks into it. */
	const struck = (l: number) => within(l, 1 - SLOT, SLOT);

	/** A twin hit by a result that was already in the set pulses once. */
	function pulse(j: number, v: number | null): number {
		if (ev === 'drop' && inbound && !inbound.added && j === inbound.at) return glowLevel(within(u, 0.7, 0.3));
		if (ev === 'sweep' && v !== null) {
			const list = Array.isArray(step.data.sweep) ? (step.data.sweep as Record<string, unknown>[]) : [];
			const k = list.findIndex((e) => e.newValue === v && e.new === false);
			if (k >= 0) return glowLevel(within(u, 0.1 + (0.7 * k) / Math.max(1, list.length), 0.25));
		}
		return 0;
	}
	/** In a sweep each value lights in turn as it goes through the screen. */
	const sweepRead = $derived(ev === 'sweep' && u < 0.9 ? Math.floor((u / 0.9) * values.length) : -1);

	/** `values = newValues`: the old row switches off while the new one lifts into its place. */
	const off = $derived(lifting ? shutOff(within(u, 0, 0.45)) : null);
	const lift = $derived(lifting ? easeInOut(within(u, 0.35, 0.6)) * (lay.top.y - lay.bottom.y) : 0);
	/**
	 * The lower grid's title and frame draw in when it opens (line 94) and fade before the lift sets off
	 * (at 0.35), so the rising chips never pass through their own title.
	 */
	const lowShown = $derived(ev === 'open' ? easeOut(within(u, 0, 0.6)) : lifting ? 1 - within(u, 0.08, 0.24) : lowOpen ? 1 : 0);
	/** `newValues`' count ticks as each new chip lands, never as it sets off. */
	const freshCount = $derived(fresh.filter((_, j) => landing(j) >= 1).length);
	const fade = $derived(view.leaving ? shutOff(view.t) : null);
	const enter = $derived(view.entering ? easeOut(within(u, 0, 0.7)) : 1);
	const zeroDrop = $derived(ev === 'zero' && u < 1 ? 1 - easeOut(within(u, 0.2, 0.6)) : 0);
</script>

<div class="sets" style:transform={fade?.transform} style:filter={fade?.filter} style:opacity={(fade?.fade ?? 1) * enter}>
	<div class="half" style:top="0px" style:height="{lay.lower - 6}px">
		<ActorTitle name="values" type="Set<Long>" typeShown={view.size.w > 170} note={values.length} noteShown={view.size.w > 110} />
	</div>
	<span class="frame" style:left="{lay.top.x - 2}px" style:top="{lay.top.y - 2}px" style:width="{lay.top.w + 4}px" style:height="{lay.top.h + 4}px"></span>
	<div class="row" style:transform={off?.transform} style:filter={off?.filter} style:opacity={off?.fade ?? 1}>
		<!-- Keyed by lift, so the switched off row goes and the lifted one takes its place as new chips, never the old chips snapping back from their switched off pose. -->
		{#each values as v, j (`${lifting ? 'old' : 'now'}${lastLift}:${j}`)}
			{@const p = topGrid.at(j)}
			{@render chip(p.x, p.y - (j === 0 ? zeroDrop * 24 : 0), topGrid, v, j === reading || j === sweepRead, false, 0, (j === 0 ? 1 - zeroDrop : 1) * topGrid.alpha)}
		{/each}
		<!-- The grid a set leaves as its box changes columns, fading out before the new one fades in. -->
		{#if topGrid.ghost && topGrid.ghost.alpha > 0}
			{#each values as v, j (`ghost${j}`)}
				{@const p = topGrid.ghost.at(j)}
				{@render chip(p.x, p.y, topGrid.ghost, v, false, false, 0, topGrid.ghost.alpha)}
			{/each}
		{/if}
	</div>

	<div class="half" style:top="{lay.lower}px" style:height="{Math.max(0, view.size.h - lay.lower)}px" style:opacity={lowShown}>
		<ActorTitle name="newValues" type="MutableSet<Long>" typeShown={view.size.w > 230} note={freshCount} noteShown={view.size.w > 140} />
	</div>
	<span class="frame" style:left="{lay.bottom.x - 2}px" style:top="{lay.bottom.y - 2}px" style:width="{lay.bottom.w + 4}px" style:height="{lay.bottom.h + 4}px" style:opacity={lowShown} style:transform="scaleX({lowShown})"></span>
	<div class="row" style:transform="translateY({lift}px)">
		{#each fresh as v, j (`${lastLift}:${j}`)}
			{@const p = lowGrid.at(j)}
			{@const l = landing(j)}
			{#if ev === 'sweep' && j >= before.length && l < 1}
				<!-- A sweep's new chip: its small copy rides the lanes, then it strikes in at its place. -->
				{@const c = sweepCopy(j, l)}
				{@const a = struck(l)}
				{#if c}{@render chip(c.x, c.y, lowGrid, v, false, true, 0, c.alpha * lowGrid.alpha, c.s)}{/if}
				{#if a > 0}{@render chip(p.x, p.y, lowGrid, v, false, true, glowLevel(a), a * lowGrid.alpha)}{/if}
			{:else if l > 0}
				<!-- A single drop comes down its lane at full size. -->
				{@const path = l < 1 ? toSets(p, under(lowGrid, j, lay.bottom, 8)) : null}
				{@const q = path ? path(easeInOut(l)) : p}
				{@render chip(q.x, q.y, lowGrid, v, false, true, pulse(j, v), Math.min(1, l * 3) * lowGrid.alpha, l < 1 ? 0.75 + 0.25 * l : 1)}
			{/if}
		{/each}
		{#if lowGrid.ghost && lowGrid.ghost.alpha > 0}
			{#each fresh as v, j (`ghost${j}`)}
				{@const p = lowGrid.ghost.at(j)}
				{@render chip(p.x, p.y, lowGrid.ghost, v, false, true, 0, lowGrid.ghost.alpha)}
			{/each}
		{/if}
	</div>

	{#if outbound}
		{@render chip(outbound.x, outbound.y, topGrid, outbound.value, true, false, 0, outbound.alpha, outbound.s)}
	{/if}
	{#if inbound && (!inbound.landed || !inbound.added)}
		{@render chip(inbound.x, inbound.y, lowGrid, inbound.value, false, inbound.added, 0, inbound.alpha, inbound.s)}
	{/if}
</div>

<!-- A number chip: warm while the code reads it, ice while it is new to its set, dim otherwise. -->
{#snippet chip(x: number, y: number, g: { w: number; h: number }, v: number | null, lit: boolean, isNew: boolean, glow: number, alpha = 1, s = 1)}
	{@const text = v === null ? null : String(v)}
	<span
		class="chip"
		class:lit
		class:new={isNew}
		style:left="{x}px"
		style:top="{y}px"
		style:width="{g.w}px"
		style:height="{g.h}px"
		style:opacity={alpha}
		style:transform="translate(-50%, -50%) scale({s})"
		style:font-size="{chipFont(g.w, text === null ? g.h * HIDDEN_FIT : g.h, text?.length ?? 3)}px"
		style:filter={glow > 0 ? `brightness(${1 + 0.6 * glow})` : null}
	>
		<!-- A hidden chip too small for its noise glyphs (under 10 px, a phone holding 98 of them) stays a blank block: they would only be cut. -->
		{#if text === null}{#if g.h >= MIN_NOISE}<Redact hidden width={g.w > 26 ? 2 : 1} />{/if}{:else}{text}{/if}
	</span>
{/snippet}

<style>
	.sets {
		position: absolute;
		inset: 0;
		transform-origin: 50% 55%;
	}
	.half {
		position: absolute;
		left: 0;
		right: 0;
	}
	.row {
		position: absolute;
		inset: 0;
		transform-origin: 50% 25%;
	}
	.frame {
		position: absolute;
		box-sizing: border-box;
		border: 1px solid var(--line);
		transform-origin: 0 50%;
	}
	.chip {
		position: absolute;
		display: grid;
		place-items: center;
		box-sizing: border-box;
		font-family: var(--pixel);
		line-height: 1;
		color: var(--dim);
		border: 1px solid var(--line);
		background: color-mix(in srgb, var(--cool-a) 5%, transparent);
		white-space: nowrap;
		overflow: hidden;
	}
	.chip.new {
		color: var(--cool-b);
		border-color: color-mix(in srgb, var(--cool-b) 60%, transparent);
	}
	.chip.lit {
		color: var(--warm-a);
		border-color: var(--warm-a);
		box-shadow: 0 0 10px color-mix(in srgb, var(--warm-a) 45%, transparent);
	}
</style>

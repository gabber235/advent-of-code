<script lang="ts">
	import { Redact, easeInOut, easeOut, glowLevel, shutOff, within } from '#lib/replay/index.js';
	import { ActorTitle, wave, type ActorView } from '#lib/replay/stage/index.js';
	import { eventOf } from './staging';
	import { HIDDEN_FIT, LANE, MIN_NOISE, chipFont, finishHomers, glidingGrid, lane, lanes, maxSize, mid, numbers, sizeOf, trayBody } from './model';

	/**
	 * `foundValues`, the tray along the bottom: every number part 1 finds, as chips in ascending order.
	 * Each result of a press drops a copy in from the screen (line 99): a new number is struck into its
	 * sorted place while the chips after it step aside; a number already there makes its twin pulse.
	 * At the return, the chips lift out left to right into the sum. On the developer's input the chips are
	 * hidden and a new one joins at the end, so nothing tells where it sorts.
	 */
	let { view }: { view: ActorView } = $props();

	const step = $derived(view.steps[view.now.index]);
	const ev = $derived(step && !view.leaving ? eventOf(step) : null);
	const u = $derived(view.t);
	const vars = $derived(view.leaving ? view.prev.partVars : view.now.partVars);
	const moving = $derived((ev === 'copy' || ev === 'sweep') && u < 1);

	const chips = (v: unknown): (number | null)[] => numbers(v) ?? Array.from({ length: sizeOf(v) }, () => null);
	const now = $derived(chips(vars.foundValues));
	const before = $derived(moving ? chips(view.prev.partVars.foundValues) : now);

	const cap = $derived(maxSize(view.steps, 1, ['foundValues']));
	const body = $derived(trayBody(view.size.w, view.size.h));
	const grid = $derived(glidingGrid(view, cap, trayBody, 1.9, 24));

	/** Where a chip was before this step, so the chips after a new one step aside instead of jumping. */
	const wasAt = (v: number | null, j: number) => (v === null ? (j < before.length ? j : -1) : before.indexOf(v));

	/**
	 * A sorted insert opens its gap before the copy arrives, in three beats that never overlap, so no
	 * chip passes through another: the chips that change rows fade out at the end of their row, the
	 * chips that stay in their row slide aside (all one way, so they keep their order and spacing), and
	 * the row changers fade in at the start of their new row. The gap is open by `OPEN`.
	 */
	const OPEN = 0.48;
	const rowOf = (k: number) => Math.floor(k / Math.max(1, grid.cols));
	function placed(j: number, was: number): { x: number; y: number; alpha: number } {
		const to = grid.at(j);
		if (!moving || was === j) return { ...to, alpha: 1 };
		const from = grid.at(was);
		if (rowOf(was) === rowOf(j)) {
			const k = easeInOut(within(u, 0.12, 0.24));
			return { x: from.x + (to.x - from.x) * k, y: to.y, alpha: 1 };
		}
		return u < 0.24 ? { ...from, alpha: 1 - within(u, 0, 0.12) } : { ...to, alpha: within(u, OPEN - 0.12, 0.12) };
	}

	/**
	 * A copy's lane from the screen: out to the right, down the gap beside the microwave, and along the
	 * gap over the tray to over its place, shrunk to fit the lanes so it crosses no key, no border and
	 * no chip. There it drops through the tray's lid: it shrinks into the slot as its chip strikes in
	 * at its place below (the last `SLOT` of its trip).
	 */
	const road = $derived.by(() => {
		const l = lanes(view);
		if (!l) return null;
		const c = mid(l.screen);
		return { screen: { x: c.x - view.rect.x, y: c.y - view.rect.y }, x: l.x - view.rect.x, over: -LANE };
	});
	const SLOT = 0.15;
	/** How small a copy rides the lanes: its box fits a lane's width with a little room on each side. */
	const small = $derived(Math.min(0.7, (2 * LANE - 4) / Math.max(1, grid.w), (2 * LANE - 4) / Math.max(1, grid.h)));
	function copyAt(to: { x: number; y: number }, f: number) {
		if (!road || f <= 0 || f >= 1) return null;
		const path = lane([road.screen, { x: road.x, y: road.screen.y }, { x: road.x, y: road.over }, { x: to.x, y: road.over }]);
		const p = path(easeInOut(within(f, 0, 1 - SLOT)));
		const sink = within(f, 1 - SLOT, SLOT);
		return { ...p, s: small * (1 - sink), alpha: 1 - sink };
	}

	/** How far a new chip's copy has come from the screen: one copy (line 99), or a wave of them in a sweep, after the gap opened. */
	const freshAt = $derived(now.map((x, k) => (wasAt(x, k) < 0 ? k : -1)).filter((k) => k >= 0));
	function trip(j: number): number {
		if (!moving) return 1;
		// A merged beat lands several copies: they set off one after another, so each rides the lanes alone.
		if (ev === 'copy') return freshAt.length > 1 ? wave(within(u, 0.12, 0.85), freshAt.indexOf(j), freshAt.length, { flight: 0.5 }) : within(u, 0.05, 0.85);
		// After the sets' new chips have passed down the lane they share (`Sets`, the first half), never beside them.
		return wave(within(u, 0.5, 0.45), freshAt.indexOf(j), Math.max(1, freshAt.length), { flight: 0.4 });
	}
	/** A new chip strikes in at its gap as its copy sinks into the slot over it. */
	const strike = (f: number) => within(f, 1 - SLOT, SLOT);

	/** A result already in the set: its twin pulses once as the copy drops through the lid over it. */
	function pulse(v: number | null): number {
		if (!moving || v === null) return 0;
		if (ev === 'copy') return step.data.added === false && view.now.partVars.newValue === v ? glowLevel(within(u, 0.78, 0.22)) : 0;
		const list = Array.isArray(step.data.sweep) ? (step.data.sweep as Record<string, unknown>[]) : [];
		const k = list.findIndex((e) => e.newValue === v && e.found === false);
		return k >= 0 ? glowLevel(within(u, 0.1 + (0.7 * k) / Math.max(1, list.length), 0.25)) : 0;
	}
	/** Every copy on its way: new chips' copies, and a twin's copy headed for the lid over its twin. */
	const copies = $derived.by(() => {
		if (!moving || !road) return [];
		const out: { key: string; x: number; y: number; s: number; alpha: number; v: number | null }[] = [];
		for (const j of freshAt) {
			const c = copyAt(grid.at(j), trip(j));
			if (c) out.push({ key: `n${j}`, ...c, v: now[j] });
		}
		if (ev === 'copy' && step.data.added === false) {
			const v = view.now.partVars.newValue as number | null;
			const j = v === null ? -1 : now.indexOf(v);
			const c = j >= 0 ? copyAt(grid.at(j), within(u, 0.05, 0.85)) : null;
			if (c) out.push({ key: 'twin', ...c, v });
		}
		return out;
	});
	/** The count in the title ticks as each new chip strikes in, never before it lands. */
	const counted = $derived(moving ? before.length + freshAt.filter((j) => strike(trip(j)) >= 0.5).length : now.length);

	/** Part 1's finish: chips flying into the sum are drawn by the result from the moment each leaves, so here they go. */
	const homingT = $derived(view.now.actors.some((a) => a.id === 'result' && a.since === view.now.index) && !view.leaving ? view.timeOf('result') : 0);
	const homers = $derived.by(() => {
		const result = homingT > 0 ? view.place('result') : null;
		return result ? finishHomers(view.steps, vars.foundValues, view.rect, view.place('oven'), result) : [];
	});
	const off = $derived(view.leaving ? shutOff(view.t) : null);
	const enter = $derived(view.entering ? easeOut(within(u, 0, 0.7)) : 1);
	const typed = $derived(view.size.w > 300);
</script>

<div class="found" style:transform={off?.transform} style:filter={off?.filter} style:opacity={(off?.fade ?? 1) * enter}>
	<ActorTitle name="foundValues" type="MutableSet<Long>" typeShown={typed} note={counted} />
	<span class="frame" style:left="{body.x - 2}px" style:top="{body.y - 2}px" style:width="{body.w + 4}px" style:height="{body.h + 4}px" style:transform="scaleX({enter})"></span>
	{#each now as v, j (v ?? `h${j}`)}
		{@const was = wasAt(v, j)}
		{@const a = was >= 0 || !moving ? 1 : strike(trip(j))}
		{@const gone = homingT > 0 && homers[j] !== undefined && homingT >= homers[j].leaves}
		{#if a > 0 && !gone}
			{@const p = was >= 0 ? placed(j, was) : { ...grid.at(j), alpha: 1 }}
			{@const text = v === null ? null : String(v)}
			{@const flare = was < 0 && moving ? glowLevel(a) : 0}
			<span
				class="chip"
				class:new={was < 0 && moving}
				style:left="{p.x}px"
				style:top="{p.y}px"
				style:width="{grid.w}px"
				style:height="{grid.h}px"
				style:font-size="{chipFont(grid.w, text === null ? grid.h * HIDDEN_FIT : grid.h, text?.length ?? 3)}px"
				style:opacity={grid.alpha * p.alpha * Math.min(1, a * 2) < 1 ? grid.alpha * p.alpha * Math.min(1, a * 2) : null}
				style:filter={pulse(v) + flare > 0 ? `brightness(${1 + 0.6 * Math.max(pulse(v), flare)})` : null}
				style:transform="translate(-50%, -50%) scale({was < 0 && moving ? 0.75 + 0.25 * easeOut(a) : 1})"
			>
				{#if text === null}{#if grid.h >= MIN_NOISE}<Redact hidden width={grid.w > 26 ? 2 : 1} />{/if}{:else}{text}{/if}
			</span>
		{/if}
	{/each}
	{#if grid.ghost && grid.ghost.alpha > 0}
		{@const g = grid.ghost}
		<!-- The grid the tray leaves as its box changes columns, fading out before the new one fades in. -->
		{#each now as v, j (`ghost${j}`)}
			{@const p = g.at(j)}
			{@const text = v === null ? null : String(v)}
			<span class="chip" style:left="{p.x}px" style:top="{p.y}px" style:width="{g.w}px" style:height="{g.h}px" style:opacity={g.alpha} style:font-size="{chipFont(g.w, text === null ? g.h * HIDDEN_FIT : g.h, text?.length ?? 3)}px" style:transform="translate(-50%, -50%)">
				{#if text === null}{#if g.h >= MIN_NOISE}<Redact hidden width={g.w > 26 ? 2 : 1} />{/if}{:else}{text}{/if}
			</span>
		{/each}
	{/if}
	<!-- Copies riding the lanes: shrunk to fit them, they read by their frame (digits that small would only blur). -->
	{#each copies as c (c.key)}
		<span class="chip new copy" style:left="{c.x}px" style:top="{c.y}px" style:width="{grid.w * small}px" style:height="{grid.h * small}px" style:opacity={c.alpha} style:transform="translate(-50%, -50%) scale({c.s / small})"></span>
	{/each}
</div>

<style>
	.found {
		position: absolute;
		inset: 0;
		transform-origin: 50% 55%;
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
	/* A copy in flight: a small ice block, the one thing moving. */
	.chip.copy {
		border-color: var(--cool-b);
		background: color-mix(in srgb, var(--cool-b) 35%, var(--bg));
	}
</style>

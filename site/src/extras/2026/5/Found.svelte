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
	 * A copy's lane from the screen: out to the right, down the gap beside the microwave, along the
	 * stage's margin under the tray to under its place, and up into it, never across a key or the title.
	 */
	const road = $derived.by(() => {
		const l = lanes(view);
		if (!l) return null;
		const c = mid(l.screen);
		return { screen: { x: c.x - view.rect.x, y: c.y - view.rect.y }, x: l.x - view.rect.x, under: view.size.h + LANE - 1 };
	});
	const screen = $derived(road?.screen ?? null);
	function toTray(to: { x: number; y: number }) {
		if (!road) return null;
		return lane([road.screen, { x: road.x, y: road.screen.y }, { x: road.x, y: road.under }, { x: to.x, y: road.under }, to]);
	}
	const fly = (to: { x: number; y: number }, f: number) => toTray(to)?.(easeInOut(f)) ?? to;

	/** How far a new chip has come from the screen: one copy (line 99), or a wave of them in a sweep. */
	function arrival(j: number, v: number | null): number {
		if (!moving || wasAt(v, j) >= 0) return 1;
		if (ev === 'copy') return within(u, 0, 0.75);
		const fresh = now.map((x, k) => (wasAt(x, k) < 0 ? k : -1)).filter((k) => k >= 0);
		// After the sets' new chips have passed down the lane they share (`Sets`, the first half), never beside them.
		return wave(within(u, 0.5, 0.45), fresh.indexOf(j), Math.max(1, fresh.length), { flight: 0.4 });
	}
	/** A result already in the set: its twin pulses once as the copy lands on it. */
	function pulse(v: number | null): number {
		if (!moving || v === null) return 0;
		if (ev === 'copy') return step.data.added === false && view.now.partVars.newValue === v ? glowLevel(within(u, 0.6, 0.4)) : 0;
		const list = Array.isArray(step.data.sweep) ? (step.data.sweep as Record<string, unknown>[]) : [];
		const k = list.findIndex((e) => e.newValue === v && e.found === false);
		return k >= 0 ? glowLevel(within(u, 0.1 + (0.7 * k) / Math.max(1, list.length), 0.25)) : 0;
	}
	/** A twin's copy still on its way to it. */
	const twin = $derived.by(() => {
		if (ev !== 'copy' || step.data.added !== false || u >= 0.62 || !screen) return null;
		const v = view.now.partVars.newValue as number | null;
		const j = v === null ? -1 : now.indexOf(v);
		if (j < 0) return null;
		return { ...fly(grid.at(j), within(u, 0, 0.6)), v };
	});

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
	<ActorTitle name="foundValues" type="MutableSet<Long>" typeShown={typed} note={now.length} />
	<span class="frame" style:left="{body.x - 2}px" style:top="{body.y - 2}px" style:width="{body.w + 4}px" style:height="{body.h + 4}px" style:transform="scaleX({enter})"></span>
	{#each now as v, j (v ?? `h${j}`)}
		{@const to = grid.at(j)}
		{@const was = wasAt(v, j)}
		{@const a = arrival(j, v)}
		{@const gone = homingT > 0 && homers[j] !== undefined && homingT >= homers[j].leaves}
		{#if a > 0 && !gone}
			{@const k = easeInOut(within(u, 0.15, 0.6))}
			{@const p = was >= 0 ? (moving ? { x: grid.at(was).x + (to.x - grid.at(was).x) * k, y: grid.at(was).y + (to.y - grid.at(was).y) * k } : to) : screen && a < 1 ? fly(to, a) : to}
			{@const text = v === null ? null : String(v)}
			<span
				class="chip"
				class:new={was < 0 && moving}
				style:left="{p.x}px"
				style:top="{p.y}px"
				style:width="{grid.w}px"
				style:height="{grid.h}px"
				style:font-size="{chipFont(grid.w, text === null ? grid.h * HIDDEN_FIT : grid.h, text?.length ?? 3)}px"
				style:opacity={grid.alpha < 1 ? grid.alpha : null}
				style:filter={pulse(v) > 0 ? `brightness(${1 + 0.6 * pulse(v)})` : null}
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
	{#if twin}
		<span class="chip new" style:left="{twin.x}px" style:top="{twin.y}px" style:width="{grid.w}px" style:height="{grid.h}px" style:font-size="{chipFont(grid.w, grid.h, String(twin.v ?? '').length || 3)}px" style:transform="translate(-50%, -50%) scale(0.8)">
			{#if twin.v === null}<Redact hidden width={1} />{:else}{twin.v}{/if}
		</span>
	{/if}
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
</style>

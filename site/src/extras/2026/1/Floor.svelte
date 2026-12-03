<script lang="ts">
	import { easeIn, easeInOut, easeOut, glowLevel, hoist } from '#lib/replay/index.js';
	import type { ActorView } from '#lib/replay/stage/index.js';
	import Bins from './Bins.svelte';
	import Box from './Box.svelte';
	import Hook from './Hook.svelte';
	import { floor } from './floor';
	import { along, codesOf, entriesOf, finalOf, inputCells, lastOn, mix, moment, numbers, within, type Point } from './world';

	/**
	 * v2's `counts`, the map the count loop fills, as the shed floor: one column per key with its floor
	 * tag `key → count` and that many crates. Each pass reads the next line as the crate `number`: its
	 * slip drifts down from the input and lands in the crane's cradle as a crate (line 11); the crane
	 * carries it onto its column, where a new key opens a tag at 1 and an old one counts up (12). While
	 * the top 3 loop reads the map, the entry it is on lights. On the developer's input the floor is a
	 * pixel field, one cell per code, bright by its count, and the crates are hidden.
	 */
	let { view }: { view: ActorView } = $props();

	const RAIL = 3;
	const m = $derived(moment(view));
	const t = $derived(view.leaving ? 1 : view.t);
	const w = $derived(view.size.w);
	const h = $derived(view.size.h);
	const mine = $derived(view.mine);

	const final = $derived(finalOf(view.steps, m.part, 'counts'));
	const finalPairs = $derived(entriesOf(final));
	const cols = $derived(mine ? numbers(final).length : finalPairs.length);
	const most = $derived(Math.max(1, ...(mine ? numbers(final) : finalPairs.map(([, c]) => c))));
	const keys = $derived(finalPairs.map(([k]) => k));

	/** The cradle where `number` waits, top left under the rail; the lane below it; the floor under that. */
	const crate = $derived({ w: Math.max(30, Math.min(54, w * 0.12)), h: Math.max(18, Math.min(26, h * 0.12)) });
	const cradle = $derived({ x: 16 + crate.w / 2 + 64, y: RAIL + 12 + crate.h / 2 });
	const lane = $derived(cradle.y + crate.h / 2 + 12);
	const top = $derived(lane + 12);
	/** The map's name sits under its tags, where no crate ever passes. */
	const fl = $derived(floor(cols, most, w, Math.max(30, h - top - 15)));
	const slot = (k: number, j: number): Point => {
		const p = fl.slot(k, j);
		return { x: p.x, y: p.y + top };
	};
	const tag = (k: number): Point => ({ x: fl.tag(k).x, y: fl.tag(k).y + top });

	const counts = $derived(m.vars.counts);
	const pairs = $derived(entriesOf(counts));
	const was = $derived(entriesOf(m.prev.counts));
	const number = $derived(m.vars.number);
	const key = $derived(String(number ?? ''));
	const column = $derived(keys.indexOf(key));
	const count = $derived(pairs.find(([k]) => k === key)?.[1] ?? 0);
	const landing = $derived(column >= 0 ? slot(column, Math.max(0, count - 1)) : tag(0));

	/** How many lines the count loop has read so far in this part (examples: every one). */
	const k = $derived(view.steps.slice(0, m.i + 1).filter((s) => s.part === m.part && s.line === 11).length - 1);
	const me = $derived(view.place(view.actor.id) ?? view.rect);
	const source = $derived.by((): (Point & { s?: number }) | null => {
		const r = view.place('input');
		const n = codesOf(view.now.vars.input).length;
		if (!r || !n) return null;
		const cells = inputCells(n, r);
		const p = cells.at(k);
		return { x: p.x - me.x, y: p.y - me.y, s: cells.size };
	});

	/** The crate `number`: drifting down into the cradle (line 11), then on the crane's hook (12). */
	const item = $derived.by(() => {
		if (m.line === 11) {
			const from = source ?? { x: cradle.x, y: -crate.h };
			const f = within(t, 0, 0.85);
			return { x: mix(from.x, cradle.x, easeOut(f)), y: mix(from.y, cradle.y, easeIn(f)), w: mix((from.s ?? crate.h) * 1.12, crate.w, easeOut(f)), h: mix((from.s ?? crate.h) * 0.78, crate.h, easeOut(f)), slip: 1 - within(f, 0.55, 0.35), hook: false, fade: 1, inked: within(f, 0.35, 0.3) };
		}
		if (m.line === 12) {
			const f = easeInOut(within(t, 0.25, 0.7));
			const p = mine ? cradle : along([cradle, { x: cradle.x, y: lane }, { x: landing.x, y: lane }, landing], f);
			return { ...p, w: mix(crate.w, fl.crate * 1.6, f), h: mix(crate.h, fl.crate, f), slip: 0, hook: !mine, fade: mine ? 1 - within(t, 0.3, 0.5) : 1 };
		}
		return null;
	});
	const landed = $derived(m.line !== 12 || within(t, 0.25, 0.7) >= 1);
	const shown = (kk: string, c: number) => (kk === key && !landed && (was.find(([x]) => x === kk)?.[1] ?? 0) < c ? c - 1 : c);

	/**
	 * The crane parks up beside the cradle, out of the way of the slip coming down. On line 12 it comes
	 * over, grips the crate and carries it to its column; it rides back to its park during the next
	 * line 11, so one trip never hurries into the next.
	 */
	const crane = $derived.by(() => {
		if (mine) return null;
		const park = { x: cradle.x + crate.w + 14, y: RAIL + 10 };
		const grip = { x: cradle.x, y: cradle.y - crate.h / 2 - 3 };
		if (m.line === 12 && item) {
			if (t < 0.25) return { ...hoist(park, grip, within(t, 0, 0.25), { clear: RAIL + 10 }), busy: 0.4 };
			return { x: item.x, y: item.y - item.h / 2 - 3, busy: 1 - within(t, 0.9, 0.1) };
		}
		const last = lastOn(view.steps, m.i, [12]);
		if (last < 0) return { ...park, busy: 0 };
		const kk = String((view.steps.slice(0, last + 1).filter((s) => s.part === m.part && s.line === 11).at(-1)?.data as Record<string, unknown> | undefined)?.number ?? '');
		const c = entriesOf((view.steps[last].data as Record<string, unknown>).counts).find(([x]) => x === kk)?.[1] ?? 1;
		const p = slot(Math.max(0, keys.indexOf(kk)), c - 1);
		const drop = { x: p.x, y: p.y - fl.crate / 2 - 3 };
		if (m.line === 11 && m.i - last === 1) return { ...hoist(drop, park, view.prev.index === m.i - 1 ? within(t, 0, 0.9) : 1, { clear: RAIL + 10 }), busy: 0 };
		return { ...(m.line === 11 ? park : drop), busy: 0 };
	});

	/** The floor's crane is done once the count is; it fades as the train's crane takes over. */
	const craneLevel = $derived(m.line < 17 ? 1 : m.was > 0 && m.was < 17 && view.prev.index === m.i - 1 ? 1 - within(t, 0, 0.4) : 0);

	/** In the top 3 loop, the entry being read (line 21 on) is lit. */
	const reading = $derived(m.line >= 21 && m.line <= 29 && !mine ? String(m.vars.key ?? '') : '');
	const dress = $derived(view.entering ? within(view.t, 0, 0.6) : 1);
	const sy = $derived(view.leaving ? 1 - 0.97 * easeIn(within(view.t, 0, 0.5)) : 1);
	const fade = $derived(view.leaving ? 1 - easeOut(within(view.t, 0.6, 0.4)) : 1);
</script>

<div class="floor" style:opacity={fade * dress} style:transform="scaleY({sy})">
	<span class="label" style:left="8px" style:top="{cradle.y - 7}px">number</span>
	<span class="cradle" style:left="{cradle.x}px" style:top="{cradle.y}px" style:width="{crate.w + 8}px" style:height="{crate.h + 6}px"></span>
	<span class="label" style:left="8px" style:top="{h - 14}px">counts<span class="type">: MutableMap&lt;Int, Int&gt;</span></span>
	{#if mine}
		<div class="field" style:left="8px" style:top="{top}px">
			<Bins values={numbers(counts)} {most} w={w - 16} h={Math.max(10, h - top - 18)} max={10} label="counts: one cell per code, bright by its count" />
		</div>
	{:else}
		{#each keys as kk, c (kk)}
			{@const n = pairs.find(([x]) => x === kk)?.[1] ?? 0}
			{@const s = shown(kk, n)}
			{@const tg = tag(c)}
			{#if n > 0}
				{#each { length: s } as _, j (j)}
					{@const p = slot(c, j)}
					<Box x={p.x} y={p.y} w={fl.crate * 1.6} h={fl.crate} kind="crate" text={kk} font={fl.crate * 0.8} />
				{/each}
				<Box x={tg.x} y={tg.y} w={Math.min(fl.colW - 6, 64)} h={fl.tagH} kind="tag" text="{kk}→{Math.max(1, s)}" opacity={s === 0 ? within(t, 0.6, 0.2) : 1} lit={kk === reading ? 1 : kk === key && m.line === 12 && landed ? glowLevel(within(t, 0.7, 0.3)) : 0} />
			{/if}
		{/each}
	{/if}
	{#if crane && craneLevel > 0}
		<div class="crane" style:opacity={craneLevel}><Hook x={crane.x} y={crane.y} rail={RAIL} {w} busy={crane.busy} /></div>
	{/if}
	{#if item}
		<div class="flying" style:opacity={item.fade}>
			{#if item.slip > 0}
				<Box x={item.x} y={item.y} w={item.w} h={item.h} kind="slip" text={mine ? '' : `"${key}"`} hidden={mine} inked={(item.inked ?? 1) * within(item.slip, 0.5, 0.5)} opacity={item.slip} font={item.h * 0.55} />
			{/if}
			{#if item.slip < 1}
				<Box x={item.x} y={item.y} w={item.w} h={item.h} kind="crate" text={mine ? '' : key} hidden={mine} inked={within(1 - item.slip, 0.5, 0.5)} opacity={1 - item.slip} font={item.h * 0.75} />
			{/if}
		</div>
	{/if}
</div>

<style>
	.floor {
		position: absolute;
		inset: 0;
		transform-origin: 50% 50%;
	}
	.label {
		position: absolute;
		font-family: var(--mono);
		font-size: 11px;
		line-height: 14px;
		color: var(--cool-b);
		white-space: nowrap;
	}
	.type {
		color: var(--dim);
	}
	.cradle {
		position: absolute;
		transform: translate(-50%, -50%);
		box-sizing: border-box;
		border: 1px dashed var(--line);
	}
	.field {
		position: absolute;
	}
	.crane,
	.flying {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}
</style>

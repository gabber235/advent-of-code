<script lang="ts">
	import { easeIn, easeInOut, easeOut, glowLevel } from '#lib/replay/index.js';
	import type { ActorView } from '#lib/replay/stage/index.js';
	import Bins from './Bins.svelte';
	import Box from './Box.svelte';
	import Hook from './Hook.svelte';
	import { floor } from './floor';
	import { toneOf } from './tone';
	import { heatOf, HEAT_TOKENS } from './heat';
	import scripts from './staging';
	import { slotRects } from '#lib/replay/stage/index.js';
	import { PAD } from '#lib/replay/stage/layout.js';
	import { behind, codesOf, drift, entriesOf, finalOf, inputCells, mix, moment, numbers, route, swing, varsAt, within, type Point } from './world';

	/**
	 * v2's `counts`, the map the count loop fills, as the shed floor: one column per key with its floor
	 * tag `key → count` and that many crates. Each pass reads the next line as the crate `number`: its
	 * slip drifts down from the input and lands in the crane's cradle as a crate (line 16); the crane
	 * carries it onto its column, where a new key opens a tag at 1 and an old one counts up, and rides back
	 * to its park beside the cradle before the next slip comes down (17). The cradle stands in the middle,
	 * so no carry crosses more than half the floor. While
	 * the top 3 loop reads the map, the entry it is on lights. On the developer's input the floor is a
	 * pixel field, one cell per code, coloured by its count from cool to hot (`heat.ts`), and the crates
	 * are sealed: one colour, nothing written on them.
	 */
	let { view }: { view: ActorView } = $props();

	const RAIL = 3;
	const m = $derived(moment(view));
	const t = $derived(view.leaving ? 1 : view.t);
	/**
	 * Reached through a merged beat (see `beat` in the kit's schedule): `view.prev` is the stage before
	 * the beat's first step. The beat plays its crates' combined change as one short move: the crane
	 * stays at its park and every crate the beat counted drops from the lane onto its stack in turn, so
	 * each one lands on screen without a carry each.
	 */
	const beat = $derived(!view.leaving && view.prev.index >= 0 && view.prev.index < view.now.index - 1);
	const w = $derived(view.size.w);
	const h = $derived(view.size.h);
	const mine = $derived(view.mine);

	const final = $derived(finalOf(view.steps, m.part, 'counts'));
	const finalPairs = $derived(entriesOf(final));
	const cols = $derived(mine ? numbers(final).length : finalPairs.length);
	const most = $derived(Math.max(1, ...(mine ? numbers(final) : finalPairs.map(([, c]) => c))));
	const keys = $derived(finalPairs.map(([k]) => k));

	/** The cradle where `number` waits, in the middle under the rail; the lane below it; the floor under that. */
	const crate = $derived({ w: Math.max(30, Math.min(54, w * 0.12)), h: Math.max(18, Math.min(26, h * 0.12)) });
	const cradle = $derived({ x: w / 2, y: RAIL + 12 + crate.h / 2 });
	const lane = $derived(cradle.y + crate.h / 2 + 12);
	/**
	 * Once counting is done (the top 3 loop, line 22 on) nothing is carried onto the floor any more:
	 * the cradle and its `number` slot leave as the input does, and the stacks take the room they kept
	 * clear, growing as the floor's box glides to its new size.
	 */
	const done = $derived(m.line < 22 ? 0 : m.was > 0 && m.was < 22 && view.prev.index === m.i - 1 && !view.leaving ? within(t, 0, 0.4) : 1);
	const top = $derived(mix(lane + 12, RAIL + 8, easeInOut(done)));
	/** The map's name sits under its tags, where no crate ever passes. */
	/**
	 * The floor is smallest while the train stands below it (the top 3 loop): the stage's own size
	 * (the slots' outer edge, plus its padding) says how small, so the crates keep one arrangement
	 * for the whole part.
	 */
	const least = $derived.by(() => {
		const all = ['input', 'train', view.actor.id].map((id) => view.place(id)).filter((r): r is NonNullable<typeof r> => !!r);
		const W = view.rect.w + 2 * PAD;
		const H = Math.max(...all.map((r) => r.y + r.h)) + PAD;
		const r = slotRects(scripts[2].slots, ['floor', 'track'], W, H).floor;
		return r ? Math.max(30, r.h - (RAIL + 8) - 15) : Infinity;
	});
	const fl = $derived(floor(cols, most, w, Math.max(30, h - top - 15), 0, 2, least));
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
	const k = $derived(view.steps.slice(0, m.i + 1).filter((s) => s.part === m.part && s.line === 16).length - 1);
	const me = $derived(view.place(view.actor.id) ?? view.rect);
	const source = $derived.by((): (Point & { s?: number; bottom?: number }) | null => {
		const r = view.place('input');
		const n = codesOf(view.now.vars.input).length;
		if (!r || !n) return null;
		const cells = inputCells(n, r);
		const p = cells.at(k);
		return { x: p.x - me.x, y: p.y - me.y, s: cells.size, bottom: cells.bottom - me.y };
	});

	/** Line 17 in three trips of one crane: over to the cradle, carrying the crate, back to its park. */
	const REACH = 0.12;
	const CARRY = 0.56;
	const BACK = 0.6;
	/** The crate `number`: drifting down into the cradle (line 16), then on the crane's hook (17). */
	const item = $derived.by((): (Point & { w: number; h: number; slip: number; hook: boolean; fade: number; inked?: number }) | null => {
		if (beat && !mine) return null;
		// On the developer's input a beat's codes arrive in the cradle as one sealed crate: it shows and
		// goes at its size, never popping in full or shrinking to a field cell in a frame.
		if (beat) return { ...cradle, w: crate.w, h: crate.h, slip: 0, hook: false, fade: Math.min(within(t, 0, 0.3), 1 - within(t, 0.6, 0.35)) };
		if (m.line === 16) {
			const from = source ?? { x: cradle.x, y: -crate.h };
			const f = within(t, 0, 0.85);
			const p = drift(from, cradle, f);
			return { ...p, w: mix((from.s ?? crate.h) * 1.12, crate.w, easeOut(f)), h: mix((from.s ?? crate.h) * 0.9, crate.h, easeOut(f)), slip: 1 - within(f, 0.55, 0.35), hook: false, fade: source ? behind(p, source) : 1, inked: within(f, 0.35, 0.3) };
		}
		if (m.line === 17) {
			const f = within(t, REACH, CARRY - REACH);
			// Once set down it is one of its column's crates, drawn there; it is not drawn twice.
			if (f >= 1 && !mine) return null;
			const p = mine ? cradle : route([cradle, { x: cradle.x, y: lane }, { x: landing.x, y: lane }, landing], f);
			return { ...p, w: mix(crate.w, fl.crateW, easeInOut(f)), h: mix(crate.h, fl.crate, easeInOut(f)), slip: 0, hook: !mine, fade: mine ? 1 - within(t, 0.3, 0.5) : 1 };
		}
		return null;
	});
	const heat = $derived(heatOf(view.steps));
	const paint = (v: number) => {
		const k = heat(v);
		return k === null ? null : HEAT_TOKENS[k];
	};
	const landed = $derived(m.line !== 17 || within(t, REACH, CARRY - REACH) >= 1);
	/** A beat's crates, by column key: the count before the beat and each new crate's drop (0 to 1). */
	const drops = $derived.by(() => {
		const out = new Map<string, { from: number; falls: number[] }>();
		if (!beat || mine) return out;
		const before = entriesOf(varsAt(view.steps, view.prev.index).counts);
		const added: [string, number][] = [];
		for (const [kk, n] of pairs) {
			const from = before.find(([x]) => x === kk)?.[1] ?? 0;
			for (let j = from; j < n; j++) added.push([kk, from]);
		}
		// Left to right, each drop 45% of the beat, the last landed by its end.
		const gap = added.length > 1 ? 0.45 / (added.length - 1) : 0;
		added.forEach(([kk, from], k) => {
			const d = out.get(kk) ?? { from, falls: [] };
			d.falls.push(within(t, 0.1 + k * gap, 0.45));
			out.set(kk, d);
		});
		return out;
	});
	const shown = (kk: string, c: number) => {
		const d = drops.get(kk);
		if (d) return d.from + d.falls.filter((f) => f >= 1).length;
		return kk === key && !landed && (was.find(([x]) => x === kk)?.[1] ?? 0) < c ? c - 1 : c;
	};

	/**
	 * The crane parks beside the cradle, out of the way of the slip coming down. On line 17 it comes
	 * over, grips the crate, carries it to its column and rides back to its park, all in the one step,
	 * so it waits at its park while the next slip drifts down.
	 */
	const park = $derived({ x: cradle.x + crate.w + 14, y: RAIL + 10 });
	const crane = $derived.by(() => {
		if (mine) return null;
		const grip = { x: cradle.x, y: cradle.y - crate.h / 2 - 3 };
		if (m.line !== 17 || beat) return { ...park, busy: 0 };
		if (t < REACH) return { ...swing(park, grip, RAIL + 10, within(t, 0, REACH)), busy: 0.4 };
		const drop = { x: landing.x, y: landing.y - fl.crate / 2 - 3 };
		if (t < CARRY && item) return { x: item.x, y: item.y - item.h / 2 - 3, busy: 1 };
		return { ...swing(drop, park, RAIL + 10, within(t, BACK, 1 - BACK)), busy: 0 };
	});

	/** The floor's crane is done once the count is; it fades as the train's crane takes over. */
	const craneLevel = $derived(m.line < 22 ? 1 : m.was > 0 && m.was < 22 && view.prev.index === m.i - 1 ? 1 - within(t, 0, 0.4) : 0);

	/** In the top 3 loop, the entry being read (line 26 on) is lit. */
	const reading = $derived(m.line >= 26 && m.line <= 34 && !mine ? String(m.vars.key ?? '') : '');
	const dress = $derived(view.entering ? within(view.t, 0, 0.6) : 1);
	const sy = $derived(view.leaving ? 1 - 0.97 * easeIn(within(view.t, 0, 0.5)) : 1);
	const fade = $derived(view.leaving ? 1 - easeOut(within(view.t, 0.6, 0.4)) : 1);
</script>

<div class="floor" style:opacity={fade * dress} style:transform="scaleY({sy})">
	{#if done < 1}
		<!-- `number`, the loop's variable, has its slot only while the count loop runs. -->
		<div class="slot" style:opacity={1 - done}>
			<span class="label before" style:left="{cradle.x - crate.w / 2 - 10}px" style:top="{cradle.y - 7}px">number</span>
			<span class="cradle" style:left="{cradle.x}px" style:top="{cradle.y}px" style:width="{crate.w + 8}px" style:height="{crate.h + 6}px"></span>
		</div>
	{/if}
	<span class="label" style:left="8px" style:top="{h - 14}px">counts<span class="type">: MutableMap&lt;Int, Int&gt;</span></span>
	{#if mine}
		<div class="field" style:left="8px" style:top="{top}px">
			<Bins values={numbers(counts)} {paint} w={w - 16} h={Math.max(10, h - top - 18)} max={10} label="counts: one cell per code, coloured by its count from cool (low) to hot (high)" />
		</div>
	{:else}
		{#each keys as kk, c (kk)}
			{@const n = pairs.find(([x]) => x === kk)?.[1] ?? 0}
			{@const s = shown(kk, n)}
			{@const tg = tag(c)}
			{#if n > 0}
				{#each { length: s } as _, j (j)}
					{@const p = slot(c, j)}
					<Box x={p.x} y={p.y} w={fl.crateW} h={fl.crate} kind="crate" text={kk} tone={toneOf(view.steps, kk)} font={fl.crate * 0.8} />
				{/each}
				<Box x={tg.x} y={tg.y} w={Math.min(fl.colW - 6, 64)} h={fl.tagH} kind="tag" text="{kk}→{Math.max(1, s)}" tone={toneOf(view.steps, kk)} opacity={s === 0 ? within(t, 0.6, 0.2) : 1} lit={kk === reading ? 1 : kk === key && m.line === 17 && landed ? glowLevel(within(t, 0.7, 0.3)) : 0} />
			{/if}
		{/each}
	{/if}
	{#each [...drops] as [kk, d] (kk)}
		{@const c = keys.indexOf(kk)}
		{#each d.falls as f, j (j)}
			{#if f > 0 && f < 1}
				<!-- A crate the beat counted, dropping from the lane onto its stack. -->
				{@const p = slot(c, d.from + j)}
				<Box x={p.x} y={mix(lane, p.y, easeIn(f))} w={fl.crateW} h={fl.crate} kind="crate" text={kk} tone={toneOf(view.steps, kk)} font={fl.crate * 0.8} opacity={within(f, 0, 0.25)} />
			{/if}
		{/each}
	{/each}
	{#if crane && craneLevel > 0}
		<div class="crane" style:opacity={craneLevel}><Hook x={crane.x} y={crane.y} rail={RAIL} {w} busy={crane.busy} /></div>
	{/if}
	{#if item}
		<div class="flying" style:opacity={item.fade}>
			{#if item.slip > 0}
				<Box x={item.x} y={item.y} w={item.w} h={item.h} kind="slip" text={mine ? '' : `"${key}"`} tone={mine ? null : toneOf(view.steps, key)} hidden={mine} inked={(item.inked ?? 1) * within(item.slip, 0.3, 0.4)} opacity={item.slip} font={item.h * 0.55} />
			{/if}
			{#if item.slip < 1}
				<Box x={item.x} y={item.y} w={item.w} h={item.h} kind="crate" text={mine ? '' : key} tone={mine ? null : toneOf(view.steps, key)} hidden={mine} inked={within(1 - item.slip, 0.3, 0.4)} opacity={1 - item.slip} font={item.h * 0.75} />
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
	/* A name that stands left of its thing, ending just before it. */
	.label.before {
		transform: translateX(-100%);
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
	.slot,
	.crane,
	.flying {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}
</style>

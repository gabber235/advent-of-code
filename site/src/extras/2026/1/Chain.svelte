<script lang="ts">
	import { easeIn, easeInOut, easeOut, glowLevel, hoist } from '#lib/replay/index.js';
	import type { ActorView } from '#lib/replay/stage/index.js';
	import Bins from './Bins.svelte';
	import Box from './Box.svelte';
	import Hook from './Hook.svelte';
	import { countFloor, RAIL, rows, stations } from './chain';
	import { along, codesOf, entriesOf, finalOf, inputCells, isList, lastOn, mix, moment, numbers, within, type Point } from './world';

	/**
	 * v1's pipeline, `input.lineSequence().map { it.toInt() }.groupingBy { it }.eachCount()`, then
	 * `.entries.sorted…`. The sequence is lazy, so each code goes through every station before the next
	 * one starts: its paper slip drifts down from the input into `lineSequence()` (line 6), slides into
	 * `map` and turns into a crate (7), slides into `groupingBy` where its key tag swings on (8), and the
	 * crane carries it onto its column of the `eachCount()` floor, whose tag counts up (9). Then each
	 * floor tag folds its crates away and rises as an entry card (10), the sort fills a new row in result
	 * order, card by card (11), and the first three are taken onto the train below (12). On the
	 * developer's input the floor and both rows are pixel fields, one cell per code, bright by count.
	 */
	let { view }: { view: ActorView } = $props();

	const m = $derived(moment(view));
	const at = $derived(m.part === 2 ? 18 : 6);
	const sortedName = $derived(m.part === 2 ? 'sortedBy { it.value }' : 'sortedByDescending { it.value }');
	const off = $derived(m.line - at);
	const counting = $derived(off >= 0 && off <= 3);
	/** The step is fresh motion (t runs) or a still state (t is 1). */
	const t = $derived(view.leaving ? 1 : view.t);
	const w = $derived(view.size.w);
	const h = $derived(view.size.h);
	const mine = $derived(view.mine);

	/** The map once counted, for a layout that never reflows. */
	const final = $derived(finalOf(view.steps, m.part, 'eachCount()'));
	const finalPairs = $derived(entriesOf(final));
	const cols = $derived(mine ? numbers(final).length : finalPairs.length);
	const most = $derived(Math.max(1, ...(mine ? numbers(final) : finalPairs.map(([, c]) => c))));
	const keys = $derived(finalPairs.map(([k]) => k));

	const st = $derived(stations(w, h));
	const fl = $derived(countFloor(w, h, cols, most));
	const rw = $derived(rows(w, h, cols, mine));

	/** How many codes have reached `lineSequence()` in this part: the code in flight is the last. */
	const k = $derived(view.steps.slice(0, m.i + 1).filter((s) => s.part === m.part && s.line === at).length - 1);
	const codes = $derived(isList(m.vars['lineSequence()']) ? (m.vars['lineSequence()'] as string[]) : []);
	const slipText = $derived(codes[k] ?? '');
	const crateText = $derived(String(m.vars['it.toInt()'] ?? ''));
	const key = $derived(String(m.vars['groupingBy { it }'] ?? m.vars['it.toInt()'] ?? ''));
	const counts = $derived(m.vars['eachCount()']);
	const pairs = $derived(entriesOf(counts));
	const was = $derived(entriesOf(m.prev['eachCount()']));

	// ---- The code in flight through the stations ----
	const me = $derived(view.place(view.actor.id) ?? view.rect);
	const source = $derived.by((): (Point & { s?: number }) | null => {
		const r = view.place('input');
		if (!r) return null;
		const n = codesOf(view.now.vars.input).length;
		if (!n) return null;
		const cells = inputCells(n, r);
		const p = cells.at(k);
		return { x: p.x - me.x, y: p.y - me.y, s: cells.size };
	});

	/** Where column `key` stands, and the crate it is getting this step (the top of its stack). */
	const column = $derived(keys.indexOf(key));
	const count = $derived(pairs.find(([k_]) => k_ === key)?.[1] ?? 0);
	const landing = $derived(column >= 0 ? fl.slot(column, Math.max(0, count - 1)) : fl.tag(0));

	const item = $derived.by(() => {
		if (!counting) return null;
		const s0 = st.at(0);
		const s1 = st.at(1);
		const s2 = st.at(2);
		const size = st.item;
		if (off === 0) {
			const from = source ?? { x: s0.x, y: -size.h };
			const f = within(t, 0, 0.9);
			// A slip of paper drifts down: across with a soft landing, down speeding up, swaying a little.
			const p = { x: mix(from.x, s0.x, easeOut(f)), y: mix(from.y, s0.y, easeIn(f)) };
			// It leaves the list at the slip's own size and grows to the station's on the way.
			const s = from.s ?? size.h;
			return { ...p, w: mix(s * 1.12, size.w, easeOut(f)), h: mix(s * 0.78, size.h, easeOut(f)), crate: 0, tag: 0, rotate: 9 * Math.sin(f * Math.PI * 2) * (1 - f), hook: false, fade: 1, inked: within(f, 0.35, 0.3) };
		}
		if (off === 1) {
			const f = easeInOut(within(t, 0, 0.8));
			return { x: mix(s0.x, s1.x, f), y: s0.y, w: size.w, h: size.h, crate: within(t, 0.3, 0.4), tag: 0, rotate: 0, hook: false, fade: 1 };
		}
		if (off === 2) {
			const f = easeInOut(within(t, 0, 0.6));
			return { x: mix(s1.x, s2.x, f), y: s1.y, w: size.w, h: size.h, crate: 1, tag: within(t, 0.45, 0.55), rotate: 0, hook: false, fade: 1 };
		}
		// Line 9: the crane comes over, grips the crate and lowers it through the lane onto its column.
		const f = easeInOut(within(t, 0.2, 0.75));
		const path = [s2, { x: s2.x, y: st.lane }, { x: landing.x, y: st.lane }, landing];
		const p = mine ? s2 : along(path, f);
		const grow = within(f, 0.75, 0.25);
		return {
			...p,
			w: mix(size.w, fl.crate * 1.6, f),
			h: mix(size.h, fl.crate, f),
			crate: 1,
			tag: 1 - grow,
			rotate: 0,
			hook: !mine,
			fade: mine ? 1 - within(t, 0.2, 0.6) : 1
		};
	});

	/** The crane's hook: resting over the last column it filled, travelling to the crate, then carrying it. */
	/**
	 * The crane's hook parks over `groupingBy`. On line 9 it lowers onto the crate and carries it to its
	 * column; it rides back to its park while the next slip drifts down (line 6), so one trip never
	 * hurries into the next.
	 */
	const crane = $derived.by(() => {
		if (mine) return null;
		const s2 = st.at(2);
		const park = { x: s2.x, y: st.top - 4 };
		const grip = { x: s2.x, y: s2.y - st.item.h / 2 - 3 };
		if (off === 3 && item) {
			if (t < 0.2) return { x: park.x, y: mix(park.y, grip.y, easeInOut(within(t, 0, 0.2))), busy: 0.4 };
			return { x: item.x, y: item.y - item.h / 2 - 3, busy: 1 - within(t, 0.9, 0.1) };
		}
		const last = lastOn(view.steps, m.i, [at + 3]);
		if (last < 0) return { ...park, busy: 0 };
		const before = view.steps.slice(0, last + 1).filter((s) => s.part === m.part && s.line === at + 2).at(-1)?.data as Record<string, unknown> | undefined;
		const kk = String(before?.['groupingBy { it }'] ?? '');
		const c = entriesOf((view.steps[last].data as Record<string, unknown>)['eachCount()']).find(([x]) => x === kk)?.[1] ?? 1;
		const p = fl.slot(Math.max(0, keys.indexOf(kk)), c - 1);
		const drop = { x: p.x, y: p.y - fl.crate / 2 - 3 };
		if (off === 0 && last === lastOn(view.steps, m.i, [at + 3]) && m.i - last <= 1) return { ...hoist(drop, park, view.prev.index === m.i - 1 ? within(t, 0, 0.9) : 1, { clear: RAIL + 8 }), busy: 0 };
		return { ...(counting && off !== 0 ? park : drop), busy: 0 };
	});
	const craneLevel = $derived(counting ? 1 : off === 4 && view.prev.index === view.now.index - 1 ? 1 - within(t, 0, 0.3) : 0);

	// ---- The floor ----
	const landed = $derived(off !== 3 || within(t, 0.2, 0.75) >= 1);
	const shown = (kk: string, c: number) => (kk === key && !landed && (was.find(([x]) => x === kk)?.[1] ?? 0) < c ? c - 1 : c);

	// ---- Ordering ----
	const ordering = $derived(off >= 4);
	const entries = $derived(isList(m.vars.entries) ? (m.vars.entries as unknown[]) : []);
	const sorted = $derived(isList(m.vars[sortedName]) ? (m.vars[sortedName] as unknown[]) : []);
	const taken = $derived(isList(m.vars['take(3)']) ? (m.vars['take(3)'] as unknown[]).length : 0);
	const fold = $derived(off === 4 ? t : 1);
	const pairText = (e: unknown) => (isList(e) ? `${e[0]}=${e[1]}` : '');
	const keyOf = (e: unknown) => (isList(e) ? String(e[0]) : '');
	/** The card the sort lays down this step, and where it comes from in `entries`. */
	const laying = $derived(off === 5 ? sorted.length - 1 : -1);
	const layFrom = $derived(laying >= 0 ? entries.findIndex((e) => keyOf(e) === keyOf(sorted[laying])) : -1);
	const inSorted = $derived(new Set(sorted.map(keyOf)));
	const lay = $derived(easeInOut(within(t, 0, 0.85)));
	/** A card the train takes this step leaves its slot as it lifts. */
	const takingNow = $derived(off === 6 && t > 0.05 ? taken : Math.max(0, taken - (off === 6 ? 1 : 0)));

	const dress = $derived(view.entering ? within(view.t, 0, 0.5) : 1);
	const off_ = $derived(view.leaving ? view.t : 0);
	const sy = $derived(view.leaving ? 1 - 0.97 * easeIn(within(off_, 0, 0.5)) : 1);
	const fade = $derived(view.leaving ? 1 - easeOut(within(off_, 0.6, 0.4)) : 1);
	const label = (full: string, short: string, room: number) => (full.length * 6.6 + 6 <= room ? full : short);
</script>

<div class="chain" style:opacity={fade * dress} style:transform="scaleY({sy})">
	{#if !ordering || (off === 4 && fold < 1)}
		<!-- The stations, the floor and its crates while the chain counts; they fade as the floor folds. -->
		<div class="count" style:opacity={off === 4 ? 1 - within(fold, 0, 0.35) : 1}>
		{#each ['lineSequence()', 'map { it.toInt() }', 'groupingBy { it }'] as name, s (name)}
			{@const x = st.mid(s)}
			<span class="station" style:left="{x - st.stW / 2}px" style:top="{st.top}px" style:width="{st.stW}px" style:height="{st.stH}px"></span>
			{#if s < 2}
				<span class="label centre" style:left="{x}px" style:top="{st.labelY}px">{label(name, ['lines', 'map'][s], st.stW + 10)}</span>
			{:else}
				<!-- Its crate leaves straight down on the right, so its name keeps to the left. -->
				<span class="label" style:left="{x - st.stW / 2 + 2}px" style:top="{st.labelY}px">{label(name, 'groupingBy', st.stW - st.item.w - 14)}</span>
			{/if}
		{/each}
		<span class="label" style:left="8px" style:top="{st.floorLabel}px">eachCount()<span class="type">: Map&lt;Int, Int&gt;</span></span>
		{#if ordering}
			<!-- The floor folds into the entry cards below. -->
		{:else if mine}
			{@const g = { w: w - 16, h: Math.max(10, h - st.floorTop - 18) }}
			<div class="field" style:left="8px" style:top="{st.floorTop}px">
				<Bins values={numbers(counts)} {most} w={g.w} h={g.h} max={10} label="eachCount(): one cell per code, bright by its count" />
			</div>
		{:else}
			{#each keys as kk, c (kk)}
				{@const n = pairs.find(([x]) => x === kk)?.[1] ?? 0}
				{@const s = shown(kk, n)}
				{@const tg = fl.tag(c)}
				{#if n > 0}
					{#each { length: s } as _, j (j)}
						{@const p = fl.slot(c, j)}
						<Box x={p.x} y={p.y} w={fl.crate * 1.6} h={fl.crate} kind="crate" text={kk} font={fl.crate * 0.8} />
					{/each}
					<!-- A new key's tag is chalked on the floor as its first crate comes down. -->
					<Box x={tg.x} y={tg.y} w={Math.min(fl.colW - 6, 64)} h={fl.tagH} kind="tag" text="{kk}→{Math.max(1, s)}" opacity={s === 0 ? within(t, 0.55, 0.2) : 1} lit={kk === key && off === 3 && landed ? glowLevel(within(t, 0.75, 0.25)) : 0} />
				{/if}
			{/each}
		{/if}
		{#if crane && craneLevel > 0}
			<div class="crane" style:opacity={craneLevel}><Hook x={crane.x} y={crane.y} rail={RAIL} {w} busy={crane.busy} /></div>
		{/if}
		{#if item}
			{@const tagged = item.tag > 0 && !ordering}
			<div class="flying" style:opacity={item.fade}>
				{#if item.crate < 1}
					<Box x={item.x} y={item.y} w={item.w} h={item.h} kind="slip" text={mine ? '' : `"${slipText}"`} hidden={mine} inked={("inked" in item ? item.inked : 1) * within(1 - item.crate, 0.5, 0.5)} opacity={1 - item.crate} rotate={item.rotate} font={item.h * 0.55} />
				{/if}
				{#if item.crate > 0}
					<Box x={item.x} y={item.y} w={item.w} h={item.h} kind="crate" text={mine ? '' : crateText} hidden={mine} inked={within(item.crate, 0.5, 0.5)} opacity={item.crate} font={item.h * 0.75} />
				{/if}
				{#if tagged}
					<!-- The key tag hangs off the crate's corner on a string, swinging on and settling. -->
					<span class="key" style:left="{item.x + item.w / 2}px" style:top="{item.y - item.h / 2}px" style:opacity={Math.min(1, item.tag * 2)} style:transform="rotate({(1 - easeOut(item.tag)) * -50 + Math.sin(item.tag * Math.PI * 3) * 8 * (1 - item.tag)}deg)">
						{#if mine}·{:else}{key}{/if}
					</span>
				{/if}
			</div>
		{/if}
		</div>
	{/if}

	{#if ordering || off === 4}
		<!-- The ordering: `entries` near the top, the sorted list near the bottom. -->
		<span class="label gutter" style:top="{rw.entriesY}px" style:opacity={fold}>entries</span>
		<span class="label gutter" style:top="{rw.sortedY}px" style:opacity={fold}>{m.part === 2 ? 'sortedBy' : 'sorted…'}</span>
		{#if mine}
			{@const eb = rw.bins(rw.entriesY)}
			{@const sb = rw.bins(rw.sortedY)}
			{@const sv = numbers(sorted)}
			<div class="field" style:left="{eb.x}px" style:top="{eb.y}px" style:opacity={fold}>
				<Bins values={entries.length ? numbers(entries) : numbers(counts)} {most} w={eb.w} h={eb.h} max={8} label="entries: one cell per entry, bright by its count" />
			</div>
			<div class="field" style:left="{sb.x}px" style:top="{sb.y}px" style:opacity={fold}>
				<Bins values={Array.from({ length: cols }, (_, i) => (i < takingNow ? 0 : (sv[i] ?? 0)))} {most} w={sb.w} h={sb.h} max={8} label="the sorted entries, filled in result order" />
			</div>
		{:else}
			{#each entries.length ? entries : finalPairs.map(([a, b]) => [a, b]) as e, c (keyOf(e))}
				{@const to = rw.entries(c)}
				{@const from = fl.tag(c)}
				{@const f = easeInOut(within(fold, 0.25, 0.75))}
				{@const gone = inSorted.has(keyOf(e)) && !(c === layFrom && lay < 0.02)}
				{#if off === 4 && fold < 1}
					<!-- The stack folds down into its tag while the tag rises to become the entry card. -->
					{@const n = pairs.find(([x]) => x === keyOf(e))?.[1] ?? 0}
					{#each { length: n } as _, j (j)}
						{@const p = fl.slot(c, j)}
						{@const z = 1 - easeIn(within(fold, j * 0.04, 0.45))}
						{#if z > 0}<Box x={p.x} y={mix(p.y, from.y, 1 - z)} w={fl.crate * 1.6 * z} h={fl.crate * z} kind="crate" text="" />{/if}
					{/each}
				{/if}
				{#if gone}
					<span class="ghost" style:left="{to.x}px" style:top="{to.y}px" style:width="{rw.cardW}px" style:height="{rw.cardH}px"></span>
				{:else}
					<Box x={mix(from.x, to.x, f)} y={mix(from.y, to.y, f)} w={mix(Math.min(fl.colW - 6, 64), rw.cardW, f)} h={mix(fl.tagH, rw.cardH, f)} kind={f > 0.5 ? 'card' : 'tag'} text={f > 0.5 ? pairText(e) : `${keyOf(e)}→${(e as number[])[1]}`} />
				{/if}
			{/each}
			{#each sorted as e, s (keyOf(e))}
				{@const to = rw.sorted(s)}
				{#if s === laying && lay < 1}
					{@const from = rw.entries(layFrom)}
					{@const p = along([from, { x: from.x, y: rw.lane }, { x: to.x, y: rw.lane }, to], lay)}
					<Box x={p.x} y={p.y} w={rw.cardW} h={rw.cardH} kind="card" text={pairText(e)} lit={0.6} />
				{:else if s < takingNow}
					<span class="ghost" style:left="{to.x}px" style:top="{to.y}px" style:width="{rw.cardW}px" style:height="{rw.cardH}px"></span>
				{:else}
					<Box x={to.x} y={to.y} w={rw.cardW} h={rw.cardH} kind="card" text={pairText(e)} dim={taken > 0 && s >= 3} />
				{/if}
			{/each}
		{/if}
	{/if}
</div>

<style>
	.chain {
		position: absolute;
		inset: 0;
		transform-origin: 50% 50%;
	}
	.station {
		position: absolute;
		box-sizing: border-box;
		border: 1px dashed var(--line);
		background: color-mix(in srgb, var(--cool-mid) 3%, transparent);
	}
	.label {
		position: absolute;
		font-family: var(--mono);
		font-size: 11px;
		line-height: 14px;
		color: var(--cool-b);
		white-space: nowrap;
	}
	.label.centre {
		transform: translateX(-50%);
	}
	.label.gutter {
		left: 8px;
		transform: translateY(-50%);
		width: 52px;
		overflow: hidden;
		text-overflow: clip;
	}
	.type {
		color: var(--dim);
	}
	.field {
		position: absolute;
	}
	.count {
		position: absolute;
		inset: 0;
	}
	.crane,
	.flying {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}
	.key {
		position: absolute;
		transform-origin: 0 0;
		padding: 1px 4px;
		margin: 2px 0 0 2px;
		font-family: var(--pixel);
		font-size: 13px;
		line-height: 1;
		color: var(--warm-a);
		border: 1px solid var(--warm-a);
		background: var(--bg);
	}
	.ghost {
		position: absolute;
		transform: translate(-50%, -50%);
		box-sizing: border-box;
		border: 1px dashed var(--line);
		opacity: 0.7;
	}
</style>

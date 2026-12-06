<script lang="ts">
	import { easeIn, easeInOut, easeOut, glowLevel, hoist } from '#lib/replay/index.js';
	import type { ActorView } from '#lib/replay/stage/index.js';
	import Bins from './Bins.svelte';
	import { heatOf, HEAT_TOKENS } from './heat';
	import Box from './Box.svelte';
	import Hook from './Hook.svelte';
	import { toneOf } from './tone';
	import { counted, countFloor, hookOver, parkOf, RAIL, rows, stations, throughLane } from './chain';
	import { behind, codesOf, drift, entriesOf, finalOf, inputCells, isList, lastOn, mix, moment, numbers, reads, route, swing, varsAt, within, type Point } from './world';

	/**
	 * v1's pipeline, `input.lineSequence().map { it.toInt() }.groupingBy { it }.eachCount()`, then
	 * `.entries.sorted…`. The sequence is lazy, so each code goes through every station before the next
	 * one starts: its paper slip drifts down from the input into `lineSequence()` (line 7), slides into
	 * `map` and turns into a crate (8), slides into `groupingBy` where its key tag swings on (9), and the
	 * crane carries it onto its column of the `eachCount()` floor, whose tag counts up (10). Then each
	 * stack folds into its tag and the tag flips over where it stands into an entry card (11), and the
	 * crane lays the sorted list in a new row, card by card in result order (12): each card goes up out of
	 * its slot, along the lane between the rows and up into its new slot. From line 13 the train's crane
	 * (the same crane, drawn by the train so it can reach down to the cars) takes over. On the
	 * developer's input the floor and both rows are pixel fields, one cell per code, bright by count.
	 */
	let { view }: { view: ActorView } = $props();

	const m = $derived(moment(view));
	const at = $derived(m.part === 2 ? 19 : 7);
	const sortedName = $derived(m.part === 2 ? 'sortedBy { it.value }' : 'sortedByDescending { it.value }');
	const off = $derived(m.line - at);
	/** Counting runs from the first line read; the part's first step only takes the input. */
	const counting = $derived(off >= 0 && off <= 3 && (off !== 0 || (!!view.steps[m.i] && reads(view.steps[m.i], [at]))));
	/** The step is fresh motion (t runs) or a still state (t is 1). */
	const t = $derived(view.leaving ? 1 : view.t);
	const fresh = $derived(view.prev.index === view.now.index - 1);
	/**
	 * Counting reached through a merged beat (see `beat` in the kit's schedule): `view.prev` is the stage
	 * before the beat's first step. The beat plays its codes' combined change as one short move: the
	 * crane rides once from where it rested to the stack it sets the beat's last crate on, and every
	 * crate the beat counted drops from the lane onto its stack in turn, so each one lands on screen
	 * without a trip through the stations each.
	 */
	const beat = $derived(!view.leaving && counting && view.prev.index >= 0 && view.prev.index < view.now.index - 1);
	const w = $derived(view.size.w);
	const h = $derived(view.size.h);
	const mine = $derived(view.mine);

	/** The map once counted, for a layout that never reflows. */
	const final = $derived(finalOf(view.steps, m.part, 'eachCount()'));
	const shape = $derived(counted(final, mine));
	const finalPairs = $derived(shape.pairs);
	const cols = $derived(shape.cols);
	const most = $derived(shape.most);
	const keys = $derived(shape.keys);

	const st = $derived(stations(w, h));
	const fl = $derived(countFloor(w, h, cols, most));
	const rw = $derived(rows(w, h, cols, most, mine));
	const park = $derived(parkOf(w));

	/** How many codes have reached `lineSequence()` in this part: the code in flight is the last. */
	const k = $derived(view.steps.slice(0, m.i + 1).filter((s) => s.part === m.part && reads(s, [at])).length - 1);
	const codes = $derived(isList(m.vars['lineSequence()']) ? (m.vars['lineSequence()'] as string[]) : []);
	const slipText = $derived(codes[k] ?? '');
	const crateText = $derived(String(m.vars['it.toInt()'] ?? ''));
	const key = $derived(String(m.vars['groupingBy { it }'] ?? m.vars['it.toInt()'] ?? ''));
	const counts = $derived(m.vars['eachCount()']);
	/** On the developer's input a count is a colour, cool to hot (`heat.ts`); an empty slot has none. */
	const heat = $derived(heatOf(view.steps));
	const paint = (v: number) => {
		const k = heat(v);
		return k === null ? null : HEAT_TOKENS[k];
	};
	const pairs = $derived(entriesOf(counts));
	const was = $derived(entriesOf(m.prev['eachCount()']));

	// ---- The code in flight through the stations ----
	const me = $derived(view.place(view.actor.id) ?? view.rect);
	const source = $derived.by((): (Point & { s?: number; bottom?: number }) | null => {
		const r = view.place('input');
		if (!r) return null;
		const n = codesOf(view.now.vars.input).length;
		if (!n) return null;
		const cells = inputCells(n, r);
		const p = cells.at(k);
		return { x: p.x - me.x, y: p.y - me.y, s: cells.size, bottom: cells.bottom - me.y };
	});

	/** Where column `key` stands, and the crate it is getting this step (the top of its stack). */
	const column = $derived(keys.indexOf(key));
	const count = $derived(pairs.find(([k_]) => k_ === key)?.[1] ?? 0);
	const landing = $derived(column >= 0 ? fl.slot(column, Math.max(0, count - 1)) : fl.tag(0));

	const item = $derived.by(() => {
		if (!counting || beat) return null;
		const s0 = st.at(0);
		const s1 = st.at(1);
		const s2 = st.at(2);
		const size = st.item;
		if (off === 0) {
			const from = source ?? { x: s0.x, y: -size.h };
			const f = within(t, 0, 0.9);
			// A slip of paper drifts down: across with a soft landing, down speeding up, swaying a little.
			const p = drift(from, s0, f);
			// It leaves the list at the slip's own size and grows to the station's on the way.
			const s = from.s ?? size.h;
			return { ...p, w: mix(s * 1.12, size.w, easeOut(f)), h: mix(s * 0.9, size.h, easeOut(f)), crate: 0, tag: 0, rotate: 9 * Math.sin(f * Math.PI * 2) * (1 - f), hook: false, fade: source ? behind(p, source) : 1, inked: within(f, 0.35, 0.3) };
		}
		if (off === 1) {
			const f = easeInOut(within(t, 0, 0.8));
			return { x: mix(s0.x, s1.x, f), y: s0.y, w: size.w, h: size.h, crate: within(t, 0.3, 0.4), tag: 0, rotate: 0, hook: false, fade: 1 };
		}
		if (off === 2) {
			const f = easeInOut(within(t, 0, 0.6));
			return { x: mix(s1.x, s2.x, f), y: s1.y, w: size.w, h: size.h, crate: 1, tag: within(t, 0.45, 0.55), rotate: 0, hook: false, fade: 1 };
		}
		// Line 10: the crane comes over, grips the crate and lowers it through the lane onto its column.
		const f = within(t, 0.2, 0.75);
		// Once set down it is one of its stack's crates, drawn by the floor.
		if (f >= 1 && !mine) return null;
		const path = [s2, { x: s2.x, y: st.lane }, { x: landing.x, y: st.lane }, landing];
		const p = mine ? s2 : route(path, f);
		const grow = within(f, 0.75, 0.25);
		return {
			...p,
			w: mix(size.w, fl.crateW, easeInOut(f)),
			h: mix(size.h, fl.crate, easeInOut(f)),
			crate: 1,
			tag: 1 - grow,
			rotate: 0,
			hook: !mine,
			fade: mine ? 1 - within(t, 0.2, 0.6) : 1
		};
	});

	/** Where the hook rested after the last line 10 before step `i` of this part: over the crate it set down. */
	const lastDrop = (i: number): Point | null => {
		const last = lastOn(view.steps, i, [at + 3]);
		if (last < 0) return null;
		const before = view.steps.slice(0, last + 1).filter((s) => s.part === m.part && s.line === at + 2).at(-1)?.data as Record<string, unknown> | undefined;
		const kk = String(before?.['groupingBy { it }'] ?? '');
		const c = entriesOf((view.steps[last].data as Record<string, unknown>)['eachCount()']).find(([x]) => x === kk)?.[1] ?? 1;
		const p = fl.slot(Math.max(0, keys.indexOf(kk)), c - 1);
		return { x: p.x, y: p.y - fl.crate / 2 - 3 };
	};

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
	/** The step's carry: the hook goes over to the card (to 0.3), then carries it (to 0.9). */
	const REACH = 0.35;
	const CARRY = 0.92;
	const lay = $derived(laying >= 0 && fresh ? within(t, REACH, CARRY - REACH) : 1);
	/** The step of this part that laid each key in the sorted row, so its slot in `entries` shows a ghost for a moment. */
	const laidAt = $derived.by(() => {
		const out = new Map<string, number>();
		const part = m.part;
		view.steps.forEach((s, i) => {
			if (s.part !== part || s.line !== at + 5) return;
			const list = (s.data as Record<string, unknown>)[sortedName];
			if (isList(list) && list.length) out.set(keyOf(list.at(-1)), i);
		});
		return out;
	});
	/** A card the train takes this step leaves its slot as the train's crane lifts it. */
	const takingNow = $derived(off === 6 ? (fresh && t < REACH ? taken - 1 : taken) : taken);
	/** The steps of this part on line 13: the `k`th takes card `k`. */
	const takeSteps = $derived(view.steps.flatMap((s, i) => (s.part === m.part && s.line === at + 6 ? [i] : [])));
	/** The dashed trace a taken card leaves in its slot: there while it goes, fading over the next step, then gone. */
	const slotGhost = (s: number) => {
		const when = takeSteps[s];
		if (when === undefined || when > m.i) return 0;
		if (when === m.i) return 0.7;
		return when === m.i - 1 && fresh ? 0.7 * (1 - within(t, 0, REACH)) : 0;
	};

	/**
	 * The crane while the chain is on stage, in this box: carrying a crate (line 10), riding to its park
	 * at the top right while the floor folds (11), then laying each sorted card (12). From line 13 on the
	 * train draws it.
	 */
	const crane = $derived.by((): { x: number; y: number; busy: number } | null => {
		if (off >= 6 || off < 0) return null;
		const s2 = st.at(2);
		const countPark = mine ? park : { x: s2.x, y: st.top - 4 };
		if (counting) {
			if (mine) return { ...park, busy: 0 };
			if (beat) {
				const before = view.steps[view.prev.index];
				const from = before?.part === m.part && before.line === at + 3 ? (lastDrop(view.prev.index) ?? countPark) : countPark;
				const to = off === 3 ? (lastDrop(m.i) ?? countPark) : countPark;
				if (Math.hypot(to.x - from.x, to.y - from.y) < 1) return { ...to, busy: 0 };
				return { ...hoist(from, to, easeInOut(within(t, 0, 0.8)), { clear: RAIL + 8 }), busy: 0 };
			}
			const grip = { x: s2.x, y: s2.y - st.item.h / 2 - 3 };
			if (off === 3 && item) {
				if (t < 0.2) return { x: countPark.x, y: mix(countPark.y, grip.y, easeInOut(within(t, 0, 0.2))), busy: 0.4 };
				return { x: item.x, y: item.y - item.h / 2 - 3, busy: 1 - within(t, 0.9, 0.1) };
			}
			const drop = lastDrop(m.i);
			if (!drop) return { ...countPark, busy: 0 };
			if (off === 3) return { ...drop, busy: fresh ? 1 - within(t, 0.75, 0.25) : 0 };
			// After setting a crate down it rides back to its park while the next slip drifts down.
			// The ride spans the next code's first two steps (lines 7 and 8), which run quickly, so it never darts.
			const since = m.i - lastOn(view.steps, m.i, [at + 3]);
			if ((off === 0 && since === 1) || (off === 1 && since === 2)) {
				const k = (off === 0 ? 0 : 0.5) + 0.5 * (fresh ? within(t, 0, 0.95) : 1);
				return { ...hoist(drop, countPark, k, { clear: RAIL + 8 }), busy: 0 };
			}
			return { ...(off !== 0 ? countPark : drop), busy: 0 };
		}
		// The part's first step, before any line is read: the crane waits at its park over `groupingBy`.
		if (off === 0) return { ...countPark, busy: 0 };
		if (off === 4) {
			const from = mine ? park : (lastDrop(m.i) ?? countPark);
			return { ...hoist(from, park, fresh ? within(t, 0, 0.8) : 1, { clear: RAIL + 8 }), busy: 0 };
		}
		// Line 12: over to the card in `entries`, then up out of its slot, along the lane, up into its slot.
		if (mine || laying < 0 || layFrom < 0) return { ...park, busy: 0 };
		const rest = laying === 0 ? park : hookOver(rw.sorted(laying - 1), rw.cardH);
		const card = cardAt();
		if (!fresh || t >= REACH) return card ? { x: card.x, y: card.y - card.h / 2 - 3, busy: card.f >= 1 ? 1 - within(t, CARRY, 1 - CARRY) : 1 } : { ...hookOver(rw.sorted(laying), rw.cardH), busy: 0 };
		const grip = hookOver(rw.entries(layFrom), rw.entryH);
		return { ...swing(rest, grip, RAIL + 10, within(t, 0, REACH)), busy: 0.4 };
	});

	/** The card being laid this step (line 12), with its place and size along its carry. */
	function cardAt() {
		if (laying < 0 || layFrom < 0) return null;
		const from = rw.entries(layFrom);
		const to = rw.sorted(laying);
		const f = lay;
		const p = route(throughLane(from, to, rw.lane), f);
		return { ...p, w: mix(rw.entryW, rw.cardW, easeInOut(f)), h: mix(rw.entryH, rw.cardH, easeInOut(f)), f };
	}
	const card = $derived(cardAt());

	const craneLevel = $derived(view.entering ? within(view.t, 0, 0.5) : 1);

	// ---- The floor ----
	const landed = $derived(off !== 3 || within(t, 0.2, 0.75) >= 1);
	/** A beat's crates, by column key: the count before the beat and each new crate's drop (0 to 1), left to right. */
	const drops = $derived.by(() => {
		const out = new Map<string, { from: number; falls: number[] }>();
		if (!beat || mine) return out;
		const before = entriesOf(varsAt(view.steps, view.prev.index)['eachCount()']);
		const added: [string, number][] = [];
		for (const [kk, n] of pairs) {
			const from = before.find(([x]) => x === kk)?.[1] ?? 0;
			for (let j = from; j < n; j++) added.push([kk, from]);
		}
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

	/** The entry card of key `kk`: still in `entries`, a ghost of where it stood for a moment after the sort took it, or gone. */
	const entryState = (kk: string): { ghost: number } | null => {
		const when = laidAt.get(kk);
		if (when === undefined || when > m.i) return null;
		if (when === m.i) return laying >= 0 && keyOf(sorted[laying]) === kk && lay <= 0 ? null : { ghost: 0.7 };
		if (when === m.i - 1 && fresh) return { ghost: 0.7 * (1 - within(t, 0, REACH)) };
		return { ghost: 0 };
	};
	/** `entries` is done with once the list is sorted: its name fades as the train takes the first card. */
	const entriesName = $derived(off === 4 ? within(fold, 0.5, 0.5) : off === 5 ? 1 : off === 6 && taken === 1 && fresh ? 1 - within(t, 0, REACH) : 0);

	const dress = $derived(view.entering ? within(view.t, 0, 0.5) : 1);
	const off_ = $derived(view.leaving ? view.t : 0);
	const sy = $derived(view.leaving ? 1 - 0.97 * easeIn(within(off_, 0, 0.5)) : 1);
	const fade = $derived(view.leaving ? 1 - easeOut(within(off_, 0.6, 0.4)) : 1);
	const label = (full: string, short: string, room: number) => (full.length * 6.6 + 6 <= room ? full : short);
	const tagW = $derived(Math.min(fl.colW - 6, 64));
</script>

<div class="chain" style:opacity={fade * dress} style:transform="scaleY({sy})">
	{#if !ordering || (off === 4 && fold < 1)}
		<!-- The stations and the crates while the chain counts; they fade as the floor folds. -->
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
			{#if mine && !ordering}
				{@const g = { w: w - 16, h: Math.max(10, h - st.floorTop - 18) }}
				<div class="field" style:left="8px" style:top="{st.floorTop}px">
					<Bins values={numbers(counts)} {paint} w={g.w} h={g.h} max={10} label="eachCount(): one cell per code, coloured by its count from cool (low) to hot (high)" />
				</div>
			{/if}
			{#if item}
				{@const tagged = item.tag > 0 && !ordering}
				<div class="flying" style:opacity={item.fade}>
					{#if item.crate < 1}
						<Box x={item.x} y={item.y} w={item.w} h={item.h} kind="slip" text={mine ? '' : `"${slipText}"`} tone={mine ? null : toneOf(view.steps, slipText)} hidden={mine} inked={('inked' in item ? item.inked : 1) * within(1 - item.crate, 0.3, 0.4)} opacity={1 - item.crate} rotate={item.rotate} font={item.h * 0.55} />
					{/if}
					{#if item.crate > 0}
						<Box x={item.x} y={item.y} w={item.w} h={item.h} kind="crate" text={mine ? '' : crateText} tone={mine ? null : toneOf(view.steps, crateText)} hidden={mine} inked={within(item.crate, 0.3, 0.4)} opacity={item.crate} font={item.h * 0.75} />
					{/if}
					{#if tagged}
						<!-- The key tag hangs off the crate's corner on a string, swinging on and settling. -->
						<span class="key" style:--tone={mine ? null : toneOf(view.steps, key)} style:left="{item.x - item.w / 2}px" style:top="{item.y - item.h / 2}px" style:opacity={Math.min(1, item.tag * 2)} style:transform="translateX(-100%) rotate({(1 - easeOut(item.tag)) * 50 - Math.sin(item.tag * Math.PI * 3) * 8 * (1 - item.tag)}deg)">
							{#if mine}<span class="sealed"></span>{:else}{key}{/if}
						</span>
					{/if}
				</div>
			{/if}
		</div>
	{/if}

	{#each [...drops] as [kk, d] (kk)}
		{@const c = keys.indexOf(kk)}
		{#each d.falls as f, j (j)}
			{#if f > 0 && f < 1}
				<!-- A crate the beat counted, dropping from the lane onto its stack. -->
				{@const p = fl.slot(c, d.from + j)}
				<Box x={p.x} y={mix(st.lane, p.y, easeIn(f))} w={fl.crateW} h={fl.crate} kind="crate" text={kk} tone={toneOf(view.steps, kk)} font={fl.crate * 0.8} opacity={within(f, 0, 0.25)} />
			{/if}
		{/each}
	{/each}
	<!-- The map's name under its row: `eachCount()` while it counts, `entries` once its tags flip into entry cards. -->
	{#if !mine || !ordering}
		<span class="label" style:left="8px" style:top="{st.floorLabel}px" style:opacity={off === 4 ? 1 - within(fold, 0, 0.5) : ordering ? 0 : 1}>eachCount()<span class="type">: Map&lt;Int, Int&gt;</span></span>
	{/if}
	{#if !mine && ordering && entriesName > 0}
		<span class="label" style:left="8px" style:top="{st.floorLabel}px" style:opacity={entriesName}>entries<span class="type">: Set&lt;Entry&gt;</span></span>
	{/if}

	{#if !mine && (!ordering || off <= 5 || (off === 6 && taken === 1 && fresh))}
		<!-- The floor: stacks of crates on their tags; from line 11 each tag flips over into an entry card where it stands. -->
		{#each keys as kk, c (kk)}
			{@const n = pairs.find(([x]) => x === kk)?.[1] ?? 0}
			{@const s = ordering ? n : shown(kk, n)}
			{@const tg = fl.tag(c)}
			{#if n > 0}
				{#if !ordering || (off === 4 && fold < 1)}
					{#each { length: s } as _, j (j)}
						{@const p = fl.slot(c, j)}
						{@const z = off === 4 ? 1 - easeIn(within(fold, j * 0.04, 0.45)) : 1}
						{#if z > 0}<Box x={p.x} y={mix(p.y, tg.y, 1 - z)} w={fl.crateW * z} h={fl.crate * z} kind="crate" text={z > 0.7 ? kk : ''} tone={toneOf(view.steps, kk)} font={fl.crate * 0.8} />{/if}
					{/each}
				{/if}
				{@const state = ordering ? entryState(kk) : null}
				{#if state}
					{#if state.ghost > 0}<span class="ghost" style:left="{tg.x}px" style:top="{tg.y}px" style:width="{tagW}px" style:height="{fl.tagH}px" style:opacity={state.ghost}></span>{/if}
				{:else}
					<!-- The tag turns over on its long axis: its count side `57→6` goes edge on, its entry side `57=6` comes round. -->
					{@const flip = off === 4 ? easeInOut(within(fold, 0.4, 0.5)) : ordering ? 1 : 0}
					<Box
						x={tg.x}
						y={tg.y}
						w={tagW}
						h={fl.tagH * Math.max(0.08, Math.abs(Math.cos(Math.PI * flip)))}
						kind={flip > 0.5 ? 'card' : 'tag'}
						tone={toneOf(view.steps, kk)}
						text={flip > 0.5 ? `${kk}=${n}` : `${kk}→${Math.max(1, s)}`}
						opacity={!ordering && s === 0 ? within(t, 0.55, 0.2) : 1}
						lit={kk === key && off === 3 && landed ? glowLevel(within(t, 0.75, 0.25)) : 0}
					/>
				{/if}
			{/if}
		{/each}
	{/if}

	{#if ordering}
		<!-- The sorted list: a new row near the top, named in the gutter. -->
		<span class="label gutter" style:top="{rw.sortedY}px" style:opacity={off === 4 ? within(fold, 0.5, 0.5) : 1}>{m.part === 2 ? 'sortedBy' : 'sorted…'}</span>
		{#if mine}
			{@const eb = rw.bins!(rw.entriesY)}
			{@const sb = rw.bins!(rw.sortedY)}
			{@const sv = numbers(sorted)}
			<span class="label gutter" style:top="{rw.entriesY}px" style:opacity={fold}>entries</span>
			<div class="field" style:left="{eb.x}px" style:top="{eb.y}px" style:opacity={fold}>
				<Bins values={entries.length ? numbers(entries) : numbers(counts)} {paint} w={eb.w} h={eb.h} max={8} label="entries: one cell per entry, coloured by its count from cool to hot" />
			</div>
			<div class="field" style:left="{sb.x}px" style:top="{sb.y}px" style:opacity={fold}>
				<Bins values={Array.from({ length: cols }, (_, i) => (i < takingNow ? 0 : (sv[i] ?? 0)))} {paint} w={sb.w} h={sb.h} max={8} label="the sorted entries, filled in result order, coloured by count" />
			</div>
		{:else}
			{#each sorted as e, s (keyOf(e))}
				{@const to = rw.sorted(s)}
				{#if s === laying && card && lay < 1}
					{#if lay > 0}<Box x={card.x} y={card.y} w={card.w} h={card.h} kind="card" text={pairText(e)} tone={toneOf(view.steps, keyOf(e))} lit={0.6} />{/if}
				{:else if s < takingNow}
					{#if slotGhost(s) > 0}<span class="ghost" style:left="{to.x}px" style:top="{to.y}px" style:width="{rw.cardW}px" style:height="{rw.cardH}px" style:opacity={slotGhost(s)}></span>{/if}
				{:else if !(off === 6 && s === taken - 1)}
					<Box x={to.x} y={to.y} w={rw.cardW} h={rw.cardH} kind="card" text={pairText(e)} tone={toneOf(view.steps, keyOf(e))} dim={taken > 0 && s >= 3} />
				{:else}
					<!-- The train's crane holds this card now; it draws it. -->
					<span class="ghost" style:left="{to.x}px" style:top="{to.y}px" style:width="{rw.cardW}px" style:height="{rw.cardH}px"></span>
				{/if}
			{/each}
		{/if}
	{/if}

	{#if crane}
		<div class="crane" style:opacity={craneLevel}><Hook x={crane.x} y={crane.y} rail={RAIL} {w} busy={crane.busy} /></div>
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
		transform-origin: 100% 0;
		padding: 1px 4px;
		margin: 2px 0 0 -2px;
		font-family: var(--pixel);
		font-size: 13px;
		line-height: 1;
		/* The key is the code itself: it takes the code's colour. */
		color: var(--tone, var(--cool-b));
		border: 1px solid var(--tone, var(--cool-b));
		background: var(--bg);
	}
	/* A key on the developer's input: sealed, one colour, nothing written on it. */
	.key .sealed {
		display: block;
		width: 9px;
		height: 9px;
		background: color-mix(in srgb, var(--cool-b) 58%, var(--bg));
	}
	.ghost {
		position: absolute;
		transform: translate(-50%, -50%);
		box-sizing: border-box;
		border: 1px dashed var(--line);
		opacity: 0.7;
	}
</style>

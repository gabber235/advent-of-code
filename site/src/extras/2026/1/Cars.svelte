<script lang="ts">
	import { easeIn, easeInOut, easeOut, glowLevel, hoist } from '#lib/replay/index.js';
	import type { ActorView } from '#lib/replay/stage/index.js';
	import Bins from './Bins.svelte';
	import { heatOf, HEAT_TOKENS, SEALED_TOKEN } from './heat';
	import Box from './Box.svelte';
	import Hook from './Hook.svelte';
	import Name from './Name.svelte';
	import { cars, field } from './cars';
	import { pickLight, toneOf } from './tone';
	import { behind, codesOf, drift, inputCells, mix, moment, num, spread, swing, varsAt, within, type Point } from './world';

	/**
	 * v3's `targets` and `targetCounts`, two arrays as long as the input, as one long train folded onto
	 * rows: car `c` carries `targets[c]` over `targetCounts[c]`. Each number's slip drifts down from the
	 * input onto the crane's hook (line 17); the lamp on the decks walks car by car (18), lighting each
	 * plate it reads (19) and what each test gave (20, 25). An empty car gets the number stencilled on and
	 * a count of 1 (21, 22); the car holding it counts up (26), and then the deep blue `j` mark walks back (27)
	 * comparing neighbours (28 to 30) while the crane's spreader lifts both plates of a pair and turns
	 * them a half turn, so they pass in two lanes, the back one dimmed (31, 32). On the developer's input
	 * the arrays are two pixel fields, `targets` sealed where a car holds a code, `targetCounts` coloured
	 * by count from cool to hot (`heat.ts`); a warm frame marks the car `i` reads, a deep blue one the
	 * car `j` compares; nothing is written on anything. From the
	 * first product step of a return the engine draws the crane, so it can reach down into its plate.
	 */
	let { view }: { view: ActorView } = $props();

	const m = $derived(moment(view));
	const t = $derived(view.leaving ? 1 : view.t);
	const w = $derived(view.size.w);
	const h = $derived(view.size.h);
	const mine = $derived(view.mine);
	const o = $derived(m.part === 2 ? 36 : 0);
	/** The line as in part 1, so one set of rules serves both parts (part 2's are 36 lines down). */
	const line = $derived(m.line - o);
	const ret = $derived(m.part === 2 ? m.line >= 75 : m.line >= 39);

	const n = $derived(num(m.vars.lines) ?? 0);
	const g = $derived(cars(w, h, n));
	const list = (v: unknown): (number | null)[] => (Array.isArray(v) && v.every((x) => typeof x === 'number' || x === null) ? (v as (number | null)[]) : []);
	const targets = $derived(list(m.vars.targets));
	const counts = $derived(mine ? spread(m.vars.targetCounts) : list(m.vars.targetCounts));
	const prevTargets = $derived(list(m.prev.targets));
	const prevCounts = $derived(mine ? spread(m.prev.targetCounts) : list(m.prev.targetCounts));
	const built = $derived(m.vars.targets !== undefined);
	const i = $derived(num(m.vars.i));
	const j = $derived(num(m.vars.j));
	const prevI = $derived(num(m.prev.i));
	const prevJ = $derived(num(m.prev.j));
	const fresh = $derived(view.prev.index === view.now.index - 1 && !view.leaving);
	const prevLine = $derived(view.steps[m.i - 1]?.part === m.part ? view.steps[m.i - 1].line : 0);

	const at = (c: number, row: 'targets' | 'targetCounts' = 'targets') => g.at(c, row);
	/** Line 13 rolls the cars in from the right, a heavy train starting slowly and braking to rest. */
	const rollIn = $derived(line === 13 && !ret && fresh ? 1 - easeInOut(t) : 0);

	// ---- Plates that change this step ----
	const pressOf = (row: 'targets' | 'targetCounts', c: number) => {
		if (!fresh) return null;
		const now = row === 'targets' ? targets : counts;
		const before = row === 'targets' ? prevTargets : prevCounts;
		if (line === 14 && row === 'targetCounts' && !ret) return { old: '', k: within(t, Math.min(0.5, c * 0.025), 0.45) };
		if (!before.length || before[c] === now[c] || line === 31 || line === 32) return null;
		const start = line === 21 ? 0.62 : 0.15;
		return { old: before[c] === null ? '' : String(before[c]), k: within(t, start, 1 - start) };
	};

	/** Lines 31 and 32 swap the plates of cars `j - 1` and `j`: they turn a half turn around their middle. */
	const swap = $derived(!mine && j !== null && (line === 31 || line === 32) && !ret ? { row: line === 31 ? ('targets' as const) : ('targetCounts' as const), a: j - 1, b: j, k: fresh ? easeInOut(within(t, 0.05, 0.85)) : 1 } : null);
	const swapPos = (c: number, row: 'targets' | 'targetCounts') => {
		if (!swap || swap.row !== row || (c !== swap.a && c !== swap.b)) return null;
		const left = at(swap.a, row);
		const right = at(swap.b, row);
		const mid = { x: (left.x + right.x) / 2, y: (left.y + right.y) / 2 };
		const r = (right.x - left.x) / 2;
		// Now car `a` holds what came from `b`: it starts on the right and turns over the top to the left.
		const fromRight = c === swap.a;
		const th = Math.PI * swap.k;
		const sx = fromRight ? Math.cos(th) : -Math.cos(th);
		const sy = fromRight ? -Math.sin(th) : Math.sin(th);
		return { x: mid.x + r * sx, y: mid.y + sy * g.pH * 0.95, back: !fromRight && swap.k > 0 && swap.k < 1 };
	};

	// ---- The crane and `number` ----
	const me = $derived(view.place(view.actor.id) ?? view.rect);
	const reads = $derived(view.steps.slice(0, m.i + 1).filter((s) => s.part === m.part && s.line === 17 + o).length);
	const number = $derived(m.vars.number);
	const source = $derived.by((): (Point & { s?: number; bottom?: number }) | null => {
		const r = view.place('input');
		const codes = codesOf(view.now.vars.input).length;
		if (!r || !codes) return null;
		const cells = inputCells(codes, r);
		const p = cells.at(reads - 1);
		return { x: p.x - me.x, y: p.y - me.y, s: cells.size, bottom: cells.bottom - me.y };
	});
	/** Where `number` is: falling onto the hook (17), on it while the lamp scans, carried to its car (21). */
	const load = $derived.by((): (Point & { w?: number; h?: number; slip: number; fade: number; inked?: number }) | null => {
		if (ret || !built || reads === 0) return null;
		const hold = g.hold;
		if (line === 17) {
			const from = source ?? { x: hold.x, y: -g.cH };
			const f = fresh ? within(t, 0, 0.95) : 1;
			const p = drift(from, hold, f);
			return { ...p, w: mix((from.s ?? g.cH) * 1.12, Math.max(g.carW, 34), easeOut(f)), h: mix((from.s ?? g.cH) * 0.9, g.cH, easeOut(f)), slip: 1 - within(f, 0.55, 0.35), fade: source ? behind(p, source) : 1, inked: within(f, 0.35, 0.3) };
		}
		if (line === 21 && i !== null) {
			const f = fresh ? easeInOut(within(t, 0.15, 0.47)) : 1;
			const p = mine ? hold : hoist(hold, at(i), f, { clear: g.lane });
			return { ...p, slip: 0, fade: mine ? 1 - within(t, 0.2, 0.4) : 1 - within(t, 0.6, 0.1) };
		}
		if (line === 26) return { ...hold, slip: 0, fade: fresh ? 1 - within(t, 0, 0.4) : 0 };
		if ((line >= 18 && line <= 20) || line === 25) return { ...hold, slip: 0, fade: 1 };
		return null;
	});
	/** From the first product step of a return on, the engine holds the crane. */
	const engineHasCrane = $derived(ret && view.steps.slice(0, m.i + 1).some((s) => s.part === m.part && (s.line === 41 || s.line === 79)));
	const rest = $derived({ x: g.hold.x, y: g.hold.y - g.cH / 2 - 3 });
	const crane = $derived.by(() => {
		if (!built || engineHasCrane) return null;
		if (mine || ret) return { ...rest, busy: 0 };
		// After stencilling a number onto its car the hook stays there, and rides back to the left end
		// while the next slip drifts down (line 17), before the slip lands on it.
		const stencilled = view.steps[m.i - (line === 17 ? 1 : 0)];
		if (stencilled && stencilled.line === 22 + o && (line === 22 || line === 17)) {
			const c = num(varsAt(view.steps, m.i - (line === 17 ? 1 : 0)).i) ?? 0;
			const p = at(c);
			const over = { x: p.x, y: p.y - g.pH / 2 - 3 };
			if (line === 22) return { ...over, busy: 0 };
			return { ...swing(over, rest, g.rail + 8, fresh ? within(t, 0, 0.5) : 1), busy: 0 };
		}
		if (line === 21 && load) return { x: load.x, y: load.y - g.cH / 2 - 3, busy: 1 };
		if (load && line !== 17 && load.fade > 0) return { x: load.x, y: load.y - g.cH / 2 - 3, busy: 0.3 };
		if (swap) {
			const left = at(swap.a, swap.row);
			const right = at(swap.b, swap.row);
			const mid = (left.x + right.x) / 2;
			const lift = Math.sin(Math.PI * swap.k) * 4;
			return { x: mid, y: g.row(g.rowOf(swap.b)).jY - 4 - lift, busy: 1, spread: right.x - left.x };
		}
		return { ...rest, busy: 0 };
	});

	// ---- Marks: the lamp of i, the deep blue mark of j, what a test gave ----
	const scanning = (ln: number, r: boolean, part: number) => (!r ? ln - (part === 2 ? 36 : 0) >= 18 && ln - (part === 2 ? 36 : 0) <= 32 : part === 1 ? ln >= 40 && ln <= 41 : ln >= 76 && ln <= 77);
	const scanNow = $derived(scanning(m.line, ret, m.part));
	const fl = $derived(mine ? field(w, h, n) : null);
	/** On the developer's input a car holding a code is sealed, its count a colour from cool to hot (`heat.ts`); an empty car has none. */
	const heat = $derived(heatOf(view.steps));
	const paintCount = (v: number) => {
		const k = heat(v);
		return k === null ? null : HEAT_TOKENS[k];
	};
	const paintCode = (v: number) => (v > 0 ? SEALED_TOKEN : null);
	const markAt = (c: number) => (fl ? fl.at(c, 'targets') : { x: at(c).x, y: g.row(g.rowOf(c)).deck });
	const lamp = $derived.by(() => {
		if (i === null) return null;
		// The lamp of a scan that just ended stays a moment and goes out, never popping off.
		if (!scanNow) return prevI !== null && fresh && scanning(prevLine, ret, m.part) ? { ...markAt(prevI), on: 1 - within(t, 0, 0.35) } : null;
		const to = markAt(i);
		const moves = (line === 18 && !ret) || m.line === 40 || m.line === 76;
		if (!fresh || !moves) return { ...to, on: 1 };
		// A new number's scan starts again at car 0; the lamp comes on there and glides to where it stops.
		const anew = prevLine === 17 + o || prevI === null;
		const start = anew ? 0 : prevI!;
		if (start === i) return { ...to, on: anew ? within(t, 0, 0.3) : 1 };
		const from = markAt(start);
		const k = anew ? within(t, 0.25, 0.75) : t;
		return { x: mix(from.x, to.x, easeInOut(k)), y: mix(from.y, to.y, easeInOut(k)), on: anew ? within(t, 0, 0.25) : 1 };
	});
	const bubbling = (ln: number, r: boolean, part: number) => {
		const l = ln - (part === 2 ? 36 : 0);
		return (!r && l >= 27 && l <= 32) || (r && (ln === 78 || ln === 79));
	};
	const jAt = (c: number) => (fl ? fl.at(c, 'targetCounts') : { x: at(c).x, y: g.row(g.rowOf(c)).jY });
	const jMark = $derived.by(() => {
		if (j === null) return null;
		if (!bubbling(m.line, ret, m.part)) return prevJ !== null && fresh && bubbling(prevLine, ret, m.part) ? { ...jAt(prevJ), on: 1 - within(t, 0, 0.35) } : null;
		const to = jAt(j);
		// A return's pick lifts the code off car `j`: the mark steps aside (fades) so it never sits on the
		// lifted code, and lights again as it walks back to the next pick.
		if (ret && m.line === 79) return { ...to, on: fresh ? 1 - within(t, 0, 0.2) : 0 };
		if (ret && m.line === 78 && prevLine === 79 && fresh) return { ...to, on: within(t, 0, 0.3) };
		// It walks one car on within a bubble; a new bubble's mark lights where it starts, never sliding
		// over from where the last number's bubble ended.
		const going = bubbling(prevLine, ret, m.part);
		const moving = fresh && going && prevJ !== null && prevJ !== j && (line === 27 || m.line === 78 || line === 31);
		if (fl && line === 31 && typeof m.vars.from === 'number' && fresh) {
			// A summarised bubble on the developer's input: the mark rides with the gliding car.
			const from = jAt(m.vars.from);
			return { x: mix(from.x, to.x, easeInOut(t)), y: mix(from.y, to.y, easeInOut(t)), on: 1 };
		}
		if (!moving) return { ...to, on: (prevJ === null || !going) && fresh ? within(t, 0, 0.3) : 1 };
		const from = jAt(prevJ!);
		return { x: mix(from.x, to.x, easeOut(t)), y: mix(from.y, to.y, easeOut(t)), on: 1 };
	});
	const verdictOf = (ln: number, v: Readonly<Record<string, unknown>>, r: boolean) => {
		const l = ln - o;
		const ii = num(v.i);
		const jj = num(v.j);
		if (l === 20 && ii !== null && !r) return { c: ii, text: String(v['target == -1']), yes: v['target == -1'] === true };
		if (l === 25 && ii !== null && !r) return { c: ii, text: String(v['number != target']), yes: v['number != target'] === true };
		if (l === 30 && jj !== null && !r) return { c: jj, pair: true, text: v['previous >= current'] === true ? '≥ true' : '≥ false', yes: v['previous >= current'] === true };
		if (r && ln === 77 && ii !== null) return { c: ii, text: String(v['targetCounts[i] > 0']), yes: v['targetCounts[i] > 0'] === true };
		return null;
	};
	/** What a test gave, over its car; the one from the step before stays a moment and fades. */
	const verdict = $derived.by(() => {
		const now = verdictOf(m.line, m.vars, ret);
		if (now) return { ...now, on: fresh ? within(t, 0.2, 0.3) : 1 };
		const was = fresh && prevLine ? verdictOf(prevLine, m.prev, ret) : null;
		return was ? { ...was, on: 1 - within(t, 0, 0.3) } : null;
	});
	/** A test's verdict over its car; a pair's (line 30) ends just left of the `j` mark standing in the same band, never on it. */
	const verdictX = (v: { c: number; pair?: boolean }) => {
		const p = at(v.c);
		if (!v.pair) return { ...p, end: false };
		return { x: p.x - 9, y: p.y, end: true };
	};
	/**
	 * The lamp's colour on a plate: warm while the scan reads it; on a return's product line the car whose
	 * code goes into the product is a pick, warm in part 1 and violet in part 2.
	 */
	const lightOf = (row: 'targets' | 'targetCounts') => (row === 'targets' && ret && (m.line === 41 || m.line === 79) ? pickLight(m.part) : 'var(--warm-a)');
	/** A code's colour on a `targets` plate or the load (none for an empty car, -1, or the developer's input). */
	const tone = (v: unknown) => (mine || v === null || v === undefined ? null : toneOf(view.steps, v));
	const lit = (row: 'targets' | 'targetCounts', c: number) => {
		const k = fresh ? glowLevel(within(t, 0, 0.6)) : 1;
		if (row === 'targets' && c === i && (line === 19 || line === 20 || line === 25) && !ret) return k;
		if (row === 'targetCounts' && !ret && ((line === 28 && c === j) || (line === 29 && j !== null && c === j - 1) || (line === 30 && j !== null && (c === j || c === j - 1)) || (line === 26 && c === i))) return k;
		if (row === 'targets' && ret && ((m.line === 41 && c === i) || (m.line === 79 && c === j))) return k;
		if (row === 'targetCounts' && ret && m.line === 77 && c === i) return k;
		return 0;
	};

	/** On the developer's input a summarised bubble (line 31 with `from`): the moving car glides from `from` to `j`. */
	const glide = $derived.by(() => {
		if (!fl || line !== 31 || ret || typeof m.vars.from !== 'number' || j === null) return null;
		const a = fl.at(m.vars.from, 'targetCounts');
		const b = fl.at(j, 'targetCounts');
		const k = fresh ? easeInOut(t) : 1;
		return { x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), on: fresh ? 1 - within(t, 0.85, 0.15) : 0 };
	});

	const dress = $derived(view.entering ? within(view.t, 0, 0.5) : 1);
	const sy = $derived(view.leaving ? 1 - 0.97 * easeIn(within(view.t, 0, 0.5)) : 1);
	const fade = $derived(view.leaving ? 1 - easeOut(within(view.t, 0.6, 0.4)) : 1);
	const text = (v: number | null | undefined) => (v === null || v === undefined ? '' : String(v));
	const cell = $derived(fl ? fl.g.cell : 0);
</script>

<div class="cars" style:opacity={fade * dress} style:transform="scaleY({sy})">
	{#if built}
		{#if mine && fl}
			<span class="label" style:left="{fl.x}px" style:top="{fl.label1 + 6}px">targets<span class="type"> · a code in the car</span></span>
			<div class="field" style:left="{fl.x}px" style:top="{fl.y1}px">
				<Bins values={counts.length ? counts.map((v) => (v ? 1 : 0)) : Array.from({ length: n }, () => 0)} paint={paintCode} w={fl.w} h={fl.h} max={8} label="targets: one cell per car, sealed when it holds a code" />
			</div>
			<span class="label" style:left="{fl.x}px" style:top="{fl.label2 + 6}px">targetCounts<span class="type"> · cool to hot by count</span></span>
			<div class="field" style:left="{fl.x}px" style:top="{fl.y2}px">
				<Bins values={counts.length ? counts.map((v) => v ?? 0) : Array.from({ length: n }, () => 0)} paint={paintCount} w={fl.w} h={fl.h} max={8} label="targetCounts: one cell per car, coloured by its count from cool (low) to hot (high)" />
			</div>
			{#if glide && glide.on > 0}
				<span class="frame jframe" style:left="{glide.x}px" style:top="{glide.y}px" style:width="{cell + 4}px" style:height="{cell + 4}px" style:opacity={glide.on}></span>
			{/if}
		{:else}
			{#if g.names}
				{#each { length: g.rows } as _, r (r)}
					<Name name="targets" x={g.names.x} y={g.row(r).yT} room={g.names.room} />
					{#if counts.length}<Name name="targetCounts" x={g.names.x} y={g.row(r).yC} room={g.names.room} opacity={line === 14 && !ret && fresh ? within(t, 0, 0.3) : 1} />{/if}
				{/each}
			{:else}
				<!-- Too narrow for names beside the rows: a legend under the train says which plate is which. -->
				<span class="legend" style:right="6px" style:top="{g.legendY}px">
					<span class="key"><svg width="7" height="11" aria-hidden="true"><rect class="on" x="0.5" y="0.5" width="6" height="4" /><rect x="0.5" y="6.5" width="6" height="4" /></svg>targets</span>
					{#if counts.length}<span class="key" style:opacity={line === 14 && !ret && fresh ? within(t, 0, 0.3) : 1}><svg width="7" height="11" aria-hidden="true"><rect x="0.5" y="0.5" width="6" height="4" /><rect class="on" x="0.5" y="6.5" width="6" height="4" /></svg>targetCounts</span>{/if}
				</span>
			{/if}
			<div class="strip" style:left="{g.x0}px" style:width="{g.viewW}px" style:top="{g.top}px" style:height="{g.bottom - g.top + 2}px">
				<div class="inner" style:transform="translateX({rollIn * (g.viewW + 20)}px)" style:left="{-g.x0}px" style:top="{-g.top}px" style:width="{w}px" style:height="{h}px">
					{#each targets as tv, c (c)}
						{@const p = at(c)}
						{@const q = at(c, 'targetCounts')}
						{@const rg = g.row(g.rowOf(c))}
						{@const st = swapPos(c, 'targets')}
						{@const sc = swapPos(c, 'targetCounts')}
						<svg class="car" style:left="{p.x - g.carW / 2}px" width={g.carW} height={h} shape-rendering="crispEdges" aria-hidden="true">
							<rect class="deck" x="0" y={rg.deck} width={g.carW} height="4" />
							<rect class="wheel" x="1" y={rg.deck + 5} width="5" height="5" />
							<rect class="wheel" x={g.carW - 6} y={rg.deck + 5} width="5" height="5" />
							<line class="rail" x1="-5" x2={g.carW} y1={rg.deck + 12} y2={rg.deck + 12} />
						</svg>
						<span class="index" style:left="{p.x}px" style:top="{rg.deck + 4}px">{c}</span>
						{@const pt = pressOf('targets', c)}
						<Box x={st?.x ?? p.x} y={st?.y ?? p.y} w={g.carW} h={g.pH} kind="plate" text={text(tv)} tone={tone(tv)} lit={lit('targets', c)} light={lightOf('targets')} old={pt?.old ?? null} dust={pt?.k ?? 1} opacity={st?.back ? 0.45 : 1} />
						{#if counts.length}
							{@const pc = pressOf('targetCounts', c)}
							<Box x={sc?.x ?? q.x} y={sc?.y ?? q.y} w={g.carW} h={g.pH} kind="plate" text={text(counts[c])} lit={lit('targetCounts', c)} old={pc?.old ?? null} dust={pc?.k ?? 1} opacity={sc?.back ? 0.45 : line === 14 && !ret && fresh ? within(t, Math.min(0.5, c * 0.025), 0.3) : 1} />
						{/if}
					{/each}
				</div>
			</div>
		{/if}
		{#if lamp && lamp.on > 0}
			{#if fl}
				<span class="frame" style:left="{lamp.x}px" style:top="{lamp.y}px" style:width="{cell + 4}px" style:height="{cell + 4}px" style:opacity={lamp.on}></span>
			{:else}
				<span class="lamp" style:left="{lamp.x}px" style:top="{lamp.y - 1}px" style:opacity={lamp.on}></span>
			{/if}
		{/if}
		{#if jMark && jMark.on > 0}
			{#if fl}
				<span class="frame jframe" style:left="{jMark.x}px" style:top="{jMark.y}px" style:width="{cell + 4}px" style:height="{cell + 4}px" style:opacity={jMark.on}></span>
			{:else}
				<span class="jmark" style:left="{jMark.x}px" style:top="{jMark.y}px" style:opacity={jMark.on}>j</span>
			{/if}
		{/if}
		{#if verdict && !fl && verdict.on > 0}
			{@const p = verdictX(verdict)}
			<span class="verdict" class:yes={verdict.yes} class:end={p.end} style:left="{p.x}px" style:top="{g.row(g.rowOf(verdict.c)).jY}px" style:opacity={verdict.on}>{verdict.text}</span>
		{/if}
		{#if crane}
			<Hook x={crane.x} y={crane.y} rail={g.rail} {w} busy={crane.busy} />
			{#if 'spread' in crane && crane.spread}
				<span class="spreader" style:left="{crane.x - crane.spread / 2}px" style:top="{crane.y}px" style:width="{crane.spread}px"></span>
			{/if}
		{/if}
		{#if load && load.fade > 0}
			<div class="flying" style:opacity={load.fade}>
				{#if load.slip > 0}
					<Box x={load.x} y={load.y} w={load.w ?? g.carW} h={load.h ?? g.cH} kind="slip" text={mine ? '' : `"${number ?? ''}"`} tone={tone(number)} hidden={mine} inked={(load.inked ?? 1) * within(load.slip, 0.3, 0.4)} opacity={load.slip} font={g.cH * 0.55} />
				{/if}
				{#if load.slip < 1}
					<Box x={load.x} y={load.y} w={Math.min(load.w ?? g.carW, g.carW)} h={load.h ?? g.cH} kind="crate" text={mine ? '' : String(number ?? '')} tone={tone(number)} hidden={mine} inked={within(1 - load.slip, 0.3, 0.4)} opacity={1 - load.slip} font={g.cH * 0.7} />
				{/if}
			</div>
		{/if}
	{/if}
</div>

<style>
	.cars {
		position: absolute;
		inset: 0;
		transform-origin: 50% 50%;
	}
	.label {
		position: absolute;
		transform: translateY(-50%);
		font-family: var(--mono);
		font-size: 11px;
		line-height: 12px;
		color: var(--cool-b);
		white-space: nowrap;
	}
	.type {
		color: var(--dim);
	}
	.legend {
		position: absolute;
		transform: translateY(-50%);
		display: flex;
		gap: 12px;
		font-family: var(--mono);
		font-size: 11px;
		line-height: 12px;
		color: var(--cool-b);
		white-space: nowrap;
	}
	.legend .key {
		display: inline-flex;
		align-items: center;
		gap: 4px;
	}
	.legend rect {
		fill: none;
		stroke: var(--dim);
		shape-rendering: crispEdges;
	}
	.legend rect.on {
		fill: var(--cool-b);
		stroke: var(--cool-b);
	}
	.field {
		position: absolute;
	}
	/* The window the cars roll in through: whole cars at rest. */
	.strip {
		position: absolute;
		overflow: hidden;
	}
	.inner {
		position: absolute;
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
	.index {
		position: absolute;
		transform: translateX(-50%);
		font-family: var(--mono);
		font-size: 10px;
		line-height: 13px;
		color: var(--dim);
	}
	.lamp {
		position: absolute;
		width: 12px;
		height: 4px;
		transform: translate(-50%, 0);
		background: var(--warm-a);
		box-shadow: 0 0 10px rgba(255, 226, 122, 0.7);
	}
	/* On the developer's input: a lit frame around the cell the code looks at; deep blue for `j`, as its mark. */
	.frame {
		position: absolute;
		transform: translate(-50%, -50%);
		box-sizing: border-box;
		border: 1px solid var(--warm-a);
		box-shadow: 0 0 8px rgba(255, 226, 122, 0.7);
	}
	.frame.jframe {
		border-color: var(--cool-c);
		box-shadow: 0 0 8px color-mix(in srgb, var(--cool-c) 70%, transparent);
	}
	.jmark {
		position: absolute;
		transform: translate(-50%, -50%);
		padding: 0 4px;
		font-family: var(--pixel);
		font-size: 15px;
		line-height: 16px;
		color: var(--bg);
		background: var(--cool-c);
		box-shadow: 0 0 8px color-mix(in srgb, var(--cool-c) 60%, transparent);
	}
	.verdict {
		position: absolute;
		transform: translate(-50%, -50%);
		font-family: var(--pixel);
		font-size: 15px;
		line-height: 1;
		color: var(--dim);
		white-space: nowrap;
	}
	.verdict.end {
		transform: translate(-100%, -50%);
	}
	.verdict.yes {
		color: var(--warm-a);
	}
	.spreader {
		position: absolute;
		height: 2px;
		background: var(--warm-a);
		opacity: 0.7;
	}
	.flying {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}
</style>

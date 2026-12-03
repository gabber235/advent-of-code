<script lang="ts">
	import { easeIn, easeInOut, easeOut, glowLevel, hoist } from '#lib/replay/index.js';
	import type { ActorView } from '#lib/replay/stage/index.js';
	import Bins from './Bins.svelte';
	import Box from './Box.svelte';
	import Hook from './Hook.svelte';
	import { cars, field, focusOf, rowPath } from './cars';
	import { along, codesOf, finalOf, inputCells, mix, moment, num, spread, varsAt, within, type Point } from './world';

	/**
	 * v3's `targets` and `targetCounts`, two arrays as long as the input, as one long train: car `c`
	 * carries `targets[c]` over `targetCounts[c]`. Each number's slip drifts down from the input onto the
	 * crane's hook (line 17); the lamp under the train walks car by car (18), lighting each plate it reads
	 * (19) and what each test gave (20, 25). An empty car gets the number stencilled on and a count of 1
	 * (21, 22); the car holding it counts up (26), and then the gold `j` mark walks back (27) comparing
	 * neighbours (28 to 30) while the crane's spreader lifts both plates of a pair and turns them a half
	 * turn, so they pass in two lanes, the back one dimmed (31, 32). The strip scrolls to keep the car
	 * the code looks at in view. On the developer's input each car is a two pixel cell: lit on top when
	 * it holds a code, bright below by its count; codes are hidden.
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
	const fresh = $derived(view.prev.index === view.now.index - 1);

	// ---- The strip and its scroll ----
	const focus = $derived(focusOf(m.line, m.vars));
	const was = $derived(focusOf(view.steps[m.i - 1]?.part === m.part ? view.steps[m.i - 1].line : 0, m.prev));
	const scroll = $derived(mine ? 0 : mix(g.scroll(was), g.scroll(focus), fresh ? easeOut(t) : 1));
	const at = (c: number, row: 'targets' | 'targetCounts' = 'targets') => g.at(c, scroll, row);
	const visible = (c: number) => {
		const x = at(c).x;
		return x > g.x0 - g.pitch && x < g.x0 + g.viewW + g.pitch;
	};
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
		const mid = { x: (left.x + right.x) / 2, y: left.y };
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
	const source = $derived.by((): (Point & { s?: number }) | null => {
		const r = view.place('input');
		const codes = codesOf(view.now.vars.input).length;
		if (!r || !codes) return null;
		const cells = inputCells(codes, r);
		const p = cells.at(reads - 1);
		return { x: p.x - me.x, y: p.y - me.y, s: cells.size };
	});
	/** Where `number` is: falling onto the hook (17), on it while the lamp scans, carried to its car (21). */
	const load = $derived.by(() => {
		if (ret || !built || reads === 0) return null;
		const hold = g.hold;
		if (line === 17) {
			const from = source ?? { x: hold.x, y: -g.cH };
			const f = fresh ? within(t, 0, 0.85) : 1;
			return { x: mix(from.x, hold.x, easeOut(f)), y: mix(from.y, hold.y, easeIn(f)), w: mix((from.s ?? g.cH) * 1.12, g.carW, easeOut(f)), h: mix((from.s ?? g.cH) * 0.78, g.cH, easeOut(f)), slip: 1 - within(f, 0.55, 0.35), fade: 1, inked: within(f, 0.35, 0.3) };
		}
		if (line === 21 && i !== null) {
			const f = fresh ? easeInOut(within(t, 0.15, 0.47)) : 1;
			const to = at(i);
			const p = mine ? hold : hoist(hold, to, f, { clear: g.lane });
			return { ...p, slip: 0, fade: mine ? 1 - within(t, 0.2, 0.4) : 1 - within(t, 0.6, 0.1) };
		}
		if (line === 26) return { ...hold, slip: 0, fade: fresh ? 1 - within(t, 0, 0.4) : 0 };
		if ((line >= 18 && line <= 20) || line === 25) return { ...hold, slip: 0, fade: 1 };
		return null;
	});
	const crane = $derived.by(() => {
		if (!built || ret) return null;
		const rest = { x: g.hold.x, y: g.hold.y - g.cH / 2 - 3 };
		// After stencilling a number onto its car the hook stays there, and rides back to the left end
		// while the next slip drifts down (line 17), before the slip lands on it.
		const stencilled = view.steps[m.i - (line === 17 ? 1 : 0)];
		if (stencilled && (stencilled.line === 22 + o) && (line === 22 || line === 17)) {
			const c = num(varsAt(view.steps, m.i - (line === 17 ? 1 : 0)).i) ?? 0;
			const p = at(c);
			const over = { x: p.x, y: p.y - g.pH / 2 - 3 };
			if (line === 22) return { ...over, busy: 0 };
			return { ...hoist(over, rest, fresh ? within(t, 0, 0.5) : 1, { clear: g.rail + 8 }), busy: 0 };
		}
		if (load && line !== 17 && (load.fade > 0 || line === 21)) return { x: load.x, y: load.y - g.cH / 2 - 3, busy: line === 21 ? 1 : 0.3 };
		if (swap) {
			const left = at(swap.a, swap.row);
			const right = at(swap.b, swap.row);
			const mid = (left.x + right.x) / 2;
			const lift = Math.sin(Math.PI * swap.k) * 4;
			return { x: mid, y: g.jY - 4 - lift, busy: 1, spread: right.x - left.x };
		}
		return { ...rest, busy: 0 };
	});

	// ---- Marks: the lamp of i, the gold mark of j, what a test gave ----
	const scanning = $derived(!ret ? line >= 18 && line <= 32 : m.part === 1 ? m.line >= 40 && m.line <= 41 : m.line >= 76 && m.line <= 77);
	const fl = $derived(mine ? field(w, h, n) : null);
	const markAt = (c: number) => (fl ? fl.at(c) : { x: at(c).x, y: g.deck });
	const prevLine = $derived(view.steps[m.i - 1]?.part === m.part ? view.steps[m.i - 1].line : 0);
	const lamp = $derived.by(() => {
		if (i === null || !scanning) return null;
		const to = markAt(i);
		const moves = (line === 18 && !ret) || m.line === 40 || m.line === 76;
		if (!fresh || !moves) return to;
		// A new number's scan starts again at car 0. On the developer's input one step passes many cars,
		// across rows: the lamp dims at the car it leaves and lights again at the car it stops at.
		const start = prevLine === 17 + o || prevI === null ? 0 : prevI;
		if (fl) return t < 0.5 ? markAt(start) : to;
		if (start === i) return to;
		const from = markAt(start);
		return { x: mix(from.x, to.x, easeOut(t)), y: to.y };
	});
	const blink = $derived(fresh && i !== null && ((line === 18 && !ret) || m.line === 40 || m.line === 76) ? Math.abs(1 - 2 * within(t, 0.1, 0.8)) : 1);
	const lampOn = $derived(!scanning ? 0 : fl ? blink : (line === 18 || m.line === 40 || m.line === 76) && (prevI === null || prevLine === 17 + o) && fresh && !mine ? within(t, 0, 0.3) : 1);
	const bubbling = $derived((!ret && line >= 27 && line <= 32) || (ret && (m.line === 78 || m.line === 79)));
	const jMark = $derived.by(() => {
		if (j === null || !bubbling) return null;
		const to = fl ? { x: fl.at(j).x, y: fl.at(j).y - fl.g.cell - 3 } : { x: at(j).x, y: g.jY };
		const moving = fresh && prevJ !== null && prevJ !== j && (line === 27 || m.line === 78 || line === 31);
		if (!moving) return to;
		// A summarised bubble on the developer's input: the mark rides above the gliding car.
		if (fl && line === 31 && typeof m.vars.from === 'number') {
			const p = along(rowPath(fl, m.vars.from, j), easeInOut(t));
			return { x: p.x, y: p.y - fl.g.cell - 3 };
		}
		const from = fl ? { x: fl.at(prevJ!).x, y: fl.at(prevJ!).y - fl.g.cell - 3 } : { x: at(prevJ!).x, y: g.jY };
		return { x: mix(from.x, to.x, easeOut(t)), y: mix(from.y, to.y, easeOut(t)) };
	});
	const verdict = $derived.by(() => {
		const v = m.vars;
		if (line === 20 && i !== null && !ret) return { c: i, text: String(v['target == -1']), yes: v['target == -1'] === true };
		if (line === 25 && i !== null && !ret) return { c: i, text: String(v['number != target']), yes: v['number != target'] === true };
		if (line === 30 && j !== null && !ret) return { c: j - 0.5, text: v['previous >= current'] === true ? '≥ true' : '≥ false', yes: v['previous >= current'] === true };
		if (ret && (m.line === 77) && i !== null) return { c: i, text: String(v['targetCounts[i] > 0']), yes: v['targetCounts[i] > 0'] === true };
		return null;
	});
	const lit = (row: 'targets' | 'targetCounts', c: number) => {
		const k = fresh ? glowLevel(within(t, 0, 0.6)) : 1;
		if (row === 'targets' && c === i && (line === 19 || line === 20 || line === 25) && !ret) return k;
		if (row === 'targetCounts' && !ret && ((line === 28 && c === j) || (line === 29 && j !== null && c === j - 1) || (line === 30 && j !== null && (c === j || c === j - 1)) || (line === 26 && c === i))) return k;
		if (row === 'targets' && ret && ((m.line === 41 && c === i) || (m.line === 79 && c === j))) return k;
		if (row === 'targetCounts' && ret && m.line === 77 && c === i) return k;
		return 0;
	};

	/** On the developer's input a summarised bubble (line 31 with `from`): the moving car glides from `from` to `j`. */
	const glide = $derived(fl && line === 31 && !ret && typeof m.vars.from === 'number' && j !== null ? along(rowPath(fl, m.vars.from, j), fresh ? easeInOut(t) : 1) : null);
	const most = $derived(Math.max(1, ...spread(finalOf(view.steps, m.part, 'targetCounts'))));

	const dress = $derived(view.entering ? within(view.t, 0, 0.5) : 1);
	const sy = $derived(view.leaving ? 1 - 0.97 * easeIn(within(view.t, 0, 0.5)) : 1);
	const fade = $derived(view.leaving ? 1 - easeOut(within(view.t, 0.6, 0.4)) : 1);
	const named = (full: string, short: string) => (g.gutter >= full.length * 6.6 + 8 ? full : short);
	const text = (v: number | null | undefined) => (v === null || v === undefined ? '' : String(v));
</script>

<div class="cars" style:opacity={fade * dress} style:transform="scaleY({sy})">
	{#if built}
		{#if mine && fl}
			<span class="label" style:left="8px" style:top="{fl.y - 16}px">targets · targetCounts<span class="type"> · {n} cars</span></span>
			<div class="field" style:left="{fl.x}px" style:top="{fl.y}px">
				<Bins values={counts.length ? counts.map((v) => v ?? 0) : Array.from({ length: n }, () => 0)} {most} w={w - 16} h={Math.max(10, h - fl.y - 10)} max={6} tall={2} label="the train: one cell per car, lit when it holds a code, bright by its count" />
			</div>
			{#if glide}
				<span class="mover" style:left="{glide.x}px" style:top="{glide.y}px" style:width="{fl.g.cell + 2}px" style:height="{fl.g.cell * 2 + 2}px"></span>
			{/if}
		{:else}
			<span class="label" style:left="8px" style:top="{g.yT}px">{named('targets', 'targets')}</span>
			{#if counts.length}<span class="label" style:left="8px" style:top="{g.yC}px">{named('targetCounts', 'counts')}</span>{/if}
			<div class="strip" style:left="{g.x0}px" style:width="{g.viewW}px">
				<div class="inner" style:transform="translateX({rollIn * g.viewW}px)" style:left="{-g.x0}px" style:width="{w}px">
					{#each targets as tv, c (c)}
						{#if visible(c)}
							{@const p = at(c)}
							{@const q = at(c, 'targetCounts')}
							{@const st = swapPos(c, 'targets')}
							{@const sc = swapPos(c, 'targetCounts')}
							<svg class="car" style:left="{p.x - g.carW / 2}px" width={g.carW} height={h} shape-rendering="crispEdges" aria-hidden="true">
								<rect class="deck" x="0" y={g.deck} width={g.carW} height="4" />
								<rect class="wheel" x="3" y={g.deck + 5} width="5" height="5" />
								<rect class="wheel" x={g.carW - 8} y={g.deck + 5} width="5" height="5" />
								<line class="rail" x1="-5" x2={g.carW} y1={g.deck + 12} y2={g.deck + 12} />
							</svg>
							<span class="index" style:left="{p.x}px" style:top="{g.indexY}px">{c}</span>
							{@const pt = pressOf('targets', c)}
							<Box x={st?.x ?? p.x} y={st?.y ?? p.y} w={g.carW - 4} h={g.pH} kind="plate" text={text(tv)} lit={lit('targets', c)} old={pt?.old ?? null} dust={pt?.k ?? 1} opacity={st?.back ? 0.45 : 1} />
							{#if counts.length}
								{@const pc = pressOf('targetCounts', c)}
								<Box x={sc?.x ?? q.x} y={sc?.y ?? q.y} w={g.carW - 4} h={g.pH} kind="plate" text={text(counts[c])} lit={lit('targetCounts', c)} old={pc?.old ?? null} dust={pc?.k ?? 1} opacity={sc?.back ? 0.45 : line === 14 && !ret && fresh ? within(t, Math.min(0.5, c * 0.025), 0.3) : 1} />
							{/if}
						{/if}
					{/each}
				</div>
			</div>
		{/if}
		{#if lamp}
			<span class="lamp" class:small={!!fl} style:left="{lamp.x}px" style:top="{fl ? lamp.y + (fl.g.cell * 2) / 2 + 2 : g.deck - 1}px" style:opacity={lampOn}></span>
		{/if}
		{#if jMark}
			<span class="jmark" class:small={!!fl} style:left="{jMark.x}px" style:top="{jMark.y}px">{#if !fl}j{/if}</span>
		{/if}
		{#if verdict && !fl}
			{@const x = g.x0 + verdict.c * g.pitch + g.pitch / 2 - scroll}
			<span class="verdict" class:yes={verdict.yes} style:left="{x}px" style:top="{g.jY}px" style:opacity={fresh ? within(t, 0.2, 0.3) : 1}>{verdict.text}</span>
		{/if}
		{#if crane && !mine}
			<Hook x={crane.x} y={crane.y} rail={g.rail} {w} busy={crane.busy} />
			{#if crane.spread}
				<span class="spreader" style:left="{crane.x - crane.spread / 2}px" style:top="{crane.y}px" style:width="{crane.spread}px"></span>
			{/if}
		{/if}
		{#if load && load.fade > 0}
			<div class="flying" style:opacity={load.fade}>
				{#if load.slip > 0}
					<Box x={load.x} y={load.y} w={load.w ?? g.carW} h={load.h ?? g.cH} kind="slip" text={mine ? '' : `"${number ?? ''}"`} hidden={mine} inked={(load.inked ?? 1) * within(load.slip, 0.5, 0.5)} opacity={load.slip} font={g.cH * 0.55} />
				{/if}
				{#if load.slip < 1}
					<Box x={load.x} y={load.y} w={load.w ?? g.carW} h={load.h ?? g.cH} kind="crate" text={mine ? '' : String(number ?? '')} hidden={mine} inked={within(1 - load.slip, 0.5, 0.5)} opacity={1 - load.slip} font={g.cH * 0.7} />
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
	.field {
		position: absolute;
	}
	/* The window onto the train: whole cars at rest; cars scroll through its edges. */
	.strip {
		position: absolute;
		top: 0;
		bottom: 0;
		overflow: hidden;
	}
	.inner {
		position: absolute;
		top: 0;
		bottom: 0;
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
	.lamp.small {
		width: 6px;
		height: 3px;
	}
	.jmark {
		position: absolute;
		transform: translate(-50%, -50%);
		padding: 0 4px;
		font-family: var(--pixel);
		font-size: 15px;
		line-height: 16px;
		color: var(--bg);
		background: var(--warm-b);
		box-shadow: 0 0 8px rgba(255, 159, 90, 0.6);
	}
	.jmark.small {
		width: 6px;
		height: 3px;
		padding: 0;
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
	.verdict.yes {
		color: var(--warm-a);
	}
	.spreader {
		position: absolute;
		height: 2px;
		background: var(--warm-a);
		opacity: 0.7;
	}
	.mover {
		position: absolute;
		transform: translate(-50%, -50%);
		box-sizing: border-box;
		border: 1px solid var(--warm-a);
		box-shadow: 0 0 8px rgba(255, 226, 122, 0.6);
	}
	.flying {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}
</style>

<script lang="ts">
	import { easeInOut, easeOut, easeIn, glowLevel, hoist } from '#lib/replay/index.js';
	import { NARROW, type ActorView } from '#lib/replay/stage/index.js';
	import Box from './Box.svelte';
	import Engine from './Engine.svelte';
	import Hook from './Hook.svelte';
	import Name from './Name.svelte';
	import { enginePlate, train } from './train';
	import { pickLight, toneOf } from './tone';
	import { heatColour, heatOf } from './heat';
	import { mix, moment, num, route, swing, varsAt, within, type Point } from './world';

	/**
	 * v2's two fixed arrays on the train: three flat cars `0 1 2`, each carrying a `targets` plate over a
	 * `targetCounts` plate, the two staggered (`targets` on the left half, `targetCounts` lower on the
	 * right half) so the crane reaches either one straight down, its cable passing beside the other plate,
	 * never over its digits. The rows are named beside the train, or on a phone in a legend under it. The cradle over the engine holds the entry being read (`key`, `value`); a
	 * lamp on the deck marks car `i`. Every assignment `a[x] = b` is a stencil: the crane lifts a stencil
	 * cut from the source plate (which keeps its number), carries it over the cars, and presses it onto
	 * the target, whose old number puffs off as dust. Each fold of the product has the crane lift a car's
	 * code over the cab and set it into the engine's plate; the last one lights the head lamp and the
	 * product holds. On the developer's input nothing is written: codes and products are sealed, counts are colours.
	 */
	let { view }: { view: ActorView } = $props();

	const RAIL = 3;
	const m = $derived(moment(view));
	const t = $derived(view.leaving ? 1 : view.t);
	const fresh = $derived(view.prev.index === view.now.index - 1 && !view.leaving);
	/**
	 * Reached through a merged beat (see `beat` in the kit's schedule): `view.prev` is the stage before
	 * the beat's first step. The beat plays its stencils' combined change as one short move: the crane
	 * rides once from where it rested to where the beat leaves it, and every plate the beat changed is
	 * pressed in turn, each old number puffing off, so every load lands on screen without a carry each.
	 */
	const beat = $derived(!view.leaving && view.prev.index >= 0 && view.prev.index < view.now.index - 1);
	const w = $derived(view.size.w);
	const h = $derived(view.size.h);
	const mine = $derived(view.mine);
	const less = $derived(m.part === 2);

	/** Too narrow for the row names beside the train: a legend under it says which plate is which. */
	const legend = $derived(w < NARROW);
	const GUTTER = $derived(legend ? 0 : 92);
	/** The train's own height: the legend takes a strip under it. */
	const th = $derived(h - (legend ? 16 : 0));
	const g = $derived(train(w - GUTTER, th, 3));
	const pH = $derived(Math.max(16, Math.min(28, (th - 40) / 2.9)));
	/** Two plates abreast on a car, 5 px apart. */
	const pW = $derived(Math.min((g.carW - 5) / 2 - 1, 64));
	const sH = $derived(pH * 0.8);
	const lane = $derived(RAIL + 6 + sH / 2);
	const yT = $derived(lane + sH / 2 + 6 + pH / 2);
	const yC = $derived(yT + pH + 4);
	const deck = $derived(yC + pH / 2 + 3);
	const plate = (row: 'targets' | 'targetCounts', c: number): Point => ({ x: g.car(c).x + (row === 'targets' ? -1 : 1) * (2.5 + pW / 2), y: row === 'targets' ? yT : yC });
	const cradle = $derived({ key: { x: g.engineX + g.engineW * 0.27, y: lane }, value: { x: g.engineX + g.engineW * 0.73, y: lane } });
	const cW = $derived(Math.min(g.engineW * 0.42, 52));

	const list = (v: unknown): (number | null)[] => (Array.isArray(v) ? v.map((x) => (typeof x === 'number' ? x : null)) : []);
	const targets = $derived(list(m.vars.targets));
	const counts = $derived(list(m.vars.targetCounts));
	const prevTargets = $derived(list(m.prev.targets));
	const prevCounts = $derived(list(m.prev.targetCounts));
	const i = $derived(num(m.vars.i));
	const prevI = $derived(num(m.prev.i));

	/** A stencil this step: which plate it is pressed onto, and where it is cut from. None in a beat, which presses its plates in place. */
	const stencil = $derived.by(() => {
		if (i === null || beat) return null;
		const row = m.line === 30 || m.line === 33 ? 'targets' : m.line === 31 || m.line === 34 ? 'targetCounts' : null;
		if (!row) return null;
		const d = m.line === 30 || m.line === 31 ? i - 1 : i;
		const from = m.line === 30 || m.line === 31 ? plate(row, i) : m.line === 33 ? cradle.key : cradle.value;
		const now = row === 'targets' ? targets : counts;
		const before = row === 'targets' ? prevTargets : prevCounts;
		return { row, d, from, to: plate(row, d), value: now[d], old: before[d] ?? null };
	});
	// Over (to 0.3), across (to 0.8: half the step, so a long carry keeps a carrier's pace), pressed on.
	const carry = $derived(stencil ? easeInOut(within(t, 0.3, 0.5)) : 0);
	const press = $derived(stencil ? within(t, 0.78, 0.22) : 1);
	const text = (v: number | null | undefined) => (v === null || v === undefined ? '' : String(v));
	/** A code's colour (a `targets` value or `key`; none for a start value, a count, or the developer's input), and the light on a pick. */
	const tone = (v: number | null | undefined) => (mine || v === null || v === undefined ? null : toneOf(view.steps, v));
	const pick = $derived(pickLight(m.part));
	/**
	 * On the developer's input nothing is written: a code is sealed, a count is its colour on the cool
	 * to hot scale (`heat.ts`), and a start value (-1, or 1000 in part 2) leaves the plate blank.
	 */
	const heat = $derived(heatOf(view.steps));
	const start = (v: number | null | undefined) => v === -1 || v === 1000;
	const countFill = (v: number | null | undefined) => (mine && !start(v) ? heatColour(heat, v) : null);
	const plainText = (v: number | null | undefined) => (mine ? '' : text(v));

	/** Where the crane rests after step `at`: over the plate it pressed last in that part, else over the cradle. */
	const restAt = (at: number): Point => {
		const part = view.steps[at]?.part;
		for (let k = at; k >= 0 && view.steps[k].part === part; k--) {
			const s = view.steps[k];
			if (![30, 31, 33, 34].includes(s.line)) continue;
			const ii = num((view.steps.slice(0, k + 1).filter((x) => x.part === part && x.line === 27).at(-1)?.data as Record<string, unknown> | undefined)?.i) ?? 0;
			const d = s.line === 30 || s.line === 31 ? ii - 1 : ii;
			const p = plate(s.line === 30 || s.line === 33 ? 'targets' : 'targetCounts', d);
			return { x: p.x, y: p.y - sH / 2 - 3 };
		}
		return { x: cradle.value.x, y: lane - sH / 2 - 3 };
	};

	/**
	 * The plates a beat changed, each with the number it covers and when its press starts (0 to 1 of
	 * the beat), in the order the eye reads them: `targets` then `targetCounts`, car by car.
	 */
	const beatPresses = $derived.by(() => {
		const out = new Map<string, { old: number | null; at: number }>();
		if (!beat) return out;
		const before = varsAt(view.steps, view.prev.index);
		const was = { targets: list(before.targets), targetCounts: list(before.targetCounts) };
		const changed: [string, number | null][] = [];
		for (const c of [0, 1, 2])
			for (const row of ['targets', 'targetCounts'] as const) {
				const now = row === 'targets' ? targets : counts;
				if (c < now.length && now[c] !== (was[row][c] ?? null)) changed.push([`${row}:${c}`, was[row][c] ?? null]);
			}
		// Spread over the beat after the crane sets off, each press 40% of it, the last done by its end.
		const gap = changed.length > 1 ? 0.4 / (changed.length - 1) : 0;
		changed.forEach(([id, old], k) => out.set(id, { old, at: 0.2 + k * gap }));
		return out;
	});
	/** How far plate `c` of `row` is pressed in a beat (1 when the beat left it alone), and the number it covers. */
	const beatPress = (row: 'targets' | 'targetCounts', c: number) => {
		const p = beatPresses.get(`${row}:${c}`);
		return p ? { dust: within(t, p.at, 0.4), old: p.old } : null;
	};

	/** The crane rests over the plate it pressed last; on a stencil it comes over, carries, presses. */
	const crane = $derived.by(() => {
		const rest = restAt(m.i - (stencil ? 1 : 0));
		// A beat: one ride from where it rested before the beat to where the beat leaves it.
		if (beat) {
			const [from, to] = [restAt(view.prev.index), restAt(m.i)];
			// Over the same plate it stays put: a hop up and back would read as a stutter.
			if (Math.hypot(to.x - from.x, to.y - from.y) < 1) return { ...to, busy: 0 };
			return { ...hoist(from, to, easeInOut(within(t, 0, 0.8)), { clear: lane - sH }), busy: 0.3 };
		}
		if (m.line === 39) {
			// Over to each car in turn, then over the cab into the plate, one trip at a time.
			let at = folds === 1 ? rest : hookOver(plateIn);
			for (const c of trips) {
				const trip = tripOf(c)!;
				if (fresh && t < trip.a) return { ...at, busy: 0 };
				if (trip.reach < 1) return { ...swing(at, hookOver(plate('targets', c)), lane - sH, trip.reach), busy: 0.4 };
				if (trip.f < 1) return { ...hookOver(trip.p), busy: 1 };
				at = hookOver(plateIn);
			}
			return { ...at, busy: 0 };
		}
		if (!stencil) return { ...rest, busy: 0 };
		const grip = { x: stencil.from.x, y: stencil.from.y - sH / 2 - 3 };
		if (t < 0.3) return { ...hoist(rest, grip, within(t, 0, 0.3), { clear: RAIL + 6 }), busy: 0.3 };
		const p = hoist(stencil.from, stencil.to, carry, { clear: lane });
		const down = t > 0.78 ? Math.sin(Math.PI * within(t, 0.78, 0.22)) * 3 : 0;
		return { x: p.x, y: p.y - sH / 2 - 3 + down, busy: 1 - within(t, 0.85, 0.15) };
	});

	/** Line 28: `compare(value, targetCounts[i])` lights the two and shows what it gave. */
	const comparing = $derived(m.line === 28 && i !== null);
	const verdict = $derived(m.vars['compare(value, targetCounts[i])'] === true);
	const cmpGlow = $derived(comparing ? glowLevel(within(t, 0, 0.6)) : 0);

	/** How many folds of the product have run in this part (line 39). */
	const folds = $derived(view.steps.slice(0, m.i + 1).filter((s) => s.part === m.part && s.line === 39).length);
	/** The lamp on car `i`'s deck, moving car to car on line 27. */
	const lampX = $derived(i === null ? null : m.line === 27 && prevI !== null && prevI !== i ? mix(g.car(prevI).x, g.car(i).x, easeOut(t)) : g.car(i).x);
	const lampOn = $derived(i === null ? 0 : m.line === 27 && prevI === null ? within(t, 0, 0.5) : m.line === 28 && !verdict ? 1 - within(t, 0.5, 0.5) * 0.6 : m.line === 39 && folds === 1 && fresh ? 1 - within(t, 0, 0.2) : m.line >= 39 ? 0 : 1);

	/** Line 23 presses the starting count onto every plate, car by car. */
	const pressed = (c: number) => (m.line === 23 ? within(t, c * 0.12, 0.6) : 1);

	/**
	 * Line 39: each fold has the crane set the next car's code into the engine's plate: the first fold
	 * two codes one after the other, the last fold one in a trip as long as each of those (its step
	 * holds 2100 ms against the first's 2400, see `FINISH` in staging.ts, so its trip takes 53% of it to
	 * the first's 46%); only once it is set in does its product roll in, the head lamp warm and the
	 * result hold to the end of the part.
	 */
	const trips = $derived(m.line === 39 ? (folds === 1 ? [0, 1] : [folds]) : []);
	const REACH = 0.35;
	const tripSlot = (k: number): [number, number] => (trips.length === 2 ? ([[0, 0.46], [0.5, 0.96]] as [number, number][])[k] : [0, 0.53]);
	const engineH = $derived(th - (yC - pH / 2) + 2);
	const ep = $derived(enginePlate(g.engineX, g.engineW, engineH));
	const plateIn = $derived({ x: ep.x, y: ep.y + (th - engineH) });
	const hookOver = (p: Point): Point => ({ x: p.x, y: p.y - pH / 2 - 3 });
	const tripOf = (c: number) => {
		const k = trips.indexOf(c);
		if (k < 0) return null;
		const [a, b] = tripSlot(k);
		const split = a + (b - a) * REACH;
		const from = plate('targets', c);
		const f = fresh ? within(t, split, b - split) : 1;
		return { a, b, f, reach: fresh ? within(t, a, split - a) : 1, p: route([from, { x: from.x, y: lane }, { x: plateIn.x, y: lane }, plateIn], f) };
	};
	const landedBy = (c: number) => {
		const k = trips.indexOf(c);
		return k >= 0 && (!fresh || t >= tripSlot(k)[1]);
	};
	const used = (c: number) => m.line === 39 && c < (folds === 1 ? 0 : folds);
	const acc = $derived(num(m.vars.acc));
	const product = $derived(num(m.vars['acc * i']));
	const result = $derived(m.line !== 39 ? null : folds === 1 ? (landedBy(1) ? product : landedBy(0) ? acc : null) : landedBy(folds) ? product : acc);
	const lamp = $derived(m.line === 39 && folds === 2 ? glowLevel(fresh ? within(t, 0.56, 0.2) : 1) : 0);
	/** The loop is done at line 39: the entry it last read leaves the cradle as the crane comes over. */
	const cradleLevel = $derived(m.line !== 39 ? 1 : folds === 1 && fresh ? 1 - within(t, 0, 0.2) : 0);

	/** What the last compare gave stays a moment into the next step and fades, never popping off. */
	const lastVerdict = $derived(m.was === 28 && fresh && m.line !== 28 && num(m.prev.i) !== null ? { c: num(m.prev.i)!, yes: m.prev['compare(value, targetCounts[i])'] === true } : null);

	/** It rolls in from the right end of its track at speed and brakes to rest (its nose shows at once), and leaves out to the left; its track window clips it at the box edges. */
	const shiftX = $derived(view.entering ? (1 - within(view.t, 0, 1)) ** 2 * (w - 6) : view.leaving ? -easeIn(within(view.t, 0, 1)) * (w + 40) : 0);
</script>

<div class="window"><div class="train" style:height="{th}px" style:transform="translateX({shiftX}px)">
	<Engine x={g.engineX} w={g.engineW} h={engineH} value={mine ? null : result} name="acc" hidden={mine && m.line === 39} {lamp} />
	<!-- The cradle over the engine: the entry the loop is reading. -->
	{#if m.vars.value !== undefined && cradleLevel > 0}
		<div class="cradle" style:opacity={cradleLevel}>
		<Box x={cradle.key.x} y={cradle.key.y} w={cW} h={sH} kind="plate" text={mine ? '' : text(num(m.vars.key))} tone={tone(num(m.vars.key))} hidden={mine} lit={m.line === 26 ? glowLevel(within(t, 0, 0.6)) - 1 : 0} />
		<Box x={cradle.value.x} y={cradle.value.y} w={cW} h={sH} kind="plate" text={plainText(num(m.vars.value))} fill={countFill(num(m.vars.value))} lit={m.line === 26 ? glowLevel(within(t, 0, 0.6)) - 1 : cmpGlow} />
		<span class="name" style:left="{cradle.key.x}px" style:top="{lane + sH / 2 + 2}px">key</span>
		<span class="name" style:left="{cradle.value.x}px" style:top="{lane + sH / 2 + 2}px">value</span>
		</div>
	{/if}
	{#if !legend}
		<Name name="targets" x={w - GUTTER + 6} y={yT} room={GUTTER - 8} />
		{#if counts.length}<Name name="targetCounts" x={w - GUTTER + 6} y={yC} room={GUTTER - 8} opacity={m.line === 23 && fresh ? within(t, 0, 0.3) : 1} />{/if}
	{/if}
	{#each [0, 1, 2] as c (c)}
		{@const x = g.carX(c)}
		<svg class="car" style:left="{x}px" width={g.carW} height={th} shape-rendering="crispEdges" aria-hidden="true">
			<rect class="deck" class:lit={c === i && lampOn > 0.5} x="0" y={deck} width={g.carW} height="4" />
			<rect class="wheel" x="5" y={deck + 5} width="6" height="6" />
			<rect class="wheel" x={g.carW - 11} y={deck + 5} width="6" height="6" />
			<line class="rail" x1={-g.gap} x2={g.carW} y1={th - 2} y2={th - 2} />
			<line class="link" x1={-g.gap} x2="0" y1={deck + 2} y2={deck + 2} />
		</svg>
		<!-- Its index stands on the car's left half, under the `targets` plate, where the `targetCounts` row leaves room. -->
		<span class="index" style:left="{g.car(c).x - 2.5 - pW / 2}px" style:top="{yC - 6}px">{c}</span>
		{@const tp = plate('targets', c)}
		{@const cp = plate('targetCounts', c)}
		{@const tr = tripOf(c)}
		{#if used(c) || (tr !== null && tr.f > 0)}
			<span class="ghost" style:left="{tp.x}px" style:top="{tp.y}px" style:width="{pW}px" style:height="{pH}px"></span>
		{:else}
			{@const pressing = stencil && stencil.row === 'targets' && stencil.d === c}
			{@const bp = beatPress('targets', c)}
			<Box x={tp.x} y={tp.y} w={pW} h={pH} kind="plate" text={plainText(targets[c])} tone={tone(targets[c])} hidden={mine && targets[c] === null} old={mine ? null : bp ? text(bp.old) : pressing ? text(stencil!.old) : null} dust={bp ? bp.dust : pressing ? press : 1} lit={bp ? 1 - bp.dust : m.line === 30 && c === i ? 1 : 0} />
		{/if}
		{#if counts.length}
			{@const pressing = stencil && stencil.row === 'targetCounts' && stencil.d === c}
			{@const bp = beatPress('targetCounts', c)}
			<Box x={cp.x} y={cp.y} w={pW} h={pH} kind="plate" text={plainText(counts[c])} fill={countFill(counts[c])} opacity={pressed(c)} old={mine ? null : bp ? text(bp.old) : pressing ? text(stencil!.old) : m.line === 23 ? '' : null} dust={bp ? bp.dust : pressing ? press : m.line === 23 ? pressed(c) : 1} lit={bp ? 1 - bp.dust : comparing && c === i ? cmpGlow : 0} />
		{/if}
	{/each}
	{#if lampX !== null && lampOn > 0}
		<span class="lamp" style:left="{lampX}px" style:top="{deck - 1}px" style:opacity={lampOn}></span>
	{/if}
	{#if comparing}
		<span class="verdict" class:yes={verdict} style:left="{g.car(i!).x}px" style:top="{lane}px" style:opacity={fresh || beat ? within(t, 0.2, 0.3) : 1}>{less ? '<' : '>'} {verdict}</span>
	{:else if lastVerdict}
		<span class="verdict" class:yes={lastVerdict.yes} style:left="{g.car(lastVerdict.c).x}px" style:top="{lane}px" style:opacity={1 - within(t, 0, 0.3)}>{less ? '<' : '>'} {lastVerdict.yes}</span>
	{/if}
	{#if crane}
		<Hook x={crane.x} y={crane.y} rail={RAIL} w={w - GUTTER} busy={crane.busy} />
	{/if}
	{#each trips as c (c)}
		{@const trip = tripOf(c)!}
		{#if trip.f > 0 && trip.f < 1}
			<!-- Set into the plate: it fades into the plate over the last of the lowering, keeping its size so its code stays whole. -->
			{@const sink = within(trip.f, 0.86, 0.14)}
			<!-- Its glow fades out as it is lowered toward the plate, gone before it touches, so no halo is cut off by the plate edge. -->
			{@const glow = 1 - within(trip.f, 0.66, 0.2)}
			<Box x={trip.p.x} y={trip.p.y} w={pW} h={pH} kind="plate" text={mine ? '' : text(targets[c])} tone={tone(targets[c])} hidden={mine} lit={glow} light={pick} opacity={1 - sink} />
		{/if}
	{/each}
	{#if stencil && carry > 0 && press < 0.2}
		{@const p = hoist(stencil.from, stencil.to, carry, { clear: lane })}
		<Box x={p.x} y={p.y} w={pW * 0.9} h={sH} kind="plate" text={plainText(stencil.value)} tone={stencil.row === 'targets' ? tone(stencil.value) : null} hidden={mine && stencil.value === null} fill={stencil.row === 'targetCounts' ? countFill(stencil.value) : null} lit={0.9} opacity={1 - within(press, 0, 0.2)} />
	{/if}
</div></div>

{#if legend}
	<!-- Which plate is which, under the train: the upper left one is `targets`, the lower right one `targetCounts`. -->
	<!-- It goes with the train: it fades as the train pulls out, before the floor above grows into its place. -->
	<span class="legend" style:right="6px" style:top="{th + 8}px" style:opacity={view.leaving ? 1 - within(view.t, 0, 0.3) : view.entering ? within(view.t, 0.5, 0.5) : 1}>
		<span class="key"><svg width="13" height="11" aria-hidden="true"><rect class="on" x="0.5" y="0.5" width="6" height="4" /><rect x="6.5" y="6.5" width="6" height="4" /></svg>targets</span>
		{#if counts.length}<span class="key" style:opacity={m.line === 23 && fresh ? within(t, 0, 0.3) : 1}><svg width="13" height="11" aria-hidden="true"><rect x="0.5" y="0.5" width="6" height="4" /><rect class="on" x="6.5" y="6.5" width="6" height="4" /></svg>targetCounts</span>{/if}
	</span>
{/if}

<style>
	/* The track's window: the train rolls in and out through its side edges, never past them. */
	.window {
		position: absolute;
		inset: 0;
		overflow-x: clip;
	}
	.train {
		position: absolute;
		inset: 0;
	}
	.car {
		position: absolute;
		top: 0;
		overflow: visible;
	}
	.deck {
		fill: color-mix(in srgb, var(--cool-mid) 18%, var(--bg));
		stroke: var(--cool-mid);
		transition: stroke 250ms var(--ease-out);
	}
	.deck.lit {
		stroke: var(--warm-a);
	}
	.wheel {
		fill: var(--bg);
		stroke: var(--cool-b);
	}
	.rail {
		stroke: var(--line);
		stroke-width: 2;
	}
	.link {
		stroke: var(--dim);
		stroke-width: 2;
	}
	.cradle {
		position: absolute;
		inset: 0;
	}
	.label,
	.name,
	.index {
		position: absolute;
		font-family: var(--mono);
		font-size: 11px;
		line-height: 12px;
		color: var(--cool-b);
		white-space: nowrap;
	}
	.label {
		transform: translateY(-50%);
	}
	.name,
	.index {
		color: var(--dim);
		font-size: 10px;
	}
	.name {
		transform: translateX(-50%);
	}
	.index {
		transform: translateX(-50%);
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
	.ghost {
		position: absolute;
		transform: translate(-50%, -50%);
		box-sizing: border-box;
		border: 1px dashed var(--line);
	}
	/* The lamp on car i's deck: a warm light with a soft glow. */
	.lamp {
		position: absolute;
		width: 10px;
		height: 4px;
		transform: translate(-50%, 0);
		background: var(--warm-a);
		box-shadow: 0 0 10px rgba(255, 226, 122, 0.7);
	}
	.verdict {
		position: absolute;
		transform: translate(-50%, -50%);
		font-family: var(--pixel);
		font-size: 16px;
		line-height: 1;
		color: var(--dim);
	}
	.verdict.yes {
		color: var(--warm-a);
	}
	@media (prefers-reduced-motion: reduce) {
		.deck {
			transition: none;
		}
	}
</style>

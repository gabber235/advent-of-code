<script lang="ts">
	import { easeIn, easeOut, glowLevel } from '#lib/replay/index.js';
	import type { ActorView } from '#lib/replay/stage/index.js';
	import Box from './Box.svelte';
	import Engine from './Engine.svelte';
	import Hook from './Hook.svelte';
	import { cars, ENGINE_X, engineWidth, field, loadWidth } from './cars';
	import { enginePlate } from './train';
	import { pickLight, toneOf } from './tone';
	import { moment, num, partId, route, swing, within, type Point } from './world';

	/**
	 * v3's `result` on the engine's plate. `result = 1` chalks a 1 on it (line 39); each pass of the
	 * product loop has the shed's crane (drawn here from the first product step, so it can reach down
	 * into the plate) lift the code off car `i`'s `targets` plate, carry it along the lane over the
	 * train and set it into the engine's plate, which turns over to the new product (41). The return
	 * lights the head lamp and holds (43). Part 2 does the same from the last three cars before the first
	 * empty one (78, 79, 83). On the developer's input codes and products are sealed: one colour, nothing written.
	 */
	let { view }: { view: ActorView } = $props();

	const m = $derived(moment(view));
	const t = $derived(view.leaving ? 1 : view.t);
	const fresh = $derived(view.prev.index === view.now.index - 1 && !view.leaving);
	const w = $derived(view.size.w);
	const h = $derived(view.size.h);
	const mine = $derived(view.mine);
	// On a phone a little narrower, so a code lowered into its plate passes left of the first car above.
	const engineW = $derived(engineWidth(w));
	const ep = $derived(enginePlate(ENGINE_X, engineW, h));
	const plateIn = $derived({ x: ep.x, y: ep.y });

	const multiplying = $derived(m.line === 41 || m.line === 79);
	const finishing = $derived(m.line === 43 || m.line === 83);
	const result = $derived(num(m.vars.result));
	const before = $derived(num(m.prev.result));
	/** Each product trip: the hook goes over to the car (to 0.38), carries the code into the plate (to 0.94), then the plate turns over; the two long legs keep the hook under about 3 px a ms. */
	const REACH = 0.38;
	const CARRY = 0.94;
	const plate = $derived(multiplying && fresh && t < CARRY ? before : result);
	const car = $derived(m.line === 79 ? num(m.vars.j) : num(m.vars.i));
	const code = $derived(num(m.line === 79 ? m.vars['targets[j]'] : m.vars['targets[i]']));
	const lamp = $derived(finishing ? (fresh ? glowLevel(within(t, 0, 0.6)) : 1) : 0);

	// ---- The train above, in this box ----
	const me = $derived(view.place(view.actor.id) ?? view.rect);
	const box = $derived(view.place(partId('cars', m.part)));
	const n = $derived(num(m.vars.lines) ?? 0);
	const shift = $derived(box ? { x: box.x - me.x, y: box.y - me.y } : { x: 0, y: -h });
	const g = $derived(box && n ? cars(box.w, box.h, n) : null);
	const inBox = (p: Point): Point => ({ x: p.x + shift.x, y: p.y + shift.y });
	const plateOf = (c: number): Point => {
		if (!box || !g) return { x: plateIn.x, y: -40 };
		return inBox(mine ? field(box.w, box.h, n).at(c, 'targets') : g.at(c, 'targets'));
	};
	const loadH = $derived(g ? Math.min(g.pH, 24) : 20);
	const loadW = $derived(loadWidth(w));
	const hookOver = (p: Point): Point => ({ x: p.x, y: p.y - loadH / 2 - 3 });
	const railY = $derived(g ? shift.y + g.rail : -h);
	const lane = $derived(g ? shift.y + g.lane : -20);

	/** Whether a product step already ran in this part before this one: then the hook rests over the plate. */
	const carried = $derived(view.steps.slice(0, m.i).some((s) => s.part === m.part && (s.line === 41 || s.line === 79)));
	const ownsCrane = $derived(multiplying || carried);
	const restIn = $derived.by((): Point => {
		if (carried) return hookOver(plateIn);
		if (!g) return hookOver(plateIn);
		return inBox({ x: g.hold.x, y: g.hold.y - g.cH / 2 - 3 });
	});
	const trip = $derived.by(() => {
		if (!multiplying || car === null) return null;
		const from = plateOf(car);
		const f = fresh ? within(t, REACH, CARRY - REACH) : 1;
		return { from, f, reach: fresh ? within(t, 0, REACH) : 1, p: route([from, { x: from.x, y: lane }, { x: plateIn.x, y: lane }, plateIn], f) };
	});
	const crane = $derived.by((): { x: number; y: number; busy: number } | null => {
		if (!ownsCrane) return null;
		if (!trip) return { ...restIn, busy: 0 };
		if (trip.reach < 1) return { ...swing(restIn, hookOver(trip.from), lane - loadH, trip.reach), busy: 0.4 };
		return { ...hookOver(trip.p), busy: trip.f < 1 ? 1 : 0 };
	});
	const craneLevel = $derived(view.leaving ? 1 - within(view.t, 0, 0.4) : 1);

	/** It rolls in from the right end of its track at speed and brakes to rest (its nose shows at once), and leaves out to the left; its track window clips it at the box edges. */
	const shiftX = $derived(view.entering ? (1 - within(view.t, 0, 1)) ** 2 * (w - 6) : view.leaving ? -easeIn(within(view.t, 0, 1)) * (w + 40) : 0);
</script>

<div class="window"><div class="engine3" style:transform="translateX({shiftX}px)">
	<Engine x={ENGINE_X} w={engineW} {h} value={plate} name="result" hidden={mine && 'result' in m.vars && plate !== 1} {lamp} />
	<span class="rail" style:left="{ENGINE_X + engineW}px" style:top="{h - 4}px" style:width="{Math.max(0, w - engineW - ENGINE_X - 4)}px"></span>
</div></div>
{#if crane}
	<div class="crane" style:opacity={craneLevel}>
		<div class="rig" style:transform="translateX({shift.x}px)">
			<Hook x={crane.x - shift.x} y={crane.y} rail={railY} w={box?.w ?? w} busy={crane.busy} />
		</div>
		{#if trip && trip.f > 0 && trip.f < 1}
			<!-- Set into the plate: it fades into the plate over the last of the lowering, keeping its size so its code stays whole. -->
			{@const sink = within(trip.f, 0.86, 0.14)}
			<!-- Its glow fades out as it is lowered toward the plate, gone before it touches, so no halo is cut off by the plate edge. -->
			{@const glow = 1 - within(trip.f, 0.66, 0.2)}
			<Box x={trip.p.x} y={trip.p.y} w={loadW} h={loadH} kind="plate" text={mine ? '' : String(code ?? '')} tone={mine ? null : toneOf(view.steps, code)} hidden={mine} lit={glow} light={pickLight(m.part)} opacity={1 - sink} />
		{/if}
	</div>
{/if}

<style>
	/* The track's window: the engine rolls in and out through its side edges, never past them. */
	.window {
		position: absolute;
		inset: 0;
		overflow-x: clip;
	}
	.engine3,
	.crane,
	.rig {
		position: absolute;
		inset: 0;
	}
	.crane {
		pointer-events: none;
	}
	.rail {
		position: absolute;
		height: 2px;
		background: var(--line);
	}
</style>

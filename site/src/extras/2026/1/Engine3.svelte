<script lang="ts">
	import { easeIn, easeInOut, glowLevel } from '#lib/replay/index.js';
	import type { ActorView } from '#lib/replay/stage/index.js';
	import Box from './Box.svelte';
	import Engine from './Engine.svelte';
	import Hook from './Hook.svelte';
	import { cars, field } from './cars';
	import { enginePlate } from './train';
	import { moment, num, route, swing, within, type Point } from './world';

	/**
	 * v3's `result` on the engine's plate. `result = 1` chalks a 1 on it (line 39); each pass of the
	 * product loop has the shed's crane (drawn here from the first product step, so it can reach down
	 * into the plate) lift the code off car `i`'s `targets` plate, carry it along the lane over the
	 * train and set it into the engine's plate, which turns over to the new product (41). The return
	 * lights the head lamp and holds (43). Part 2 does the same from the last three cars before the first
	 * empty one (78, 79, 83). On the developer's input codes and products are hidden.
	 */
	let { view }: { view: ActorView } = $props();

	const m = $derived(moment(view));
	const t = $derived(view.leaving ? 1 : view.t);
	const fresh = $derived(view.prev.index === view.now.index - 1 && !view.leaving);
	const w = $derived(view.size.w);
	const h = $derived(view.size.h);
	const mine = $derived(view.mine);
	// On a phone a little narrower, so a code lowered into its plate passes left of the first car above.
	const engineW = $derived(w < 520 ? 110 : Math.max(124, Math.min(150, w * 0.24)));
	const ep = $derived(enginePlate(4, engineW, h));
	const plateIn = $derived({ x: ep.x, y: ep.y });

	const multiplying = $derived(m.line === 41 || m.line === 79);
	const finishing = $derived(m.line === 43 || m.line === 83);
	const result = $derived(num(m.vars.result));
	const before = $derived(num(m.prev.result));
	/** Each product trip: the hook goes over to the car (to 0.3), carries the code into the plate (to 0.75), then the plate turns over. */
	const REACH = 0.3;
	const CARRY = 0.75;
	const plate = $derived(multiplying && fresh && t < CARRY ? before : result);
	const car = $derived(m.line === 79 ? num(m.vars.j) : num(m.vars.i));
	const code = $derived(num(m.line === 79 ? m.vars['targets[j]'] : m.vars['targets[i]']));
	const lamp = $derived(finishing ? (fresh ? glowLevel(within(t, 0, 0.6)) : 1) : 0);

	// ---- The train above, in this box ----
	const me = $derived(view.place(view.actor.id) ?? view.rect);
	const box = $derived(view.place('cars'));
	const n = $derived(num(m.vars.lines) ?? 0);
	const shift = $derived(box ? { x: box.x - me.x, y: box.y - me.y } : { x: 0, y: -h });
	const g = $derived(box && n ? cars(box.w, box.h, n) : null);
	const inBox = (p: Point): Point => ({ x: p.x + shift.x, y: p.y + shift.y });
	const plateOf = (c: number): Point => {
		if (!box || !g) return { x: plateIn.x, y: -40 };
		return inBox(mine ? field(box.w, box.h, n).at(c, 'targets') : g.at(c, 'targets'));
	};
	const loadH = $derived(g ? Math.min(g.pH, 24) : 20);
	const loadW = $derived(w < 520 ? 22 : 30);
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

	const roll = $derived(view.entering ? 1 - easeInOut(within(view.t, 0, 1)) : view.leaving ? -easeIn(within(view.t, 0, 1)) : 0);
</script>

<div class="engine3" style:transform="translateX({roll * (w + 40)}px)">
	<Engine x={4} w={engineW} {h} value={plate} name="result" hidden={mine && 'result' in m.vars && plate !== 1} {lamp} />
	<span class="rail" style:left="{engineW + 4}px" style:top="{h - 4}px" style:width="{Math.max(0, w - engineW - 8)}px"></span>
</div>
{#if crane}
	<div class="crane" style:opacity={craneLevel}>
		<div class="rig" style:transform="translateX({shift.x}px)">
			<Hook x={crane.x - shift.x} y={crane.y} rail={railY} w={box?.w ?? w} busy={crane.busy} />
		</div>
		{#if trip && trip.f > 0 && trip.f < 1}
			<!-- Set into the plate: it shrinks into the slot over the last of the lowering. -->
			{@const sink = within(trip.f, 0.86, 0.14)}
			<Box x={trip.p.x} y={trip.p.y} w={loadW * (1 - 0.4 * sink)} h={loadH * (1 - 0.4 * sink)} kind="plate" text={mine ? '' : String(code ?? '')} hidden={mine} lit={0.9} opacity={1 - sink} />
		{/if}
	</div>
{/if}

<style>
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

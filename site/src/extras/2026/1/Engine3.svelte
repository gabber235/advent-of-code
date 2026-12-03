<script lang="ts">
	import { easeIn, easeInOut, easeOut, glowLevel } from '#lib/replay/index.js';
	import type { ActorView } from '#lib/replay/stage/index.js';
	import Box from './Box.svelte';
	import Engine from './Engine.svelte';
	import { cars, field, focusOf } from './cars';
	import { mix, moment, num, within } from './world';

	/**
	 * v3's `result` on the engine's plate. `result = 1` chalks a 1 on it (line 39); each pass of the
	 * product loop couples a car on: its code lifts off the car's `targets` plate and drops into the
	 * engine's plate, which turns over to the new product (41). The return lights the head lamp and
	 * holds (43). Part 2 does the same from the last three cars before the first empty one (78, 79, 83).
	 * On the developer's input codes and products are hidden.
	 */
	let { view }: { view: ActorView } = $props();

	const m = $derived(moment(view));
	const t = $derived(view.leaving ? 1 : view.t);
	const fresh = $derived(view.prev.index === view.now.index - 1);
	const w = $derived(view.size.w);
	const h = $derived(view.size.h);
	const mine = $derived(view.mine);
	const engineW = $derived(Math.max(124, Math.min(150, w * 0.24)));

	const multiplying = $derived(m.line === 41 || m.line === 79);
	const finishing = $derived(m.line === 43 || m.line === 83);
	const result = $derived(num(m.vars.result));
	const before = $derived(num(m.prev.result));
	const plate = $derived(multiplying && fresh && t < 0.75 ? before : result);
	const car = $derived(m.line === 79 ? num(m.vars.j) : num(m.vars.i));
	const code = $derived(num(m.line === 79 ? m.vars['targets[j]'] : m.vars['targets[i]']));
	const lamp = $derived(finishing ? (fresh ? glowLevel(within(t, 0, 0.6)) : 1) : 0);

	const plateAt = $derived({ x: 4 + engineW / 2 - 8, y: h * 0.42 });
	const me = $derived(view.place(view.actor.id) ?? view.rect);
	/** The code in flight from its car to the plate: up out of the train, across, down into the slot. */
	const flight = $derived.by(() => {
		if (!multiplying || car === null || !fresh || t >= 0.75) return null;
		const r = view.place('cars');
		const n = num(m.vars.lines) ?? 0;
		let from = { x: plateAt.x, y: -40 };
		if (r && n) {
			if (mine) {
				const p = field(r.w, r.h, n).at(car);
				from = { x: r.x + p.x - me.x, y: r.y + p.y - me.y };
			} else {
				const g = cars(r.w, r.h, n);
				const p = g.at(car, g.scroll(focusOf(m.line, m.vars)));
				from = { x: r.x + p.x - me.x, y: r.y + p.y - me.y };
			}
		}
		const f = within(t, 0, 0.75);
		// Lifted off the plate, it falls to the engine: across easing out, down speeding up.
		return { x: mix(from.x, plateAt.x, easeOut(f)), y: mix(from.y, plateAt.y, easeIn(f)), k: f };
	});

	const roll = $derived(view.entering ? 1 - easeOut(within(view.t, 0, 1)) : view.leaving ? -easeIn(within(view.t, 0, 1)) : 0);
	const ease = easeInOut;
</script>

<div class="engine3" style:transform="translateX({roll * (w + 40)}px)">
	<Engine x={4} w={engineW} {h} value={plate} name="result" hidden={mine && 'result' in m.vars && plate !== 1} {lamp} />
	<span class="rail" style:left="{engineW + 4}px" style:top="{h - 4}px" style:width="{Math.max(0, w - engineW - 8)}px"></span>
	{#if flight}
		<Box x={flight.x} y={flight.y} w={40 * (1 - 0.3 * ease(flight.k))} h={22 * (1 - 0.3 * ease(flight.k))} kind="plate" text={mine ? '' : String(code ?? '')} hidden={mine} lit={0.9} />
	{/if}
</div>

<style>
	.engine3 {
		position: absolute;
		inset: 0;
	}
	.rail {
		position: absolute;
		height: 2px;
		background: var(--line);
	}
</style>

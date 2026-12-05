<script lang="ts">
	import { Counter, Redact, arc, easeInOut, easeOut, glowLevel } from '#lib/replay/index.js';
	import type { ActorView } from '#lib/replay/stage/index.js';
	import { wave } from '#lib/replay/stage/index.js';
	import { LABEL, chipBox, within } from './layout';
	import { countsAt, key, type Pos } from './survey';

	/**
	 * The finish of a part: `sumOf` adds up every tree's count. Each count lifts out of its chip, one
	 * after another, and drops into the sum, which rolls up; then the sum flares once, like a result
	 * printed to the terminal. Hidden on the developer's input.
	 */
	let { view }: { view: ActorView } = $props();

	const value = $derived(typeof view.actor.value === 'number' ? view.actor.value : null);
	const part = $derived((view.leaving ? view.prev.part : view.now.part) ?? 1);
	const index = $derived(view.leaving ? view.prev.index : view.now.index);
	const t = $derived(view.entering ? view.t : 1);
	/** The answer fits the band under the title, however short the band is (a phone). */
	const font = $derived(Math.max(14, Math.min(32, (view.size.h - LABEL) * 0.72)));

	/** The trees with a count above zero, where their chips stand, to lift the counts out of them. */
	const flights = $derived.by(() => {
		if (value === null || view.mine) return [];
		const trees = view.now.actors.find((a) => a.kind === 'trees');
		const rect = trees ? view.place(trees.id) : null;
		const list = trees && Array.isArray(trees.value) ? (trees.value as Pos[]) : null;
		if (!rect || !list) return [];
		const counts = countsAt(view.steps, index);
		const box = chipBox(list.length, rect);
		return list
			.map((p, i) => ({ n: counts.get(key(p)) ?? 0, from: box.at(i) }))
			.filter((f) => f.n > 0)
			.map((f) => ({ n: f.n, x: rect.x - view.rect.x + f.from.x + box.w * 0.3, y: rect.y - view.rect.y + f.from.y }));
	});
	const target = $derived({ x: view.size.w / 2 + font * 1.2, y: LABEL + (view.size.h - LABEL) / 2 });
	/** Each count's flight, spread over the first 70% of the move. */
	const legs = $derived(flights.map((_, i) => wave(within(t, 0, 0.75), i, flights.length, { flight: 0.45, gap: 0.12 })));
	const landed = $derived(flights.reduce((sum, f, i) => sum + (legs[i] >= 1 ? f.n : 0), 0));
	const shown = $derived(t >= 1 || !flights.length ? (value ?? 0) : landed);
	/** Until the first count lands the sum is not there yet: a cursor waits where it will print. */
	const waiting = $derived(t < 1 && flights.length > 0 && legs.every((k) => k < 1));
	/** The cursor makes way for the first count as it drops in, so the two never sit on each other. */
	const cursor = $derived(flights.length ? 1 - easeOut(within(legs[0], 0.55, 0.35)) : 1);
	const land = $derived(view.entering ? easeOut(within(view.t, 0, 0.3)) : 1);
	const flare = $derived(view.entering ? glowLevel(within(view.t, 0.75, 0.25)) : 1);
	const fade = $derived(view.leaving ? 1 - within(view.t, 0, 0.6) : 1);
</script>

<div class="result" style:opacity={fade}>
	<span class="label">return sumOf<span class="type"> · part {part}</span></span>
	<div class="answer" style:top="{target.y}px" style:font-size="{font}px" style:opacity={land} style:filter={flare > 1 ? `brightness(${flare})` : null}>
		<span class="arrow">part {part} =</span>
		{#if value !== null && !view.mine && waiting}
			<!-- The fade sits on a wrapper: the blink animates the cursor's own opacity. -->
			<span style:opacity={cursor < 1 ? cursor : null}><span class="cursor" style:font-size="{font * 0.9}px">_</span></span>
		{:else if value !== null && !view.mine}
			<Counter value={shown} size={font * 0.9} tone="warm" />
		{:else}
			<Redact hidden width={4} />
		{/if}
	</div>
	{#each flights as f, i (i)}
		{@const k = legs[i]}
		{#if k > 0 && k < 1}
			{@const p = arc(f, target, easeInOut(k), 50)}
			<!-- It sinks into the sum as it lands, so it never sits on the digits it adds to. -->
			<span class="count" style:left="{p.x}px" style:top="{p.y}px" style:opacity={1 - within(k, 0.6, 0.25)}>{f.n}</span>
		{/if}
	{/each}
</div>

<style>
	.result {
		position: absolute;
		inset: 0;
		border: 1px solid color-mix(in srgb, var(--warm-a) 40%, transparent);
		overflow: visible;
	}
	.label {
		position: absolute;
		left: 8px;
		top: 4px;
		font-family: var(--mono);
		font-size: 12px;
		color: var(--cool-b);
		white-space: nowrap;
	}
	.type {
		color: var(--dim);
	}
	.answer {
		position: absolute;
		left: 50%;
		transform: translate(-50%, -50%);
		display: inline-flex;
		align-items: center;
		gap: 12px;
		font-family: var(--pixel);
		color: var(--warm-a);
		text-shadow: 0 0 10px rgba(255, 226, 122, 0.5);
		white-space: nowrap;
	}
	.arrow {
		color: var(--cool-b);
		font-size: 0.75em;
	}
	/* A terminal cursor blinking in steps while the counts fly in. */
	.cursor {
		color: var(--cool-b);
		line-height: 1;
		animation: blink 1s steps(1) infinite;
	}
	@keyframes blink {
		50% {
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.cursor {
			animation: none;
		}
	}
	.count {
		position: absolute;
		transform: translate(-50%, -50%);
		font-family: var(--pixel);
		font-size: 20px;
		line-height: 1;
		color: var(--violet-a);
		text-shadow: 0 0 8px color-mix(in srgb, var(--violet-a) 60%, transparent);
		pointer-events: none;
	}
</style>

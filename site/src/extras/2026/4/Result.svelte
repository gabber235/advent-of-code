<script lang="ts">
	import { Counter, Redact, easeInOut, glowLevel } from '#lib/replay/index.js';
	import type { ActorView } from '#lib/replay/stage/index.js';
	import { toneOf } from './colors';
	import { containerAt, containerCount, deckAt, FINISH, flightOf, LABEL, SNIP, stampAt, TAG_HOP, within } from './deck';

	/**
	 * The finish of a part. The box draws itself in like a beam tracing its frame. In part 1 the size
	 * tags, hovering over their containers, fly in one after another and post into a slot beside the
	 * number, which counts each one in as it lands (`sumOf`); in part 2 the printer's stamped tag flies
	 * in the same way. No tag ever crosses the digits. The number flares once, like a result printed to
	 * the terminal, and holds. Hidden on the developer's input.
	 */
	let { view }: { view: ActorView } = $props();

	const part = $derived(view.leaving ? view.prev.part : view.now.part);
	const deck = $derived(deckAt(view.steps, view.leaving ? view.prev.index : view.now.index));
	const value = $derived(typeof view.actor.value === 'number' ? view.actor.value : null);
	/**
	 * Part 2's answer: the result enters on `return size` (41), as the blade snips, and the code's
	 * `minPatternLength()` arrives a step later; until then it is the size the printer hands over.
	 */
	const size = $derived(value ?? (deck.size > 0 ? deck.size : null));
	/** Part 2's tag leaves the stamp and posts in a 200 to 400 ms trip of the snip's long hold. */
	const PART2_FLIGHT = [SNIP.flight, 0.16] as const;
	const n = $derived(Math.max(1, containerCount(view.steps)));
	const self = $derived(view.place(view.actor.id));

	/** The answer fits the box, however narrow (a phone). */
	const font = $derived(Math.max(14, Math.min(34, (view.size.w - 24) / 4, (view.size.h - LABEL) * 0.42)));
	const centre = $derived({ x: view.size.w / 2, y: LABEL + (view.size.h - LABEL) / 2 });
	/**
	 * The slot tags post into: beside the number on its left, clear of its widest (four places, or the
	 * wider redaction block on the developer's input) with room for a tag pushed in.
	 */
	const slot = $derived({ x: Math.max(18, centre.x - font * (view.mine ? 1.8 : 1.2) - 28), y: centre.y });

	/**
	 * A tag at `f` of its trip, then pushed into the slot (it narrows into the slot's edge). It swings
	 * across low and rises into the slot from below (a curve bent toward the slot's column), so it
	 * reaches the number's height only at the slot, never over the digits.
	 */
	function trip(from: { x: number; y: number }, f: number) {
		const k = easeInOut(f / 0.8);
		const bend = { x: slot.x, y: from.y };
		const p = { x: (1 - k) ** 2 * from.x + 2 * k * (1 - k) * bend.x + k * k * slot.x, y: (1 - k) ** 2 * from.y + 2 * k * (1 - k) * bend.y + k * k * slot.y };
		const push = within(f, 0.8, 0.2);
		return { x: p.x + push * 6, y: p.y, squeeze: 1 - push, o: 1 - 0.6 * push };
	}

	/** Each tag on its way in: part 1's from over its container's roof, part 2's from the printer's stamp. */
	const flights = $derived.by(() => {
		if (!view.entering || !self) return [];
		const out: { x: number; y: number; o: number; squeeze: number; value: number | null; key: number; tone: string }[] = [];
		if (part === 1) {
			const yard = view.place('yard');
			if (!yard) return [];
			deck.tags.forEach((size, k) => {
				if (size == null) return;
				const f = flightOf(view.t, k, n);
				if (f <= 0 || f >= 1) return;
				const c = containerAt(k, n, yard.w, yard.h);
				const from = { x: yard.x + c.tag.x - self.x, y: yard.y + c.tag.y - TAG_HOP - self.y };
				out.push({ ...trip(from, f), value: size, key: k, tone: toneOf(k) });
			});
		} else {
			const printer = view.place('printer');
			const f = within(view.t, ...PART2_FLIGHT);
			if (!printer || f <= 0 || f >= 1) return [];
			const s = stampAt(view.steps, deck, view.mine, printer.w, printer.h);
			out.push({ ...trip({ x: printer.x + s.x - self.x, y: printer.y + s.y - self.y }, f), value: view.mine ? null : size, key: 0, tone: 'var(--warm-a)' });
		}
		return out;
	});

	/**
	 * What has landed so far: part 1 counts each tag in the moment it reaches the slot and starts to push
	 * in, so the number rolls while the tag posts, never a beat after it.
	 */
	const landed = $derived.by(() => {
		if (!view.entering) return part === 2 ? size : value;
		if (part === 1) return deck.tags.reduce<number>((a, size, k) => a + (size != null && flightOf(view.t, k, n) >= 0.8 ? size : 0), 0);
		return within(view.t, ...PART2_FLIGHT) >= 0.8 ? size : null;
	});
	/**
	 * The frame draws in first, the moment the result enters, so its band never stands empty: in part 1
	 * as the first tags set off, in part 2 while the blade cuts and the cartridges gather.
	 */
	const frameAt = $derived<[number, number]>(part === 1 ? [0, FINISH.frame] : [0, 0.2]);
	const draw = $derived(view.entering ? easeInOut(within(view.t, frameAt[0], frameAt[1])) : 1);
	const ink = $derived(view.entering ? within(view.t, frameAt[0] + (frameAt[1] * 2) / 3, frameAt[1] / 2) : 1);
	const lastLanding = $derived(part === 1 ? FINISH.end : PART2_FLIGHT[0] + PART2_FLIGHT[1]);
	const flare = $derived(view.entering ? glowLevel(within(view.t, lastLanding - 0.02, 0.2)) : 1);
	const fade = $derived(view.leaving ? 1 - within(view.t, 0, 0.6) : 1);
	/** Part 2's number glows up on the terminal as its tag posts, over a short beat rather than at once. */
	const arrive = $derived(part === 2 && view.entering ? within(view.t, PART2_FLIGHT[0] + PART2_FLIGHT[1] * 0.8, 0.06) : 1);
</script>

<div class="result" style:opacity={fade}>
	<span class="frame" style:transform="scaleX({draw})" style:opacity={draw > 0 ? 1 : 0}></span>
	<span class="label" style:opacity={ink}>return<span class="type"> · part {part}</span></span>
	<span class="slot" style:left="{slot.x + 9}px" style:top="{slot.y}px" style:height="{font * 0.7}px" style:opacity={ink * 0.8}></span>
	<!-- Part 2's number is printed when its tag posts; before that only the slot waits. Hidden only on the developer's input. -->
	{#if view.mine || landed !== null}
		<div class="answer" style:left="{centre.x}px" style:top="{centre.y}px" style:font-size="{font}px" style:opacity={view.mine ? ink : ink * arrive} style:filter={flare > 1 ? `brightness(${flare})` : null}>
			{#if view.mine}
				<Redact hidden width={4} />
			{:else}
				<Counter value={landed ?? 0} size={font * 0.9} />
			{/if}
		</div>
	{/if}
	{#each flights as f (f.key)}
		<span class="tag" style:--tone={f.tone} style:left="{f.x}px" style:top="{f.y}px" style:opacity={f.o} style:transform="translate(-50%, -50%) scaleX({f.squeeze})">
			{#if f.value === null}<Redact hidden width={2} />{:else}{f.value}{/if}
		</span>
	{/each}
</div>

<style>
	.result {
		position: absolute;
		inset: 0;
	}
	.frame {
		position: absolute;
		inset: 0;
		border: 1px solid color-mix(in srgb, var(--warm-a) 40%, transparent);
		transform-origin: 0 50%;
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
		transform: translate(-50%, -50%);
		font-family: var(--pixel);
		color: var(--warm-a);
		text-shadow: 0 0 10px rgba(255, 226, 122, 0.5);
		white-space: nowrap;
	}
	/* The slot tags post into: a short upright line on the number's left. */
	.slot {
		position: absolute;
		width: 2px;
		transform: translateY(-50%);
		background: color-mix(in srgb, var(--warm-a) 55%, transparent);
	}
	.tag {
		position: absolute;
		z-index: 5;
		min-width: 14px;
		padding: 0 3px;
		box-sizing: border-box;
		transform-origin: 100% 50%;
		font-family: var(--pixel);
		/* The same tag as on the container's roof and at the stamp, so a hand over never changes its size. */
		font-size: 15px;
		line-height: 14px;
		text-align: center;
		color: var(--tone);
		border: 1px solid var(--tone);
		background: rgba(4, 17, 10, 0.95);
	}
</style>

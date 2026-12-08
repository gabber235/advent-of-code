<script lang="ts">
	import { Redact, arc, lerp, easeIn, easeInOut, easeOut, flareFilter, glowLevel, within } from '#lib/replay/index.js';
	import { ActorTitle, TITLE, wave, type ActorView } from '#lib/replay/stage/index.js';
	import { grouped, lengthOf, lettersAt, seedSize } from './model';
	import { reachAt, ribbonGeometry } from './ribbon';

	/**
	 * The password tray: `length` empty slots, one per call of `letterAt` in the `map`. The slot `it`
	 * lights warm while its letter is traced (its position in the title); when the code reads the seed
	 * cell (24), the letter lifts out of the ribbon's head and drops into its slot, which turns hot. After
	 * the last letter the slots slide together into one word (`joinToString("")`), which lifts off into
	 * the result as the part returns. Letters are hidden on the developer's input; the slots still fill.
	 */
	let { view }: { view: ActorView } = $props();

	const part = $derived((view.leaving ? view.prev.part : view.now.part) ?? 1);
	const index = $derived(view.leaving ? view.prev.index : view.now.index);
	const step = $derived(view.steps[view.now.index]);
	const line = $derived(step?.line ?? 0);
	const t = $derived(view.entering || view.leaving ? 1 : view.t);

	const length = $derived(lengthOf(view.steps));
	const letters = $derived(lettersAt(view.steps, index).filter((l) => l.part === part));
	const current = $derived(letters.at(-1));
	const joined = $derived(view.leaving || (line === 27 && step?.part === part && 'password' in step.data));
	const joinT = $derived(view.leaving ? 1 : joined ? easeInOut(t) : 0);

	const body = $derived({ y: TITLE, h: view.size.h - TITLE });
	const cell = $derived(Math.max(12, Math.min(30, body.h - 8, (view.size.w - 24) / (length * 1.25))));
	const gap = $derived(Math.max(2, cell * 0.25) * (1 - joinT));
	const rowW = $derived(length * cell + (length - 1) * gap);
	const x0 = $derived((view.size.w - rowW) / 2);
	const y = $derived(body.y + body.h / 2);
	const slotX = (i: number) => x0 + i * (cell + gap) + cell / 2;

	/** The letter dropping in on line 24: it lifts out of the seed cell on the ribbon and arcs into its slot. */
	const flight = $derived.by(() => {
		if (line !== 24 || !current || current.landed === null || t >= 1 || view.leaving) return null;
		const box = view.place('ribbon');
		if (!box) return null;
		const g = ribbonGeometry(box, seedSize(view.steps), reachAt(view.steps, view.now.index, 1));
		const from = { x: box.x - view.rect.x + g.x0 + (current.landed - 0.5) * g.cell, y: box.y - view.rect.y + g.top + g.tapeH / 2 };
		const to = { x: slotX(current.it), y };
		// It lifts off at once, at the seed cell's own size, and grows to the slot's on the way.
		const k = within(t, 0, 0.75);
		return { p: arc(from, to, easeInOut(k), 40), k, size: g.cell };
	});
	const landedFlare = $derived(line === 24 && !view.leaving ? glowLevel(within(t, 0.85, 0.15)) : 1);

	const note = $derived.by(() => {
		if (!current || joined || current.letter !== undefined) return undefined;
		// Written out whole (part 2's fifteen digits too), on the same scale as every other position.
		return `letterAt(${grouped(current.pos)})`;
	});
	/**
	 * When the ribbon arrives on the same step, its seed cells fly out of the card down through this band
	 * (the first 55% of its entrance). The band spans the stage, slots and all, so there is no way around
	 * it: the tray's title and slots wait until the last cell has passed, then rise. Part 2's tray enters
	 * with the ribbon already on stage and rises at once.
	 */
	const withRibbon = $derived(view.entering && !view.prev.actors.some((a) => a.id === 'ribbon') && view.now.actors.some((a) => a.id === 'ribbon'));
	const rise0 = $derived(withRibbon ? within(view.timeOf('ribbon'), 0.55, 0.45) : view.t);
	const enterK = (i: number) => (view.entering ? easeOut(wave(rise0, i, length, { flight: 0.5, gap: 0.06 })) : 1);
	/**
	 * Leaving at a return: the result is born in this same band, its answer growing in where the joined
	 * word stands, so the word lifts a little and fades into it (a crossfade on one spot, never a drift
	 * over another actor). The title goes first, so it is gone before the result's title inks in.
	 */
	const rise = $derived(view.leaving ? easeIn(within(view.t, 0, 0.3)) : 0);
	// Entering where the input switches off (part 2's shift gives both one beat), the title inks in once
	// the input's title has gone dark (the input is dark by 0.3 of the step).
	const titleInk = $derived(view.leaving ? 1 - within(view.t, 0, 0.3) : withRibbon ? within(view.timeOf('ribbon'), 0.55, 0.2) : view.entering ? within(view.timeOf('pass'), 0.3, 0.2) : 1);
</script>

<div class="tray" style:opacity={1 - rise}>
	<ActorTitle name="password" note={note ?? (joined ? 'joinToString("")' : undefined)} noteShown={(`password · ${note ?? 'joinToString("")'}`.length + 1) * 7.2 + 12 <= view.size.w} opacity={titleInk} />
	{#each { length } as _, i (i)}
		{@const l = letters.find((x) => x.it === i)}
		{@const flying = flight && current?.it === i}
		{@const done = !!l && l.letter !== undefined && !flying}
		{@const lit = !!l && !done && current === l}
		{@const k = enterK(i)}
		<span
			class="slot"
			class:lit
			class:done
			class:joined={joinT > 0.5}
			style:left="{slotX(i)}px"
			style:top="{y - (1 - k) * 18 - rise * 10}px"
			style:width="{cell}px"
			style:height="{cell}px"
			style:font-size="{cell * 0.82}px"
			style:opacity={k}
			style:filter={done && current === l && line === 24 ? flareFilter(landedFlare) : null}
		>
			{#if done}
				{#if typeof l.letter === 'string'}{l.letter}{:else}<Redact hidden width={1} />{/if}
			{/if}
		</span>
	{/each}
	{#if flight && current}
		<span class="fly" style:left="{flight.p.x}px" style:top="{flight.p.y}px" style:font-size="{Math.max(11, lerp(flight.size, cell, flight.k) * 0.82)}px" style:width="{lerp(flight.size, cell, flight.k)}px" style:height="{lerp(flight.size, cell, flight.k)}px">
			{#if typeof current.letter === 'string'}{current.letter}{:else}<Redact hidden width={1} />{/if}
		</span>
	{/if}
</div>

<style>
	.tray {
		position: absolute;
		inset: 0;
	}
	.slot,
	.fly {
		position: absolute;
		box-sizing: border-box;
		display: grid;
		place-items: center;
		transform: translate(-50%, -50%);
		font-family: var(--pixel);
		line-height: 1;
		overflow: hidden;
	}
	.slot {
		border: 1px solid var(--line);
		color: var(--warm-b);
		transition:
			border-color 240ms var(--ease-out),
			box-shadow 240ms var(--ease-out);
	}
	.slot.lit {
		border-color: var(--warm-a);
		box-shadow: 0 0 10px color-mix(in srgb, var(--warm-a) 45%, transparent);
	}
	.slot.done {
		border-color: color-mix(in srgb, var(--warm-b) 60%, transparent);
		text-shadow: 0 0 8px color-mix(in srgb, var(--warm-b) 60%, transparent);
	}
	.slot.joined {
		border-color: transparent;
		border-bottom-color: var(--warm-b);
	}
	.fly {
		color: var(--warm-b);
		text-shadow: 0 0 10px var(--warm-b);
		pointer-events: none;
	}
	@media (prefers-reduced-motion: reduce) {
		.slot {
			transition: none;
		}
	}
</style>

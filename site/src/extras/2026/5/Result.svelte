<script lang="ts">
	import { Redact, easeOut, glowLevel, within } from '#lib/replay/index.js';
	import { Finish, type ActorView } from '#lib/replay/stage/index.js';
	import { HIDDEN_FIT, MIN_NOISE, chipFont, chipGrid, finishHomers, foundSteps, maxSize, numbers, scanRow, sumAbove, sumFont, trayBody } from './model';

	/**
	 * The finish of a part: `return foundValues.sum()`. In part 1 the tray's chips leave in reading order
	 * and fly into the sum in their own lane (`homers`: out along their row, up the stage's left margin,
	 * along the gap under the result and up into it), and the sum rolls up as each one lands; in part 2 a
	 * beam scans the map's rows and the sum counts every number it passes. It flares once, like a result
	 * printed to the terminal, and holds. Hidden on the developer's input.
	 */
	let { view }: { view: ActorView } = $props();

	const part = $derived(view.leaving ? view.prev.part : view.now.part);
	const total = $derived(typeof view.actor.value === 'number' ? view.actor.value : null);
	const font = $derived(sumFont(view.size));

	/** Part 1: the tray's chips and their flights, in stage px. */
	const found = $derived(part === 1 && view.entering ? view.place('found') : null);
	const homers = $derived(found ? finishHomers(view.steps, view.now.partVars.foundValues, found, view.place('oven'), view.rect) : []);
	const list = $derived(numbers(view.now.partVars.foundValues));
	const chip = $derived(found ? chipGrid(maxSize(view.steps, 1, ['foundValues']), trayBody(found.w, found.h), 1.9, 24) : { w: 0, h: 0 });
	const flights = $derived(
		homers.flatMap((h, j) => {
			const p = h.at(view.t);
			return p ? [{ key: j, x: p.x - view.rect.x, y: p.y - view.rect.y, s: p.s, o: p.o, value: list?.[j] ?? null }] : [];
		})
	);

	/** The number shown now: part 1 adds each chip as it lands; part 2 counts what the scan has passed. */
	const value = $derived.by(() => {
		if (view.mine) return null;
		if (!view.entering) return total;
		if (part === 1) return homers.reduce((s, h, j) => s + (view.t >= h.lands ? (list?.[j] ?? 0) : 0), 0);
		const row = scanRow(view.t);
		return row >= 100 ? total : sumAbove(foundSteps(view.steps), Math.floor(row));
	});
	const last = $derived(part === 1 ? 0.84 : 0.8);
	const flare = $derived(view.entering ? glowLevel(within(view.t, last, 1 - last)) : 1);
	const land = $derived(view.entering ? easeOut(within(view.t, 0, 0.25)) : 1);
</script>

<Finish {view} name="return foundValues.sum()" {value} {font} {land} {flare}>
	{#snippet over()}
		{#each flights as f (f.key)}
			{@const text = f.value === null ? null : String(f.value)}
			<span
				class="chip"
				style:left="{f.x}px"
				style:top="{f.y}px"
				style:width="{chip.w}px"
				style:height="{chip.h}px"
				style:opacity={f.o}
				style:transform="translate(-50%, -50%) scale({f.s})"
				style:font-size="{chipFont(chip.w, text === null ? chip.h * HIDDEN_FIT : chip.h, text?.length ?? 3)}px"
			>
				<!-- Shrunk to fit the margin, a chip's digits would only blur; it reads by its frame until it lands. -->
				{#if f.s > 0.9}{#if text === null}{#if chip.h >= MIN_NOISE}<Redact hidden width={1} />{/if}{:else}{text}{/if}{/if}
			</span>
		{/each}
	{/snippet}
</Finish>

<style>
	/* A tray chip on its way into the sum: ice, the one thing moving. */
	.chip {
		position: absolute;
		z-index: 5;
		display: grid;
		place-items: center;
		box-sizing: border-box;
		font-family: var(--pixel);
		line-height: 1;
		color: var(--cool-b);
		border: 1px solid var(--cool-b);
		background: color-mix(in srgb, var(--cool-b) 25%, var(--bg));
		white-space: nowrap;
		overflow: hidden;
	}
</style>

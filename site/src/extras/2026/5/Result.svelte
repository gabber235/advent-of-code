<script lang="ts">
	import { Redact, easeInOut, easeOut, glowLevel, within } from '#lib/replay/index.js';
	import { Finish, Tag, titled, wave, type ActorView } from '#lib/replay/stage/index.js';
	import { chipGrid, foundSteps, homing, maxSize, numbers, scanRow, sizeOf, sumAbove, trayBody } from './model';

	/**
	 * The finish of a part: `return foundValues.sum()`. In part 1 the tray's chips lift out left to right
	 * and fly into the sum, which rolls up as each one lands; in part 2 a beam scans the map's rows and the
	 * sum counts every number it passes. It flares once, like a result printed to the terminal, and holds.
	 * Hidden on the developer's input.
	 */
	let { view }: { view: ActorView } = $props();

	const part = $derived(view.leaving ? view.prev.part : view.now.part);
	const total = $derived(typeof view.actor.value === 'number' ? view.actor.value : null);
	const box = $derived(titled(view.size));
	const font = $derived(Math.max(14, Math.min(32, (view.size.w - 24) / 6, (view.size.h - 24) * 0.66)));

	/** Part 1: the tray's chips, where each one rests. */
	const chips = $derived.by(() => {
		if (part !== 1 || !view.entering) return [];
		const found = view.place('found');
		if (!found) return [];
		const list = numbers(view.now.partVars.foundValues);
		const n = list?.length ?? sizeOf(view.now.partVars.foundValues);
		const grid = chipGrid(maxSize(view.steps, 1, ['foundValues']), trayBody(found.w, found.h), 1.9, 24);
		return Array.from({ length: n }, (_, j) => {
			const p = grid.at(j);
			return { value: list?.[j] ?? null, x: found.x + p.x - view.rect.x, y: found.y + p.y - view.rect.y };
		});
	});
	/** The chips land on the sum's wheels, right of `part 1 =`, never on that label. */
	const target = $derived({ x: box.mid.x + font * 1.4, y: box.mid.y });

	const flights = $derived(
		chips
			.map((c, j) => ({ c, j, f: homing(view.t, j, chips.length, wave) }))
			.filter(({ f }) => f > 0 && f < 1)
			.map(({ c, j, f }) => {
				const k = easeInOut(f);
				// Each chip curves over to under the sum and rises into it from below, never across `part 1 =`.
				const bend = { x: target.x, y: (c.y + target.y) / 2 + 30 };
				const x = (1 - k) ** 2 * c.x + 2 * k * (1 - k) * bend.x + k * k * target.x;
				const y = (1 - k) ** 2 * c.y + 2 * k * (1 - k) * bend.y + k * k * target.y;
				return { key: j, x, y, value: c.value, o: 1 - within(f, 0.7, 0.3) };
			})
	);

	/** The number shown now: part 1 adds each chip as it lands; part 2 counts what the scan has passed. */
	const value = $derived.by(() => {
		if (view.mine) return null;
		if (!view.entering) return total;
		if (part === 1) return chips.reduce((s, c, j) => s + (homing(view.t, j, chips.length, wave) >= 1 ? (c.value ?? 0) : 0), 0);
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
			<Tag x={f.x} y={f.y} tone="var(--cool-b)" opacity={f.o} z={5}>
				{#if f.value === null}<Redact hidden width={1} />{:else}{f.value}{/if}
			</Tag>
		{/each}
	{/snippet}
</Finish>

<script lang="ts">
	import type { ComponentProps, Snippet } from 'svelte';
	import Beam from '../mark/Beam.svelte';
	import type { BeamCell } from '../mark/beam';
	import Heat from '../mark/Heat.svelte';
	import Counter from '../meter/Counter.svelte';
	import Grid2D from '../space/Grid2D.svelte';
	import type { Pos } from '../space/space';
	import Scene from './Scene.svelte';

	type Optic = Pos & { ch: string };

	/**
	 * Rays on a grid (light, tachyons): the mirrors and splitters, the beam travelling, bouncing and
	 * splitting up to `step` (from `traceBeams`), the cells it has lit warming with every pass (barely
	 * tinted after one, cool after two, warm after three), and a count of lit cells. Pass `step`
	 * fractional for a smooth head.
	 */
	let {
		cols,
		rows,
		optics = [],
		cells,
		step,
		heat = true,
		label,
		gridProps,
		beamProps,
		heatProps,
		counterProps,
		optic,
		marks,
		overlay,
		meters
	}: {
		cols: number;
		rows: number;
		/** What turns or splits a beam, by its map character: `/`, `\`, `|` and `-` are drawn by default. */
		optics?: readonly Optic[];
		cells: readonly BeamCell[];
		step: number;
		/** Warm the lit cells by how many passes they have had. */
		heat?: boolean;
		label: string;
		gridProps?: Partial<ComponentProps<typeof Grid2D>>;
		beamProps?: Partial<ComponentProps<typeof Beam>>;
		heatProps?: Partial<ComponentProps<typeof Heat>>;
		counterProps?: Partial<ComponentProps<typeof Counter>>;
		/** One optic, in cell units. */
		optic?: Snippet<[Optic]>;
		marks?: Snippet;
		overlay?: Snippet<[{ cellBox: (p: Pos) => string }]>;
		meters?: Snippet<[{ lit: number }]>;
	} = $props();

	const now = $derived(Math.floor(step));
	const passes = $derived.by(() => {
		const count = new Map<string, Pos & { value: number }>();
		for (const c of cells) {
			if (c.step > now) continue;
			const k = `${c.x},${c.y}`;
			const seen = count.get(k);
			if (seen) seen.value++;
			else count.set(k, { x: c.x, y: c.y, value: 1 });
		}
		return [...count.values()];
	});
	const SHAPES: Record<string, (x: number, y: number) => string> = {
		'/': (x, y) => `M${x + 0.85} ${y + 0.15}L${x + 0.15} ${y + 0.85}`,
		'\\': (x, y) => `M${x + 0.15} ${y + 0.15}L${x + 0.85} ${y + 0.85}`,
		'|': (x, y) => `M${x + 0.5} ${y + 0.12}V${y + 0.88}`,
		'-': (x, y) => `M${x + 0.12} ${y + 0.5}H${x + 0.88}`
	};
</script>

{#snippet readout()}
	{#if meters}{@render meters({ lit: passes.length })}{:else}<Counter label="lit" value={passes.length} digits={2} tone="warm" {...counterProps} />{/if}
{/snippet}

<Scene meters={readout}>
	<Grid2D {cols} {rows} {label} {overlay} {...gridProps}>
		{#if heat}<Heat cells={passes} min={0} max={3} ramp={['--line', '--line', '--cool-a', '--warm-a']} alpha={0.3} {...heatProps} />{/if}
		{#each optics as o, i (i)}
			{#if optic}{@render optic(o)}{:else if SHAPES[o.ch]}<path class="optic" d={SHAPES[o.ch](o.x, o.y)} />{/if}
		{/each}
		<Beam {cells} {step} {...beamProps} />
		{@render marks?.()}
	</Grid2D>
</Scene>

<style>
	.optic {
		stroke: var(--cool-b);
		stroke-width: 0.12;
		stroke-linecap: square;
	}
</style>

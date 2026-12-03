<script lang="ts">
	import Grow from '../motion/Grow.svelte';
	import { glowLevel, steps, DURATION } from '../motion/motion';
	import { Transit } from '../space/transit.svelte';
	import { phase } from '../space/structural-motion';
	import { tallyGroups } from './meter';

	/**
	 * A count kept by hand. `marks`: strokes in groups of five, each new stroke scratched in from top to
	 * bottom and the fifth struck across the four. `stars`: a row of `max` pixel stars that light one
	 * after another, each flaring with four short rays before it settles. When a group of five starts or
	 * goes, the tally's box glides to its new width (`Grow`) instead of jumping. `scale` draws it larger,
	 * for a tally that is the main thing on screen.
	 */
	let {
		count,
		kind = 'marks',
		max = 2,
		label,
		duration = DURATION.small * 2,
		scale = 1
	}: { count: number; kind?: 'marks' | 'stars'; max?: number; label?: string; duration?: number; scale?: number } = $props();

	const move = new Transit(
		() => Math.max(0, Math.floor(count)),
		() => duration
	);
	/** How far stroke or star `i` is drawn: 1 when done, 0 when not yet. */
	function drawn(i: number): number {
		if (i < move.from) return i < move.to ? 1 : 1 - move.t;
		if (i >= move.to) return 0;
		const span = Math.max(1, move.to - move.from);
		const k = (i - move.from) / span;
		return phase(move.t, k * 0.5, k * 0.5 + 0.5);
	}
	const groups = $derived(tallyGroups(Math.max(move.from, move.to)));
	const STAR = ['..#..', '.###.', '#####', '.###.', '#.#.#'].map((r) => [...r]);
</script>

<span class="tally" style:--gap="{6 * scale}px" role="img" aria-label="{label ?? 'count'}: {count}">
	{#if label}<span class="label">{label}</span>{/if}
	<Grow {duration}>
		<span class="marks">
			{#if kind === 'marks'}
				{#each groups as size, g (g)}
					<svg class="group" viewBox="0 0 22 16" width={28 * scale} height={20 * scale}>
						{#each { length: size } as _, s (s)}
							{@const d = steps(4)(drawn(g * 5 + s) + 1e-9)}
							{#if d > 0}
								{#if s < 4}
									<line x1={2 + s * 5} y1={1} x2={2 + s * 5} y2={1 + 14 * d} />
								{:else}
									<line x1={0} y1={12} x2={0 + 22 * d} y2={12 - 9 * d} class="strike" />
								{/if}
							{/if}
						{/each}
					</svg>
				{/each}
			{:else}
				{#each { length: max } as _, i (i)}
					{@const d = drawn(i)}
					{@const flare = d > 0 && d < 1 ? glowLevel(d) : d >= 1 ? 1 : 0}
					<svg class="star" class:on={d > 0} viewBox="-2 -2 9 9" width={22 * scale} height={22 * scale} style:filter={flare > 1 ? `brightness(${flare}) drop-shadow(0 0 3px var(--warm-a))` : null}>
						{#each STAR as row, y (y)}
							{#each row as c, x (x)}
								{#if c === '#'}<rect {x} {y} width="1" height="1" />{/if}
							{/each}
						{/each}
						{#if d > 0 && d < 1}
							{@const r = 1 + 2 * Math.sin(Math.PI * d)}
							<g class="rays" opacity={1 - d}>
								<rect x="2" y={-r} width="1" height="1" />
								<rect x="2" y={4 + r} width="1" height="1" />
								<rect x={-r} y="2" width="1" height="1" />
								<rect x={4 + r} y="2" width="1" height="1" />
							</g>
						{/if}
					</svg>
				{/each}
			{/if}
		</span>
	</Grow>
</span>

<style>
	.tally {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font-family: var(--pixel);
	}
	.marks {
		display: flex;
		align-items: center;
		gap: var(--gap);
	}
	.label {
		font-size: 16px;
		color: var(--dim);
		text-shadow: none;
	}
	.group line {
		stroke: var(--cool-a);
		stroke-width: 1.5;
		shape-rendering: crispEdges;
	}
	.group .strike {
		stroke: var(--warm-a);
		shape-rendering: auto;
	}
	.star rect {
		fill: var(--line);
		shape-rendering: crispEdges;
	}
	.star.on rect {
		fill: var(--warm-a);
	}
	.rays rect {
		fill: var(--warm-a);
	}
</style>

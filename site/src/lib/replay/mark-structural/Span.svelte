<script lang="ts">
	import type { Tone } from '../surface/ascii';
	import SoftGlow from '../mark/SoftGlow.svelte';
	import { toneVar } from '../space/transit.svelte';

	/**
	 * An interval bar for SVG, in the parent's pixel coordinates: a lit band with a solid cap where the
	 * span starts (included) and an open bracket where it ends (not included). `draw` (0 to 1) is how much
	 * of it the beam has drawn, left to right, with a bright leading edge; `off` (0 to 1) switches it off
	 * like a picture tube: the bar collapses to a line, then the line shrinks to a dot. `glow` (above 0)
	 * flashes it, for a weld or a cut, with a soft light around the bar that has no box edge (`SoftGlow`).
	 */
	let {
		x,
		y,
		width,
		height = 12,
		tone = 'cool',
		label,
		draw = 1,
		off = 0,
		glow = 0
	}: {
		x: number;
		y: number;
		width: number;
		height?: number;
		tone?: Tone;
		label?: string;
		draw?: number;
		off?: number;
		glow?: number;
	} = $props();

	const uid = $props.id();
	const color = $derived(toneVar(tone));
	const squash = $derived(off <= 0 ? 1 : Math.max(0.08, 1 - off / 0.55));
	const shrink = $derived(off <= 0.55 ? 1 : Math.max(0, 1 - (off - 0.55) / 0.45));
	const w = $derived(Math.max(1, width * draw * shrink));
	const left = $derived(x + (width * draw - w) / 2);
	const h = $derived(height * squash);
	const top = $derived(y + (height - h) / 2);
</script>

{#if shrink > 0}
	<g class="span" style:--c={color} style:color={color}>
		{#if off <= 0 && draw < 1}
			<SoftGlow filter="{uid}-glow" spread={3} />
		{/if}
		{#if glow > 0}
			<SoftGlow filter="{uid}-halo" spread={4} source={false} />
			<rect class="flare" x={left} y={top} width={w} height={h} filter="url(#{uid}-halo)" opacity={Math.min(1, glow)} />
		{/if}
		<rect class="band" x={left} y={top} width={w} height={h} style:filter={glow > 0 ? `brightness(${1 + 0.6 * glow})` : null} />
		{#if off <= 0}
			<rect class="cap" x={left} y={top} width={Math.min(2, w)} height={h} />
			{#if w < 5}
				<rect class="cap" x={left} y={top} width={w} height={h} />
			{:else if draw >= 1}
				<path class="open" d="M{left + w - 1} {top + 0.5} h-3 M{left + w - 1} {top + 0.5} v{h - 1} M{left + w - 1} {top + h - 0.5} h-3" />
			{:else}
				<rect class="beam" x={left + w - 2} y={top - 1} width={2} height={h + 2} filter="url(#{uid}-glow)" />
			{/if}
			{#if label && w > label.length * 6 + 10 && draw >= 1}
				<text x={left + w / 2} y={top + h / 2}>{label}</text>
			{/if}
		{/if}
	</g>
{/if}

<style>
	.band {
		fill: color-mix(in srgb, var(--c) 28%, transparent);
		stroke: none;
		shape-rendering: crispEdges;
	}
	.cap,
	.beam,
	.flare {
		fill: var(--c);
		shape-rendering: crispEdges;
	}
	.open {
		fill: none;
		stroke: var(--c);
		stroke-width: 1;
		shape-rendering: crispEdges;
	}
	text {
		font-family: var(--pixel);
		font-size: 12px;
		fill: var(--c);
		text-anchor: middle;
		dominant-baseline: central;
	}
</style>

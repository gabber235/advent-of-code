<script lang="ts">
	import { compact } from '../space/numberLine';
	import { pointAt } from '../space/ring';
	import { overshoot } from '../space/structural-motion';
	import { mix, Transit } from '../space/transit.svelte';
	import { DURATION } from '../motion/motion';
	import { gaugeAngle } from './meter';

	/**
	 * A dial with a sprung needle: it swings to the value, past it, and settles, as the needle of a
	 * pressure gauge does. The arc past `warn` is drawn warm.
	 */
	let {
		value,
		min = 0,
		max = 100,
		warn,
		label,
		duration = DURATION.small * 2.5
	}: { value: number; min?: number; max?: number; warn?: number; label?: string; duration?: number } = $props();

	const SWEEP = 240;
	const move = new Transit(
		() => gaugeAngle(value, min, max, SWEEP),
		() => duration
	);
	const angle = $derived(mix(move.from, move.to, overshoot(move.t)));

	const arcPath = (a: number, b: number, r: number) => {
		const p = pointAt(a - 90, r);
		const q = pointAt(b - 90, r);
		return `M${p.x} ${p.y} A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${q.x} ${q.y}`;
	};
	const warnAt = $derived(warn === undefined ? null : gaugeAngle(warn, min, max, SWEEP));
	const ticks = Array.from({ length: 13 }, (_, i) => -SWEEP / 2 + (i * SWEEP) / 12);
</script>

<svg class="gauge" viewBox="-50 -50 100 82" role="img" aria-label="{label ?? 'gauge'}: {value}">
	<path class="track" d={arcPath(-SWEEP / 2, SWEEP / 2, 40)} />
	{#if warnAt != null}<path class="warn" d={arcPath(warnAt, SWEEP / 2, 40)} />{/if}
	{#each ticks as a, i (i)}
		{@const p = pointAt(a - 90, 40)}
		{@const q = pointAt(a - 90, i % 3 === 0 ? 33 : 36)}
		<line x1={p.x} y1={p.y} x2={q.x} y2={q.y} class="tick" />
	{/each}
	<g transform="rotate({angle})">
		<polygon class="needle" points="-2,4 0,-34 2,4" />
	</g>
	<rect class="cap" x="-3" y="-3" width="6" height="6" />
	<text class="value" y="22">{compact(value)}</text>
	{#if label}<text class="label" y="30">{label}</text>{/if}
</svg>

<style>
	.gauge {
		display: block;
		width: 100%;
		max-width: 220px;
		font-family: var(--pixel);
	}
	.track,
	.warn {
		fill: none;
		stroke-width: 2;
	}
	.track {
		stroke: var(--line);
	}
	.warn {
		stroke: var(--warm-b);
	}
	.tick {
		stroke: var(--dim);
	}
	.needle {
		fill: var(--warm-a);
		filter: drop-shadow(0 0 2px var(--warm-a));
	}
	.cap {
		fill: var(--bg);
		stroke: var(--warm-a);
	}
	text {
		text-anchor: middle;
	}
	.value {
		font-size: 12px;
		fill: var(--cool-a);
	}
	.label {
		font-size: 8px;
		fill: var(--dim);
	}
</style>

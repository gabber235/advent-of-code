<script lang="ts">
	import type { Tone } from '../surface/ascii';
	import { toneVar } from '../space/transit.svelte';
	import { pulseTrail, type Pt } from './pulse';

	/**
	 * A signal moving along an edge, for SVG: a bright square spark at `t` of the way along `path`,
	 * leaving a trail of dimmer sparks behind it, as a dot of light running down a wire of fairy lights.
	 * Hidden before it starts (`t <= 0`) and once it has arrived (`t >= 1`).
	 */
	let { path, t, tone = 'warm', size = 4, length = 0.22 }: { path: readonly Pt[]; t: number; tone?: Tone; size?: number; length?: number } = $props();

	const dots = $derived(t <= 0 || t >= 1 ? [] : pulseTrail(path, t, { length, dots: 6 }));
	const color = $derived(toneVar(tone));
</script>

{#each dots as d, i (i)}
	{@const s = i === 0 ? size : Math.max(1.5, size * (1 - i / 7))}
	<rect
		x={d.x - s / 2}
		y={d.y - s / 2}
		width={s}
		height={s}
		fill={color}
		opacity={d.alpha}
		style:filter={i === 0 ? `drop-shadow(0 0 3px ${color})` : null}
		shape-rendering="crispEdges"
	/>
{/each}

<script lang="ts">
	import SoftGlow from '../mark/SoftGlow.svelte';
	import type { Tone } from '../surface/ascii';
	import { toneVar } from '../space/transit.svelte';
	import { pulseFade, pulseTrail, type Pt } from './pulse';

	/**
	 * A signal moving along an edge, for SVG: a bright square spark at `t` of the way along `path` in a
	 * soft round light (`SoftGlow`), leaving a trail of dimmer sparks behind it, as a dot of light running
	 * down a wire of fairy lights. It fades in as it leaves and out as it arrives (`pulseFade`), so it
	 * never pops; nothing is drawn before it starts (`t <= 0`) or once it has arrived (`t >= 1`).
	 */
	let { path, t, tone = 'warm', size = 4, length = 0.22 }: { path: readonly Pt[]; t: number; tone?: Tone; size?: number; length?: number } = $props();

	const uid = $props.id();
	const dots = $derived(t <= 0 || t >= 1 ? [] : pulseTrail(path, t, { length, dots: 6 }));
	const fade = $derived(pulseFade(t));
	const color = $derived(toneVar(tone));
</script>

{#if dots.length}
	<g style:color={color} opacity={fade}>
		<SoftGlow light="{uid}-light" />
		<circle cx={dots[0].x} cy={dots[0].y} r={size * 2.5} fill="url(#{uid}-light)" />
		{#each dots as d, i (i)}
			{@const s = i === 0 ? size : Math.max(1.5, size * (1 - i / 7))}
			<rect x={d.x - s / 2} y={d.y - s / 2} width={s} height={s} fill={color} opacity={d.alpha} shape-rendering="crispEdges" />
		{/each}
	</g>
{/if}

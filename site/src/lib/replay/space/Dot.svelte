<script lang="ts">
	import { glowLevel } from '../motion/motion';
	import { css, type Ink } from '../mark/tone';
	import { useSpace, type Pos } from './space';

	/**
	 * A point, struck like phosphor: `t` (0 to 1) after it appears it flares too big and too bright,
	 * then settles to its size. An optional `label` sits above it, in the pixel font.
	 */
	let { at, t = 1, tone = 'ice', size = 0.6, label }: { at: Pos; t?: number; tone?: Ink; size?: number; label?: string } = $props();

	const space = useSpace();
	const p = $derived(space.place(at));
	const level = $derived(glowLevel(t, space.reduced));
</script>

{#if level > 0}
	<g style:color={css(tone)}>
		<rect
			x={p.x - (space.unit * size * Math.max(1, level)) / 2}
			y={p.y - (space.unit * size * Math.max(1, level)) / 2}
			width={space.unit * size * Math.max(1, level)}
			height={space.unit * size * Math.max(1, level)}
			fill="currentColor"
			style:filter="drop-shadow(0 0 {2 * level}px currentColor)"
		/>
		{#if label}
			<text x={p.x} y={p.y - space.unit * 1.2} font-size={space.unit * 2.2} opacity={Math.min(1, level)}>{label}</text>
		{/if}
	</g>
{/if}

<style>
	rect {
		shape-rendering: crispEdges;
	}
	text {
		fill: currentColor;
		font-family: var(--pixel);
		text-anchor: middle;
	}
</style>

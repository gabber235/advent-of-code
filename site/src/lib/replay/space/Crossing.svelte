<script lang="ts">
	import { easeOut, glowLevel } from '../motion/motion';
	import { css, type Ink } from '../mark/tone';
	import { useSpace, type Pos } from './space';

	/**
	 * Where two things meet: at `t` 0 a flare, like two beams striking the same phosphor, throws a ring
	 * out that dims as it spreads; a small cross stays to mark the spot.
	 */
	let { at, t = 1, tone = 'warm' }: { at: Pos; t?: number; tone?: Ink } = $props();

	const space = useSpace();
	const p = $derived(space.place(at));
	const clamped = $derived(space.reduced ? 1 : Math.max(0, Math.min(1, t)));
	const ring = $derived(space.unit * (0.6 + 2.6 * easeOut(clamped)));
	const s = $derived(space.unit * 0.7);
	const level = $derived(glowLevel(clamped, space.reduced));
</script>

<g style:color={css(tone)}>
	{#if clamped < 1}
		<circle cx={p.x} cy={p.y} r={ring} stroke-width={space.unit * 0.25 * (1 - clamped)} opacity={1 - clamped} />
	{/if}
	<path
		d="M{p.x - s} {p.y - s}L{p.x + s} {p.y + s}M{p.x + s} {p.y - s}L{p.x - s} {p.y + s}"
		stroke-width={space.unit * 0.3}
		style:filter="drop-shadow(0 0 {1 + 3 * level}px currentColor)"
	/>
</g>

<style>
	circle,
	path {
		fill: none;
		stroke: currentColor;
	}
	path {
		stroke-linecap: square;
	}
</style>

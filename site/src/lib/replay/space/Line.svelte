<script lang="ts">
	import { easeOut } from '../motion/motion';
	import { css, type Ink } from '../mark/tone';
	import { useSpace, type Pos } from './space';

	/**
	 * A segment drawn from `from` toward `to` like a vector beam: `progress` (0 to 1) is how far it has
	 * got, with a bright head while it travels, slowing as it lands. `dashed` for a guide or a ray.
	 */
	let {
		from,
		to,
		progress = 1,
		tone = 'mid',
		width = 0.25,
		dashed = false
	}: { from: Pos; to: Pos; progress?: number; tone?: Ink; width?: number; dashed?: boolean } = $props();

	const space = useSpace();
	const a = $derived(space.place(from));
	const b = $derived(space.place(to));
	const e = $derived(space.reduced ? 1 : easeOut(Math.max(0, Math.min(1, progress))));
	const end = $derived({ x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e });
</script>

{#if e > 0}
	<line
		x1={a.x}
		y1={a.y}
		x2={end.x}
		y2={end.y}
		stroke={css(tone)}
		stroke-width={space.unit * width}
		stroke-dasharray={dashed ? `${space.unit} ${space.unit * 0.8}` : undefined}
		style:color={css(tone)}
	/>
	{#if e < 1}<circle cx={end.x} cy={end.y} r={space.unit * 0.45} style:color={css(tone)} />{/if}
{/if}

<style>
	line {
		stroke-linecap: square;
		filter: drop-shadow(0 0 2px currentColor);
	}
	circle {
		fill: white;
		filter: drop-shadow(0 0 3px currentColor) drop-shadow(0 0 7px currentColor);
	}
</style>

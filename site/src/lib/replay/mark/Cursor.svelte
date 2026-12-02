<script lang="ts">
	import { useSpace, type Pos } from '../space/space';
	import { css, type Ink } from './tone';

	/**
	 * What the code is looking at now: a terminal block cursor on one cell, blinking in steps the way a
	 * real cursor does, and jumping (not sliding) when it moves, as a cursor on a screen would.
	 */
	let { at, tone = 'warm' }: { at: Pos; tone?: Ink } = $props();

	const space = useSpace();
	const corners = $derived([space.corner(at), space.corner({ x: at.x + 1, y: at.y + 1, z: at.z })]);
</script>

<g class="cursor" class:still={space.reduced} style:color={css(tone)}>
	<rect
		x={Math.min(corners[0].x, corners[1].x)}
		y={Math.min(corners[0].y, corners[1].y)}
		width={Math.abs(corners[1].x - corners[0].x)}
		height={Math.abs(corners[1].y - corners[0].y)}
	/>
</g>

<style>
	.cursor rect {
		fill: currentColor;
		opacity: 0.75;
		shape-rendering: crispEdges;
		filter: drop-shadow(0 0 0.3px currentColor);
		animation: blink 1.06s steps(1, end) infinite;
	}
	.still rect {
		animation: none;
	}
	@keyframes blink {
		50% {
			opacity: 0.12;
		}
	}
</style>

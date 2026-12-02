<script lang="ts">
	import { useSpace, type Pos } from '../space/space';
	import type { Facing } from './agent';
	import { spritePixels, type Sprite } from './sprite';
	import { css } from './tone';

	/**
	 * A pixel sprite standing in a cell: its feet on the cell's lower edge, `size` cells wide. It faces
	 * `facing` (left mirrors it), shows `frame` (0 stands, 1 strides), and can be lifted off the ground
	 * (`lift`, in cells) or squashed (`squash` below 1 flattens it onto its feet, above 1 stretches it).
	 */
	let {
		sprite,
		at,
		facing = 'right',
		frame = 0,
		lift = 0,
		squash = 1,
		size = 1
	}: { sprite: Sprite; at: Pos; facing?: Facing; frame?: number; lift?: number; squash?: number; size?: number } = $props();

	const space = useSpace();
	const pixels = $derived(spritePixels(sprite, { facing, frame }));
	const px = $derived((space.unit * size) / Math.max(sprite.w, sprite.h));
	const centres = $derived(space.copies(space.place(at)));
</script>

{#each centres as c, i (i)}
	{@const feet = c.y + (space.unit * size) / 2 - lift * space.unit}
	<g
		class="sprite"
		transform="translate({c.x} {feet}) scale({1 / Math.sqrt(squash)} {squash}) translate({(-sprite.w * px) / 2} {-sprite.h * px})"
	>
		{#each pixels as p, j (j)}
			<rect x={p.x * px} y={p.y * px} width={px} height={px} fill={css(p.color)} />
		{/each}
	</g>
{/each}

<style>
	.sprite rect {
		shape-rendering: crispEdges;
	}
</style>

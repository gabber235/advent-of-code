<script lang="ts">
	import { useSpace, type Pos } from '../space/space';
	import { facingOf, fadeTrail, landSquash, moveBetween, walkFrame, type Facing } from './agent';
	import type { Sprite as SpriteData } from './sprite';
	import Sprite from './Sprite.svelte';
	import { css, type Ink } from './tone';

	/**
	 * Something that walks the space: at `t` (0 to 1) of its move from `from` to `to`. With `mode`
	 * `arc` it hops (a crouch to wind up, a curve through the air with its shadow left on the ground, a
	 * squash on landing); with `step` it snaps across and settles; with `fall` it drops under its weight
	 * and squashes as it lands (unless it is not `soft`). It walks the short way round a wrapping
	 * grid. `trail` (oldest first, ending at `from`) glows behind it and fades over `trailLength` steps,
	 * like phosphor where it has been. Without a sprite it is a glowing block.
	 */
	let {
		from,
		to,
		t = 1,
		sprite,
		tone = 'warm',
		mode = 'arc',
		hop = 0.35,
		trail = [],
		trailLength = 8,
		trailTone = tone,
		facing: previous = 'right',
		size = 1,
		soft = true
	}: {
		from: Pos;
		to: Pos;
		t?: number;
		sprite?: SpriteData;
		tone?: Ink;
		mode?: 'arc' | 'step' | 'fall';
		hop?: number;
		trail?: readonly Pos[];
		trailLength?: number;
		trailTone?: Ink;
		/** The facing when it does not move. */
		facing?: Facing;
		size?: number;
		/** Soft things (sand, snow, a walker) squash when they land; hard ones (rocks, crates) do not. */
		soft?: boolean;
	} = $props();

	const space = useSpace();
	const target = $derived(space.toward(from, to));
	const moving = $derived(target.x !== from.x || target.y !== from.y);
	const clamped = $derived(space.reduced ? 1 : Math.max(0, Math.min(1, t)));
	const pos = $derived(moveBetween(from, target, clamped, { mode, hop }));
	const facing = $derived(facingOf(from, target, previous));
	const frame = $derived(walkFrame(clamped, moving));
	// Soft things wind up and land: a crouch before the hop, a squash as it lands, back to round.
	const squash = $derived.by(() => {
		if (!moving || !soft || mode === 'step') return 1;
		if (mode === 'fall') return landSquash(clamped);
		if (clamped < 0.12) return 1 - 0.14 * Math.sin((Math.PI * clamped) / 0.12);
		if (clamped < 0.5) return 1 + 0.08 * Math.sin((Math.PI * (clamped - 0.12)) / 0.38);
		if (clamped > 0.82 && clamped < 1) return 1 - 0.16 * Math.sin((Math.PI * (clamped - 0.82)) / 0.18);
		return 1;
	});
	const crumbs = $derived(fadeTrail([...trail.slice(-trailLength - 1)], trailLength, clamped));
</script>

<g class="trail" style:color={css(trailTone)}>
	{#each crumbs as c, i (i)}
		{#each space.copies(space.place(c)) as p, j (j)}
			<rect
				x={p.x - space.unit * 0.18}
				y={p.y - space.unit * 0.18}
				width={space.unit * 0.36}
				height={space.unit * 0.36}
				opacity={c.alpha * 0.85}
			/>
		{/each}
	{/each}
</g>
{#if pos.lift > 0.01}
	{#each space.copies(space.place(pos)) as p, j (j)}
		<rect
			class="shadow"
			x={p.x - (space.unit * size * (0.36 - pos.lift * 0.2))}
			y={p.y + space.unit * size * 0.42}
			width={space.unit * size * (0.72 - pos.lift * 0.4)}
			height={space.unit * size * 0.1}
		/>
	{/each}
{/if}
{#if sprite}
	<Sprite {sprite} at={pos} {facing} {frame} lift={pos.lift} {squash} {size} />
{:else}
	{#each space.copies(space.place(pos)) as p, j (j)}
		{@const s = space.unit * size * 0.7}
		<rect
			class="block"
			x={p.x - s / 2 / Math.sqrt(squash)}
			y={p.y + s / 2 - s * squash - pos.lift * space.unit}
			width={s / Math.sqrt(squash)}
			height={s * squash}
			style:color={css(tone)}
		/>
	{/each}
{/if}

<style>
	rect {
		shape-rendering: crispEdges;
	}
	.trail rect {
		fill: currentColor;
	}
	.shadow {
		fill: var(--bg);
		opacity: 0.6;
	}
	.block {
		fill: currentColor;
		filter: drop-shadow(0 0 0.3px currentColor);
	}
</style>

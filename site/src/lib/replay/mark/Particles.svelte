<script lang="ts">
	import { useSpace } from '../space/space';
	import { particleAt, type Particle } from './particles';
	import { css, type Ink } from './tone';

	/**
	 * Secondary action: sparks, snow and scraps from `burst` or `snowfall`, at `time` (ms, on the same
	 * clock as their `born`). Each is a square pixel; with a `floor` (a data y) they land there and flatten
	 * like snow settling, then fade. Nothing shows under reduced motion: particles only ever accompany a
	 * main move.
	 */
	let { particles, time, tone = 'warm', floor }: { particles: readonly Particle[]; time: number; tone?: Ink; floor?: number } = $props();

	const space = useSpace();
	const live = $derived(
		space.reduced
			? []
			: particles.flatMap((p) => {
					const at = particleAt(p, time);
					if (!at) return [];
					const landed = floor !== undefined && at.y >= floor;
					const y = landed ? floor : at.y;
					const c = space.place({ x: at.x, y });
					const s = p.size * space.unit;
					// Settled snow lies flat on the floor; flying bits stretch a little along their fall.
					const h = landed ? s * 0.5 : s;
					return [{ x: c.x - s / 2, y: c.y - (landed ? h - s / 2 : s / 2), w: s, h, alpha: at.alpha, ink: p.color ?? tone }];
				})
	);
</script>

<g class="particles">
	{#each live as p, i (i)}
		<rect x={p.x} y={p.y} width={p.w} height={p.h} fill={css(p.ink)} opacity={p.alpha} />
	{/each}
</g>

<style>
	rect {
		shape-rendering: crispEdges;
	}
</style>

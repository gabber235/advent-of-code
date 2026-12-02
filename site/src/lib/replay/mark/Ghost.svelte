<script lang="ts">
	import { cellCorners, pointsAttr, useSpace, type Pos } from '../space/space';
	import { ghostLevel } from './ghost';
	import { css, token, type Ink } from './tone';

	/**
	 * The state before the last change, fading like phosphor afterglow so the change reads: pass the
	 * cells that were there and `t` (0 to 1) since they changed. Most of the light goes at once, the rest
	 * lingers. Paints on a canvas when the space has one.
	 */
	let { cells, t, tone = 'cool', strength = 0.7 }: { cells: readonly (Pos & { ink?: Ink })[]; t: number; tone?: Ink; strength?: number } = $props();

	const space = useSpace();
	const painted = !!space.addPaint;
	const level = $derived(ghostLevel(t, space.reduced) * strength);

	$effect(() =>
		space.addPaint?.((p) => {
			if (level <= 0) return;
			p.alpha(level);
			const base = token(tone);
			for (const c of cells) p.cell(c.x, c.y, c.ink ? token(c.ink) : base);
		})
	);
</script>

{#if !painted && level > 0}
	<g opacity={level}>
		{#each cells as c, i (i)}<polygon points={pointsAttr(cellCorners(space, c))} fill={css(c.ink ?? tone)} />{/each}
	</g>
{/if}

<style>
	polygon {
		shape-rendering: crispEdges;
	}
</style>

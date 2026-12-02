<script lang="ts" module>
	import type { Voxel } from './iso';

	/** A voxel to draw; `z` may be fractional while it falls. */
	export interface VoxelCell extends Voxel {
		/** An Aurora token or CSS colour; the faces are shaded from it. */
		color?: string;
		/** 0 to 1: how bright it glows, for a voxel that just changed. */
		glow?: number;
	}
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import { isoBounds, isoProject, voxelFaces } from './iso';
	import { pointsAttr, setSpace, type Space } from './space';

	/**
	 * 3D cubes in an isometric view, light from the upper left: tops brightest, left faces lit, right
	 * faces in shade. Cubes are drawn back to front and faces a neighbour covers are left out. The view
	 * fits `extent` (or the voxels themselves), so falling voxels do not make it jump. Marks placed in it
	 * stand on the floor of a cell at height `z`, and draw over the cubes.
	 */
	let {
		voxels,
		extent,
		size = 16,
		reduced = prefersReducedMotion.current,
		label,
		children
	}: {
		voxels: readonly VoxelCell[];
		/** Voxels whose box the view fits, such as the corners of the space; defaults to `voxels`. */
		extent?: readonly Voxel[];
		/** A tile's width in user units; only the ratio to marks matters, the view scales to fit. */
		size?: number;
		reduced?: boolean;
		label: string;
		children?: Snippet;
	} = $props();

	const box = $derived.by(() => {
		const b = isoBounds(extent ?? voxels, size);
		const pad = size * 0.75;
		return { x: b.x - pad, y: b.y - pad, w: b.w + 2 * pad, h: b.h + 2 * pad };
	});
	const faces = $derived(voxelFaces(voxels, size));

	const space: Space = {
		kind: 'voxels',
		place: (p) => isoProject({ x: p.x + 0.5, y: p.y + 0.5, z: p.z ?? 0 }, size),
		corner: (p) => isoProject({ x: p.x, y: p.y, z: p.z ?? 0 }, size),
		get unit() {
			return size / 2;
		},
		toward: (_, to) => to,
		copies: (p) => [p],
		get reduced() {
			return reduced;
		}
	};
	setSpace(space);
</script>

<svg class="voxels" viewBox="{box.x} {box.y} {box.w} {box.h}" style:aspect-ratio="{box.w} / {box.h}" role="img" aria-label={label}>
	{#each faces as face, i (i)}
		{@const v = voxels[face.index]}
		<polygon
			class={face.shade}
			points={pointsAttr(face.points)}
			style:--c={v.color?.startsWith('--') ? `var(${v.color})` : (v.color ?? 'var(--cool-mid)')}
			style:--g={v.glow ?? 0}
		/>
	{/each}
	{@render children?.()}
</svg>

<style>
	.voxels {
		display: block;
		width: 100%;
		max-height: 100%;
		overflow: visible;
	}
	polygon {
		shape-rendering: crispEdges;
		stroke: color-mix(in oklab, var(--c) 35%, var(--bg));
		stroke-width: 0.6;
		stroke-linejoin: bevel;
	}
	/* Light from the upper left: one colour, three tones, and a glow that brightens all three. */
	.top {
		fill: color-mix(in oklab, var(--c) calc(100% - var(--g) * 40%), white);
	}
	.left {
		fill: color-mix(in oklab, var(--c) calc(52% + var(--g) * 30%), var(--bg));
	}
	.right {
		fill: color-mix(in oklab, var(--c) calc(30% + var(--g) * 30%), var(--bg));
	}
</style>

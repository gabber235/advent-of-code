<script lang="ts">
	import { Clock } from '../mark/clock.svelte';
	import { crt, loop } from '../mark/demo';
	import { easeIn } from '../motion/motion';
	import Voxels, { type VoxelCell } from './Voxels.svelte';

	// Bricks dropping onto a pad under their own weight: each falls faster and faster, strikes, and its
	// faces flash bright as it lands, like phosphor hit hard. A 4 by 4 pad, a small stepped stack.
	const PERIOD = 9000;
	const DROP = 520;
	const EACH = 560;
	const TOP = 7;
	const clock = new Clock({ still: PERIOD - 1000 });

	const pad: VoxelCell[] = [];
	for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) pad.push({ x, y, z: 0, color: (x + y) % 2 ? '--line' : '--dim' });
	const stack: VoxelCell[] = [
		{ x: 0, y: 0, z: 1, color: '--cool-a' },
		{ x: 1, y: 0, z: 1, color: '--cool-a' },
		{ x: 0, y: 1, z: 1, color: '--cool-mid' },
		{ x: 2, y: 0, z: 1, color: '--cool-mid' },
		{ x: 0, y: 2, z: 1, color: '--cool-b' },
		{ x: 1, y: 1, z: 1, color: '--cool-a' },
		{ x: 0, y: 0, z: 2, color: '--warm-a' },
		{ x: 1, y: 0, z: 2, color: '--cool-mid' },
		{ x: 0, y: 1, z: 2, color: '--cool-b' },
		{ x: 0, y: 0, z: 3, color: '--warm-b' }
	];
	// The view holds the pad and the drop height, so falling bricks enter from inside the frame.
	const extent = [...pad, { x: 0, y: 0, z: TOP - 1 }];

	const t = $derived(loop(clock.now, PERIOD).t);
	const voxels = $derived.by(() => {
		const out: VoxelCell[] = [...pad];
		stack.forEach((v, i) => {
			const start = 400 + i * EACH;
			const f = (t - start) / DROP;
			if (f < 0) return;
			if (f < 1) out.push({ ...v, z: v.z + (TOP - v.z) * (1 - easeIn(f)) });
			else out.push({ ...v, glow: Math.max(0, 1 - (f - 1) * (DROP / 420)) });
		});
		return out;
	});
</script>

<div class="tube" style={crt(t, PERIOD)}>
	<Voxels {voxels} {extent} label="Bricks dropping onto a pad" />
</div>

<style>
	.tube {
		width: min(100%, 320px);
	}
</style>

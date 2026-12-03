<script lang="ts">
	import Grid2D from '../space/Grid2D.svelte';
	import { Clock } from './clock.svelte';
	import { elf } from './elf';
	import Sprite from './Sprite.svelte';

	// Three elves from one 8 by 8 bitmap: one marching right, one marching left (mirrored), one
	// hopping on the spot, crouching to wind up and squashing as it lands.
	const clock = new Clock({ still: 0 });
	const now = $derived(clock.now);
	const frame = $derived(Math.floor(now / 200) % 2);
	const hop = $derived((now % 900) / 900);
	const lift = $derived(hop > 0.15 && hop < 0.8 ? 0.6 * Math.sin((Math.PI * (hop - 0.15)) / 0.65) : 0);
	const squash = $derived(
		hop < 0.15 ? 1 - 0.18 * Math.sin((Math.PI * hop) / 0.15) : hop > 0.8 ? 1 - 0.2 * Math.sin((Math.PI * (hop - 0.8)) / 0.2) : 1 + 0.08 * Math.sin((Math.PI * (hop - 0.15)) / 0.65)
	);
</script>

<Grid2D cols={9} rows={3} label="Elf sprites walking and hopping" glow={false} maxCell={64}>
	<Sprite sprite={elf} at={{ x: 1, y: 1 }} {frame} />
	<Sprite sprite={elf} at={{ x: 4, y: 1 }} facing="left" frame={1 - frame} />
	<Sprite sprite={elf} at={{ x: 7, y: 1 }} {lift} {squash} />
</Grid2D>

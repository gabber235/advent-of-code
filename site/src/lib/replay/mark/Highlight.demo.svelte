<script lang="ts">
	import Grid2D from '../space/Grid2D.svelte';
	import { Clock } from './clock.svelte';
	import Fill from './Fill.svelte';
	import Highlight from './Highlight.svelte';

	// The code looking at one group of cells, then the next: the brackets lock on to each like a reticle.
	const W = 14;
	const H = 7;
	const HOLD = 1300;
	const clock = new Clock({ still: 1200 });
	const groups = [
		[{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 3, y: 1 }],
		[{ x: 8, y: 2 }],
		[{ x: 5, y: 4 }, { x: 5, y: 5 }, { x: 6, y: 4 }, { x: 6, y: 5 }],
		[{ x: 10, y: 4 }, { x: 11, y: 4 }, { x: 12, y: 4 }, { x: 10, y: 5 }]
	];
	const dots = groups.flat();
	const now = $derived(clock.now);
	const g = $derived(Math.floor(now / HOLD) % groups.length);
</script>

<Grid2D cols={W} rows={H} label="Brackets locking on to groups of cells">
	<Fill cells={dots} tone="mid" />
	<Highlight cells={groups[g]} t={(now % HOLD) / 450} />
</Grid2D>

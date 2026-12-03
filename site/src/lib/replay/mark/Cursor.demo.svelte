<script lang="ts">
	import Grid2D from '../space/Grid2D.svelte';
	import { Clock } from './clock.svelte';
	import Cursor from './Cursor.svelte';
	import Fill from './Fill.svelte';
	import Ghost from './Ghost.svelte';

	// The code reading a grid cell by cell: the cursor jumps along the rows like a terminal's, each cell
	// it reads flares and dims behind it.
	const W = 16;
	const H = 6;
	const STEP = 240;
	const clock = new Clock({ still: 0 });
	const board = Array.from({ length: W * H }, (_, k) => ({ x: k % W, y: Math.floor(k / W) })).filter((c) => (c.x + c.y) % 2 === 0);
	const now = $derived(clock.now);
	const i = $derived(Math.floor(now / STEP) % (W * H));
	const at = $derived({ x: i % W, y: Math.floor(i / W) });
	const read = $derived(Array.from({ length: i }, (_, k) => ({ x: k % W, y: Math.floor(k / W) })));
	const prev = $derived(i > 0 ? [{ x: (i - 1) % W, y: Math.floor((i - 1) / W) }] : []);
</script>

<Grid2D cols={W} rows={H} label="A cursor reading a grid">
	<Fill cells={board} tone="line" />
	<Fill cells={read} tone="dim" />
	<Ghost cells={prev} t={(now % STEP) / STEP} tone="warm" strength={1} />
	<Cursor {at} />
</Grid2D>

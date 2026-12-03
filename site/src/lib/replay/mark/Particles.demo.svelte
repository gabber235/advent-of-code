<script lang="ts">
	import Grid2D from '../space/Grid2D.svelte';
	import { Clock } from './clock.svelte';
	import Fill from './Fill.svelte';
	import Particles from './Particles.svelte';
	import { burst, snowfall } from './particles';

	// Snow drifting down and settling flat on the ground, while a star on a post throws sparks on arcs
	// every couple of seconds.
	const W = 30;
	const H = 16;
	const FLOOR = H - 2;
	const PERIOD = 6000;
	const clock = new Clock({ still: 0 });
	const ground = Array.from({ length: W * 2 }, (_, i) => ({ x: i % W, y: FLOOR + 1 + Math.floor(i / W) }));
	const post = [...Array.from({ length: 5 }, (_, i) => ({ x: 20, y: FLOOR - i })), { x: 20, y: FLOOR - 5, ink: 'warm' as const }];

	const now = $derived(clock.now);
	const cycle = $derived(Math.floor(now / PERIOD));
	// Two overlapping passes of snow so the fall never thins out at a loop boundary.
	const snow = $derived([
		...snowfall(W, -1, 70, { seed: cycle, span: PERIOD, life: 9000, fall: 1.7, size: 0.32, born: cycle * PERIOD }),
		...snowfall(W, -1, 70, { seed: cycle - 1, span: PERIOD, life: 9000, fall: 1.7, size: 0.32, born: (cycle - 1) * PERIOD })
	]);
	const sparks = $derived(
		[0, 1, 2].flatMap((k) =>
			burst({ x: 20, y: FLOOR - 5.5 }, 14, { seed: cycle * 3 + k, born: cycle * PERIOD + 400 + k * 2000, speed: 7, life: 1100, size: 0.45, colors: ['--warm-a', '--warm-b', 'white'] })
		)
	);
</script>

<Grid2D cols={W} rows={H} label="Snow settling and sparks thrown from a star">
	<Fill cells={ground} tone="line" />
	<Fill cells={post} tone="dim" />
	<Particles particles={snow} time={now} tone="--cool-b" floor={FLOOR + 0.3} />
	<Particles particles={sparks} time={now} floor={FLOOR + 0.3} />
</Grid2D>

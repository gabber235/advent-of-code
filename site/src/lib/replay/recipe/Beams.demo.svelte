<script lang="ts">
	import { mirrorOptics, traceBeams } from '../mark/beam';
	import { Clock } from '../mark/clock.svelte';
	import { crt, loop } from '../mark/demo';
	import Beams from './Beams.svelte';

	// A made up box of mirrors and splitters: light enters at the top left, bounces and splits, and the
	// cells it crosses warm with every pass.
	const map = [
		'.-...|..\\...',
		'\\..\\......|-',
		'-|-......-.|',
		'..|..-.|....',
		'\\||......../',
		'......./...-',
		'.-..........',
		'..........|\\'
	];
	const W = map[0].length;
	const H = map.length;
	const PERIOD = 9000;
	const RATE = 6;
	const clock = new Clock({ still: PERIOD - 900 });
	const cells = traceBeams({ x: 0, y: 0, dx: 1, dy: 0 }, mirrorOptics(map), W, H);
	const optics = map.flatMap((row, y) => [...row].flatMap((ch, x) => (ch === '.' ? [] : [{ x, y, ch }])));

	const t = $derived(loop(clock.now, PERIOD).t);
	const step = $derived(((t - 300) / 1000) * RATE - 0.5);
</script>

<div class="tube" style={crt(t, PERIOD)}>
	<Beams label="light bouncing and splitting through a box of mirrors" cols={W} rows={H} {optics} {cells} {step} />
</div>

<style>
	.tube {
		width: 100%;
	}
</style>

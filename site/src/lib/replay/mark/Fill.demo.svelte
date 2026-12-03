<script lang="ts">
	import Grid2D from '../space/Grid2D.svelte';
	import { Clock } from './clock.svelte';
	import { crt, loop } from './demo';
	import Fill from './Fill.svelte';
	import type { Ink } from './tone';

	// A tree lit cell by cell, row after row like a string of lights switching on: each cell strikes
	// warm and settles to its own colour.
	const PERIOD = 7000;
	const clock = new Clock({ still: PERIOD - 800 });
	const art = [
		'...........*...........',
		'..........ggg..........',
		'.........ggogg.........',
		'........ggggggg........',
		'.......gggogggog.......',
		'......ggggggggggg......',
		'.....gogggggogggggg....',
		'....ggggggggggggggogg..',
		'...gggoggggggggogggggg.',
		'..........tt...........',
		'..........tt...........'
	];
	const INK: Record<string, Ink> = { g: 'cool', o: 'hot', '*': 'warm', t: 'dim' };
	const cells = art.flatMap((row, y) => [...row].flatMap((ch, x) => (ch === '.' ? [] : [{ x, y, ink: INK[ch], order: 0 }])));
	// Light from the top down, left to right along each row.
	cells.forEach((c, i) => (c.order = i));
	const EACH = 4200 / cells.length;

	const t = $derived(loop(clock.now, PERIOD).t);
	const lit = $derived(
		cells.flatMap((c) => {
			const age = t - 300 - c.order * EACH;
			if (age < 0) return [];
			return [{ x: c.x, y: c.y, ink: (age < 140 ? 'white' : age < 360 ? 'warm' : c.ink) as Ink }];
		})
	);
</script>

<div class="tube" style={crt(t, PERIOD)}>
	<Grid2D cols={23} rows={11} label="A tree lit cell by cell">
		<Fill cells={lit} />
	</Grid2D>
</div>

<style>
	.tube {
		width: 100%;
	}
</style>

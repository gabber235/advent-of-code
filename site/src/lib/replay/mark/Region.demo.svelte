<script lang="ts">
	import Grid2D from '../space/Grid2D.svelte';
	import { Clock } from './clock.svelte';
	import { crt, loop } from './demo';
	import Fill from './Fill.svelte';
	import Region from './Region.svelte';
	import type { Ink } from './tone';

	// A garden of plots, one region at a time: the beam traces its border (holes too), scans it in, and
	// the perimeter is written on its edge.
	const plan = [
		'AAAABBBCC.',
		'AAAABBBCCC',
		'AA.ABBBBCC',
		'AAAADDBBCC',
		'EEEDDDDBBC',
		'EEEEDDDBBC',
		'EE.EEDDCCC'
	];
	const PERIOD = 9500;
	const EACH = 1500;
	const clock = new Clock({ still: PERIOD - 800 });
	const INKS: Record<string, Ink> = { A: 'cool', B: 'mid', C: 'ice', D: 'warm', E: 'cool' };
	const letters = [...new Set(plan.join('').replace(/\./g, ''))];
	const regions = letters.map((l) => ({
		letter: l,
		cells: plan.flatMap((row, y) => [...row].flatMap((ch, x) => (ch === l ? [{ x, y }] : [])))
	}));
	const soil = plan.flatMap((row, y) => [...row].map((_, x) => ({ x, y })));

	const t = $derived(loop(clock.now, PERIOD).t);
</script>

<div class="tube" style={crt(t, PERIOD)}>
	<Grid2D cols={10} rows={7} label="Garden regions traced with their perimeters">
		<Fill cells={soil} tone="--bg" />
		{#each regions as r, i (r.letter)}
			{@const p = (t - 400 - i * EACH) / (EACH * 0.9)}
			{#if p > 0}<Region cells={r.cells} progress={p} tone={INKS[r.letter]} label={(n) => String(n)} />{/if}
		{/each}
	</Grid2D>
</div>

<style>
	.tube {
		width: 100%;
	}
</style>

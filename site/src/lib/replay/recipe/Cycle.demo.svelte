<script lang="ts">
	import { Clock } from '../mark/clock.svelte';
	import { crt, loop as looping } from '../mark/demo';
	import Tape from '../space/Tape.svelte';
	import Cycle from './Cycle.svelte';

	// A made up rule (square, add 3, keep the rest after 29) applied over and over from 3: each new number
	// joins the ring, and when one comes back the run it repeats is braced.
	const run: number[] = [3];
	while (!run.slice(0, -1).includes(run.at(-1)!)) run.push((run.at(-1)! ** 2 + 3) % 29);
	const seen = run.slice(0, -1);
	const start = seen.indexOf(run.at(-1)!);
	const STEP = 900;
	const PERIOD = STEP * run.length + 2400;
	const clock = new Clock({ still: PERIOD - 900 });

	const t = $derived(looping(clock.now, PERIOD).t);
	const step = $derived(Math.min(run.length - 1, Math.floor(t / STEP)));
	const now = $derived(run[step]);
	const bits = $derived(now.toString(2).padStart(5, '0').split(''));
</script>

<div class="tube" style={crt(t, PERIOD)}>
	<Cycle
		label="numbers met one by one, until one comes back"
		seen={seen.slice(0, step + 1)}
		at={seen.indexOf(now)}
		loop={step === run.length - 1 ? { start, length: seen.length - start } : null}
		size={seen.length}
		{step}
		tone={(_, i) => (i >= start && step === run.length - 1 ? 'warm' : 'cool')}
	>
		<Tape label="the number now, in binary" cells={bits} cell={26} numbers={false} tone={(b) => (b === '1' ? 'ice' : 'dim')} />
	</Cycle>
</div>

<style>
	.tube {
		width: 100%;
	}
</style>

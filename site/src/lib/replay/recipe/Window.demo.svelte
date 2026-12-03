<script lang="ts">
	import { Clock } from '../mark/clock.svelte';
	import { crt, loop } from '../mark/demo';
	import Counter from '../meter/Counter.svelte';
	import Window from './Window.svelte';

	// A made up stream read through a window that holds no letter twice: the front takes the next letter,
	// and when it repeats one the back moves up past the first copy. The meters row is dressed through the
	// snippet to show the longest run so far.
	const stream = 'kpxkqbpzrqxhbmtkzhwq'.split('');
	const steps: { from: number; to: number; best: number }[] = [];
	for (let from = 0, to = 1, best = 1; to <= stream.length; to++) {
		const dup = stream.slice(from, to - 1).lastIndexOf(stream[to - 1]);
		if (dup >= 0) {
			steps.push({ from, to, best });
			from += dup + 1;
		}
		best = Math.max(best, to - from);
		steps.push({ from, to, best });
	}

	const STEP = 650;
	const PERIOD = STEP * steps.length + 1800;
	const clock = new Clock({ still: PERIOD - 900 });
	const t = $derived(loop(clock.now, PERIOD).t);
	const at = $derived(steps[Math.min(steps.length - 1, Math.floor(t / STEP))]);
</script>

<div class="tube" style={crt(t, PERIOD)}>
	<Window label="a window holding no letter twice, sliding along a stream" cells={stream} window={at} tapeProps={{ cell: 24 }}>
		{#snippet meters({ width })}
			<Counter label="width" value={width} />
			<Counter label="longest" value={at.best} tone="warm" />
		{/snippet}
	</Window>
</div>

<style>
	.tube {
		width: 100%;
	}
</style>

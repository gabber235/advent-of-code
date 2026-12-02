<script lang="ts">
	import Grid2D from '../space/Grid2D.svelte';
	import Beam from './Beam.svelte';
	import { mirrorOptics, traceBeams } from './beam';
	import { Clock } from './clock.svelte';
	import { crt, loop } from './demo';
	import Fill from './Fill.svelte';

	// Light entering a box of mirrors and splitters: it bounces and splits, and every tile it crosses
	// is left warm behind it.
	const map = [
		'.|...\\....',
		'|.-.\\.....',
		'.....|-...',
		'........|.',
		'..........',
		'.........\\',
		'..../.\\\\..',
		'.-.-/..|..',
		'.|....-|.\\',
		'..//.|....'
	];
	const N = 10;
	const PERIOD = 8000;
	const RATE = 7;
	const clock = new Clock({ still: PERIOD - 900 });
	const optics = mirrorOptics(map);
	const cells = traceBeams({ x: 0, y: 0, dx: 1, dy: 0 }, optics, N, N);
	const mirrors = map.flatMap((row, y) => [...row].flatMap((ch, x) => (ch === '.' ? [] : [{ x, y, ch }])));

	const t = $derived(loop(clock.now, PERIOD).t);
	const step = $derived(((t - 300) / 1000) * RATE - 0.5);
	const warm = $derived.by(() => {
		const seen = new Map<string, { x: number; y: number; value: number }>();
		for (const c of cells) if (c.step <= step) seen.set(`${c.x},${c.y}`, { x: c.x, y: c.y, value: 1 });
		return [...seen.values()];
	});
</script>

<div class="tube" style={crt(t, PERIOD)}>
	<Grid2D cols={N} rows={N} label="A beam bouncing and splitting through mirrors">
		<Fill cells={warm} tone="line" />
		{#each mirrors as m, i (i)}
			{@const d =
				m.ch === '/' ? `M${m.x + 0.85} ${m.y + 0.15}L${m.x + 0.15} ${m.y + 0.85}` :
				m.ch === '\\' ? `M${m.x + 0.15} ${m.y + 0.15}L${m.x + 0.85} ${m.y + 0.85}` :
				m.ch === '|' ? `M${m.x + 0.5} ${m.y + 0.12}V${m.y + 0.88}` : `M${m.x + 0.12} ${m.y + 0.5}H${m.x + 0.88}`}
			<path class="mirror" {d} />
		{/each}
		<Beam {cells} {step} tone="warm" />
	</Grid2D>
</div>

<style>
	.tube {
		width: min(100%, 300px);
	}
	.mirror {
		stroke: var(--cool-b);
		stroke-width: 0.12;
		stroke-linecap: square;
	}
</style>

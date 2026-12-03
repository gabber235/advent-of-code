<script lang="ts">
	import { Clock } from '../mark/clock.svelte';
	import { crt, loop } from '../mark/demo';
	import { segmentIntersection } from '../space/plane';
	import Solve, { type SolveHit, type SolveLine } from './Solve.svelte';

	// Four made up paths drawn one after another; as each is finished, every point where it meets an
	// earlier one flares and leaves a cross.
	const paths = [
		{ from: { x: 2, y: 40 }, to: { x: 62, y: 6 } },
		{ from: { x: 4, y: 4 }, to: { x: 60, y: 40 } },
		{ from: { x: 18, y: 0 }, to: { x: 6, y: 44 } },
		{ from: { x: 0, y: 24 }, to: { x: 64, y: 36 } }
	];
	const DRAW = 900;
	const GAP = 700;
	const found = paths.flatMap((p, i) =>
		paths.slice(0, i).flatMap((q, j) => {
			const at = segmentIntersection(p.from, p.to, q.from, q.to);
			return at ? [{ key: `${j}-${i}`, at, start: 400 + i * (DRAW + GAP) + DRAW }] : [];
		})
	);
	const PERIOD = 400 + paths.length * (DRAW + GAP) + 2000;
	const clock = new Clock({ still: PERIOD - 900 });
	const t = $derived(loop(clock.now, PERIOD).t);
	const span = (start: number, ms: number) => Math.max(0, Math.min(1, (t - start) / ms));

	const lines: SolveLine[] = $derived(
		paths.flatMap((p, i) => {
			const start = 400 + i * (DRAW + GAP);
			return t > start ? [{ key: i, ...p, progress: span(start, DRAW), tone: 'mid' as const, dashed: true }] : [];
		})
	);
	const hits: SolveHit[] = $derived(found.filter((h) => t > h.start).map((h) => ({ key: h.key, at: h.at, t: span(h.start, 900) })));
	const fit = [
		{ x: 0, y: 0 },
		{ x: 64, y: 44 }
	];
</script>

<div class="tube" style={crt(t, PERIOD)}>
	<Solve label="paths drawn one by one, flaring where they meet" {lines} {hits} {fit} />
</div>

<style>
	.tube {
		width: 100%;
	}
</style>

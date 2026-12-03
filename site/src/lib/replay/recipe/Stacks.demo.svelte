<script lang="ts">
	import { Clock } from '../mark/clock.svelte';
	import { crt, loop } from '../mark/demo';
	import { applyMove, type StackMove } from '../space/stacks';
	import Stacks from './Stacks.svelte';

	// Made up crates and moves, dressed as presents through the `crate` snippet.
	const start = [['A', 'B'], ['C', 'D', 'E'], ['F']];
	const moves: StackMove[] = [
		{ count: 1, from: 1, to: 0, grip: 'single' },
		{ count: 2, from: 0, to: 2, grip: 'single' },
		{ count: 2, from: 1, to: 0, grip: 'stack' },
		{ count: 1, from: 2, to: 1, grip: 'single' },
		{ count: 3, from: 0, to: 1, grip: 'stack' }
	];
	const states = [start];
	for (const m of moves) states.push(applyMove(states.at(-1)!, m));
	const STEP = 1800;
	const PERIOD = STEP * states.length + 600;
	const clock = new Clock({ still: STEP * moves.length });
	const t = $derived(loop(clock.now, PERIOD).t);
	const shown = $derived(Math.min(Math.floor(t / STEP), states.length - 1));
</script>

<div class="tube" style={crt(t, PERIOD)}>
	<Stacks
		label="crates moved between stacks by a crane"
		stacks={states[shown]}
		move={shown > 0 ? moves[shown - 1] : null}
		moves={shown}
		total={moves.length}
	>
		{#snippet crate({ value, size })}
			{@const paper = value === 'D' ? 'var(--warm-a)' : 'var(--cool-a)'}
			<svg class="present" viewBox="0 0 8 8" width={size} height={size} aria-hidden="true">
				<rect x="0" y="1" width="8" height="7" fill={paper} />
				<rect x="3.5" y="1" width="1" height="7" fill="var(--warm-b)" />
				<rect x="0" y="4" width="8" height="1" fill="var(--warm-b)" />
				<rect x="2" y="0" width="1.5" height="1" fill="var(--warm-b)" />
				<rect x="4.5" y="0" width="1.5" height="1" fill="var(--warm-b)" />
			</svg>
		{/snippet}
	</Stacks>
</div>

<style>
	.tube {
		width: 100%;
	}
	.present {
		display: block;
		shape-rendering: crispEdges;
	}
</style>

<script lang="ts">
	import Stacks from './Stacks.svelte';
	import { applyMove, type StackMove } from './stacks';
	import { Beat } from './structural-demo.svelte';

	const start = [['Z', 'N'], ['M', 'C', 'D'], ['P']];
	const moves: StackMove[] = [
		{ count: 1, from: 1, to: 0, grip: 'single' },
		{ count: 3, from: 0, to: 2, grip: 'single' },
		{ count: 2, from: 1, to: 0, grip: 'stack' },
		{ count: 1, from: 0, to: 1, grip: 'single' }
	];
	const states = [start];
	for (const m of moves) states.push(applyMove(states[states.length - 1], m));
	const beat = new Beat(states.length + 1, 2400);
	const at = $derived(Math.min(beat.i, states.length - 1));
</script>

<Stacks
	label="crates moved between stacks by a crane"
	stacks={states[at]}
	move={at > 0 ? moves[at - 1] : null}
	tone={(c) => (c === 'C' || c === 'M' ? 'hot' : 'warm')}
/>

<script lang="ts">
	import { Clock } from '../mark/clock.svelte';
	import { crt, loop } from '../mark/demo';
	import type { GraphInput } from '../space/graph';
	import Merge from './Merge.svelte';

	// Made up posts strung together one wire at a time, shortest wire first: each wire joins two clusters
	// into one, until three are left.
	const net: GraphInput<string> = {
		nodes: ['p', 'q', 'r', 's', 't', 'u', 'v', 'w', 'x', 'y'],
		edges: [
			['p', 'q'],
			['q', 'r'],
			['r', 's'],
			['s', 'p'],
			['t', 'u'],
			['u', 'v'],
			['v', 't'],
			['s', 't'],
			['v', 'w'],
			['w', 'x'],
			['x', 'y'],
			['y', 'p']
		]
	};
	const wires: [string, string][] = [
		['t', 'u'],
		['p', 'q'],
		['w', 'x'],
		['r', 's'],
		['u', 'v'],
		['q', 'r'],
		['x', 'y']
	];
	const roots = [new Map(net.nodes.map((n) => [n, n]))];
	for (const [a, b] of wires) {
		const root = new Map(roots.at(-1));
		const [ra, rb] = [root.get(a)!, root.get(b)!];
		for (const [n, r] of root) if (r === rb) root.set(n, ra);
		roots.push(root);
	}

	const STEP = 1300;
	const PERIOD = STEP * roots.length + 1800;
	const clock = new Clock({ still: PERIOD - 900 });
	const t = $derived(loop(clock.now, PERIOD).t);
	const i = $derived(Math.min(roots.length - 1, Math.floor(t / STEP)));
</script>

<div class="tube" style={crt(t, PERIOD)}>
	<Merge
		label="posts strung together into clusters"
		graph={net}
		seed={3}
		cluster={(k) => roots[i].get(k)}
		joined={i > 0 ? wires[i - 1] : null}
		joins={i}
	/>
</div>

<style>
	.tube {
		width: 100%;
	}
</style>

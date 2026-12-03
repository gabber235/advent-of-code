<script lang="ts">
	import Graph from './Graph.svelte';
	import type { GraphInput } from './graph';
	import { Beat } from './structural-demo.svelte';

	// Union find over a small network: junctions joined nearest first, clusters merging.
	const net: GraphInput<string> = {
		nodes: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'],
		edges: [
			['a', 'b'],
			['b', 'c'],
			['c', 'a'],
			['c', 'd'],
			['d', 'e'],
			['e', 'f'],
			['f', 'd'],
			['g', 'h'],
			['h', 'i'],
			['f', 'g']
		]
	};
	const joins: [string, string][] = [
		['a', 'b'],
		['d', 'e'],
		['b', 'c'],
		['g', 'h'],
		['e', 'f'],
		['h', 'i'],
		['c', 'd'],
		['f', 'g']
	];
	const states = [{ parent: new Map(net.nodes.map((n) => [n, n])), last: null as [string, string] | null }];
	for (const [a, b] of joins) {
		const parent = new Map(states[states.length - 1].parent);
		const find = (x: string): string => (parent.get(x) === x ? x : find(parent.get(x)!));
		const [ra, rb] = [find(a), find(b)];
		const size = (r: string) => net.nodes.filter((n) => find(n) === r).length;
		if (size(ra) >= size(rb)) parent.set(rb, ra);
		else parent.set(ra, rb);
		for (const n of net.nodes) parent.set(n, find(n));
		states.push({ parent, last: [a, b] });
	}
	const unions = new Beat(states.length + 2, 1200);
	const u = $derived(states[Math.min(unions.i, states.length - 1)]);

	// Paths counted through a DAG: signals fan out from the start, layer by layer.
	const dag: GraphInput<string> = {
		directed: true,
		nodes: ['you', 'a', 'b', 'c', 'd', 'e', 'out'],
		edges: [
			['you', 'a'],
			['you', 'b'],
			['a', 'c'],
			['b', 'c'],
			['b', 'd'],
			['c', 'e'],
			['d', 'e'],
			['c', 'out'],
			['e', 'out']
		]
	};
	const waves = [['you'], ['a', 'b'], ['c', 'd'], ['e'], ['out']];
	const flow = new Beat(waves.length + 1, 1100);
	const reached = $derived(new Set(waves.slice(0, flow.i + 1).flat()));
</script>

<div class="pair">
	<Graph
		label="clusters merging as junctions join"
		graph={net}
		seed={4}
		group={(k) => u.parent.get(k)}
		tone={(k) => (u.last?.includes(k) ? 'warm' : undefined)}
		edgeTone={(a, b) => (u.parent.get(a) === u.parent.get(b) ? 'mid' : undefined)}
	/>
	<Graph
		label="signals counting paths through a DAG"
		graph={dag}
		tone={(k) => (reached.has(k) ? 'warm' : 'dim')}
		pulses={flow.i > 0 && flow.i < waves.length ? dag.edges.filter(([a, b]) => waves[flow.i - 1].includes(a) && waves[flow.i].includes(b)).map(([from, to]) => ({ from, to })) : []}
	/>
</div>

<style>
	.pair {
		justify-self: stretch;
		display: grid;
		gap: 12px;
	}
</style>

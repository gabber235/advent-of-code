<script lang="ts" generics="K">
	import type { ComponentProps, Snippet } from 'svelte';
	import Counter from '../meter/Counter.svelte';
	import Graph from '../space/Graph.svelte';
	import type { GraphInput } from '../space/graph';
	import type { Tone } from '../surface/ascii';
	import Scene from './Scene.svelte';

	/**
	 * Clusters joining (union find, nearest pairs): a Graph whose nodes are ringed by cluster, the rings
	 * flowing together as two clusters merge, the edge just joined lit with a spark running along it,
	 * edges inside a cluster brightened, and counts of clusters and joins. `cluster(key)` is a node's
	 * root. Thin by design: the motion is all in Graph.
	 */
	let {
		graph,
		cluster,
		joined = null,
		joins,
		seed = 1,
		text,
		label,
		graphProps,
		counterProps,
		meters
	}: {
		graph: GraphInput<K>;
		/** The cluster a node belongs to now (its root). */
		cluster: (key: K) => unknown;
		/** The pair joined this step. */
		joined?: readonly [K, K] | null;
		/** Joins made so far. */
		joins: number;
		seed?: number;
		text?: (key: K) => string;
		label: string;
		graphProps?: Partial<ComponentProps<typeof Graph<K>>>;
		counterProps?: Partial<ComponentProps<typeof Counter>>;
		meters?: Snippet<[{ clusters: number; joins: number }]>;
	} = $props();

	const clusters = $derived(new Set(graph.nodes.map(cluster)).size);
	const tone = (k: K): Tone | undefined => (joined?.includes(k) ? 'warm' : undefined);
	const edgeTone = (a: K, b: K): Tone | undefined => (cluster(a) === cluster(b) ? 'mid' : undefined);
	const pulses = $derived(joined ? [{ from: joined[0], to: joined[1] }] : []);
</script>

{#snippet readout()}
	{#if meters}{@render meters({ clusters, joins })}{:else}
		<Counter label="clusters" value={clusters} digits={2} {...counterProps} />
		<Counter label="joins" value={joins} digits={2} tone="warm" {...counterProps} />
	{/if}
{/snippet}

<Scene meters={readout}>
	<Graph {graph} {seed} {text} group={cluster} {tone} {edgeTone} {pulses} {label} {...graphProps} />
</Scene>

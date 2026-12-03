<script lang="ts" generics="K">
	import type { ComponentProps, Snippet } from 'svelte';
	import Counter from '../meter/Counter.svelte';
	import Tree from '../space/Tree.svelte';
	import type { TreeNode } from '../space/tree';
	import type { Tone } from '../surface/ascii';
	import Scene from './Scene.svelte';

	/**
	 * Memoized recursion (counting ways, DP by recursion): the call tree growing call by call, a call the
	 * cache answers folding its branch back in (Tree's `collapsed`, drawn warm through `hits`), and counts
	 * of calls made and cache hits. Thin by design: the motion is all in Tree.
	 */
	let {
		root,
		hits,
		current = null,
		calls,
		text,
		tone,
		label,
		treeProps,
		counterProps,
		meters
	}: {
		root: TreeNode<K>;
		/** Calls the cache answered; their nodes are `collapsed` in `root`. */
		hits?: ReadonlySet<K>;
		current?: K | null;
		/** Calls made so far. */
		calls: number;
		text?: (key: K) => string;
		tone?: (key: K) => Tone | undefined;
		label: string;
		treeProps?: Partial<ComponentProps<typeof Tree<K>>>;
		counterProps?: Partial<ComponentProps<typeof Counter>>;
		meters?: Snippet<[{ calls: number; hits: number }]>;
	} = $props();

	const hitCount = $derived(hits?.size ?? 0);
</script>

{#snippet readout()}
	{#if meters}{@render meters({ calls, hits: hitCount })}{:else}
		<Counter label="calls" value={calls} digits={2} {...counterProps} />
		<Counter label="cache hits" value={hitCount} digits={2} tone="warm" {...counterProps} />
	{/if}
{/snippet}

<Scene meters={readout}>
	<Tree {root} {hits} {current} {text} {tone} {label} {...treeProps} />
</Scene>

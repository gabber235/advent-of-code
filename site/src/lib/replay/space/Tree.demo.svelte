<script lang="ts">
	import Tree from './Tree.svelte';
	import type { TreeNode } from './tree';
	import { Beat } from './structural-demo.svelte';

	// A memoised call tree for fib(5), grown one call at a time. A repeated call first shows the
	// branch it would have to compute, then the cache answers and the branch folds away.
	type Call = { key: string; children: Call[]; collapsed?: boolean };
	const order: { key: string; parent: string | null; n: number; hit: boolean }[] = [];
	const seen = new Set<number>();
	let id = 0;
	function walk(n: number, parent: string | null) {
		const key = `f${n}#${id++}`;
		const hit = seen.has(n);
		order.push({ key, parent, n, hit });
		if (hit || n < 2) return;
		walk(n - 1, key);
		walk(n - 2, key);
		seen.add(n);
	}
	walk(5, null);

	const frames: { count: number; open: string | null }[] = [];
	order.forEach((call, i) => {
		if (call.hit) frames.push({ count: i + 1, open: call.key });
		frames.push({ count: i + 1, open: null });
	});

	function treeAt({ count, open }: (typeof frames)[number]) {
		const nodes = new Map<string, Call>();
		const hits = new Set<string>();
		for (const call of order.slice(0, count)) {
			const node: Call = { key: call.key, children: [] };
			nodes.set(call.key, node);
			if (call.parent) nodes.get(call.parent)!.children.push(node);
			if (call.hit) {
				node.children = [{ key: `${call.key}.a`, children: [] }, { key: `${call.key}.b`, children: [] }];
				node.collapsed = open !== call.key;
				if (node.collapsed) hits.add(call.key);
			}
		}
		return { root: nodes.get(order[0].key)! as TreeNode<string>, hits, current: order[count - 1].key };
	}
	const beat = new Beat(frames.length + 2, 900);
	const at = $derived(treeAt(frames[Math.min(frames.length - 1, beat.i)]));
</script>

<Tree label="a memoised call tree" root={at.root} hits={at.hits} current={at.current} text={(k) => (k.includes('.') ? '?' : k.split('#')[0])} />

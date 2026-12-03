<script lang="ts">
	import { Clock } from '../mark/clock.svelte';
	import { crt, loop } from '../mark/demo';
	import type { TreeNode } from '../space/tree';
	import Memo from './Memo.svelte';

	// A made up count: the ways to climb 5 steps taking 1, 2 or 3 at a time, remembered as it goes. A call
	// the cache already knows first shows the branch it would grow, then folds it away.
	type Call = { key: string; children: Call[]; collapsed?: boolean };
	const order: { key: string; parent: string | null; hit: boolean }[] = [];
	const known = new Set<number>();
	let id = 0;
	function ways(n: number, parent: string | null) {
		const key = `${n}#${id++}`;
		const hit = known.has(n);
		order.push({ key, parent, hit });
		if (hit || n <= 2) return;
		for (const take of [1, 2, 3]) ways(n - take, key);
		known.add(n);
	}
	ways(5, null);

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
				node.children = ['a', 'b', 'c'].map((s) => ({ key: `${call.key}.${s}`, children: [] }));
				node.collapsed = open !== call.key;
				if (node.collapsed) hits.add(call.key);
			}
		}
		return { root: nodes.get(order[0].key)! as TreeNode<string>, hits, current: order[count - 1].key, calls: count };
	}

	const STEP = 900;
	const PERIOD = STEP * frames.length + 2000;
	const clock = new Clock({ still: PERIOD - 900 });
	const t = $derived(loop(clock.now, PERIOD).t);
	const at = $derived(treeAt(frames[Math.min(frames.length - 1, Math.floor(t / STEP))]));
</script>

<div class="tube" style={crt(t, PERIOD)}>
	<Memo
		label="a remembered count of the ways to climb five steps"
		root={at.root}
		hits={at.hits}
		current={at.current}
		calls={at.calls}
		text={(k) => (k.includes('.') ? '?' : k.split('#')[0])}
	/>
</div>

<style>
	.tube {
		width: 100%;
	}
</style>

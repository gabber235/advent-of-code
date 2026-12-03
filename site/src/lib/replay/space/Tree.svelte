<script lang="ts" generics="K">
	import { easeIn, easeOut, glowLevel, DURATION } from '../motion/motion';
	import { SizeTween } from '../motion/size.svelte';
	import type { Tone } from '../surface/ascii';
	import { parents, tidy, type TreeNode } from './tree';
	import { phase } from './structural-motion';
	import { mix, toneVar, Transit } from './transit.svelte';

	/**
	 * A tree in a tidy layout: directories, expressions, call trees. New nodes sprout from their parent,
	 * a level at a time, as branches grow; nodes folded away (a collapsed node, a cache hit) are drawn
	 * back into the node that hides them, which flashes as it takes them in and then shows a folded
	 * stack behind it. Everything else glides to its new place, and the tree's box glides to its new
	 * size with it (`SizeTween`), so a new level or a folded branch never makes the picture jump.
	 */
	let {
		root,
		text = (k) => String(k),
		tone,
		hits,
		current = null,
		duration = DURATION.small * 2.5,
		maxHeight = 420,
		label
	}: {
		root: TreeNode<K>;
		text?: (key: K) => string;
		tone?: (key: K) => Tone | undefined;
		/** Nodes answered from a cache: drawn warm. */
		hits?: ReadonlySet<K>;
		/** The node the code is at now. */
		current?: K | null;
		duration?: number;
		maxHeight?: number;
		label: string;
	} = $props();

	const UNIT = 56;
	const LEVEL = 50;
	const NODE_H = 22;

	const state = $derived({ layout: tidy(root), parent: parents(root), folded: folded(root) });
	const move = new Transit(
		() => state,
		() => duration
	);
	const t = $derived(move.t);

	function folded(node: TreeNode<K>, out = new Set<K>()): Set<K> {
		if (node.collapsed && node.children?.length) out.add(node.key);
		if (!node.collapsed) for (const kid of node.children ?? []) folded(kid, out);
		return out;
	}

	const px = (p: { x: number; y: number }) => ({ x: p.x * UNIT + UNIT / 2, y: p.y * LEVEL + NODE_H / 2 + 4 });

	/** The nearest ancestor of `key` (in `parent`) that `positions` has. */
	function anchor(key: K, parent: Map<K, K>, positions: Map<K, { x: number; y: number }>) {
		for (let k = parent.get(key); k !== undefined; k = parent.get(k)) {
			const p = positions.get(k);
			if (p) return { key: k, p };
		}
		return null;
	}

	type Drawn = { key: K; x: number; y: number; scale: number; parent?: K; gone: boolean; flash: number; depth: number };

	const drawn = $derived.by(() => {
		const { from, to } = move;
		const still = from === to;
		const out = new Map<K, Drawn>();
		for (const [key, p] of to.layout.positions) {
			const end = px(p);
			const old = from.layout.positions.get(key);
			let x = end.x;
			let y = end.y;
			let scale = 1;
			if (!still && old) {
				const a = px(old);
				const k = easeOut(t);
				x = mix(a.x, end.x, k);
				y = mix(a.y, end.y, k);
			} else if (!still) {
				// Sprouts from the nearest ancestor that was already there, deeper levels a little later.
				const base = anchor(key, to.parent, from.layout.positions);
				const a = base ? px(base.p) : end;
				const depth = p.y - (base ? (from.layout.positions.get(base.key)?.y ?? 0) : 0);
				const k = easeOut(phase(t, Math.min(0.4, (depth - 1) * 0.12), 1));
				x = mix(a.x, end.x, k);
				y = mix(a.y, end.y, k);
				scale = 0.3 + 0.7 * k;
			}
			const fold = !still && to.folded.has(key) && !from.folded.has(key) ? glowLevel(phase(t, 0.45, 1)) * (1 - phase(t, 0.9, 1)) : 0;
			out.set(key, { key, x, y, scale, parent: to.parent.get(key), gone: false, flash: fold, depth: p.y });
		}
		if (!still)
			for (const [key, p] of from.layout.positions) {
				if (to.layout.positions.has(key)) continue;
				// Drawn back into the nearest ancestor that stays, speeding up as it is pulled in.
				const base = anchor(key, from.parent, to.layout.positions);
				const a = px(p);
				const b = base ? px(base.p) : a;
				const k = easeIn(phase(t, 0, 0.6));
				if (k >= 1) continue;
				out.set(key, { key, x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), scale: 1 - 0.7 * k, parent: from.parent.get(key), gone: true, flash: 0, depth: p.y });
			}
		return out;
	});
	/**
	 * What is drawn, kept inside the box: the box glides to a new level's height on a soft spring that
	 * can trail a sprouting node, so a node rides the bottom edge down until the box has room for it.
	 */
	const shown = $derived.by(() => {
		const floor = height - NODE_H / 2 - 5;
		const out = new Map<K, Drawn>();
		for (const [key, n] of drawn) out.set(key, n.y > floor ? { ...n, y: floor } : n);
		return out;
	});

	const size = {
		w: new SizeTween(
			() => state.layout.width * UNIT + UNIT,
			() => duration
		),
		h: new SizeTween(
			() => state.layout.depth * LEVEL + NODE_H + 10,
			() => duration
		)
	};
	const width = $derived(size.w.value);
	const height = $derived(size.h.value);
	const boxW = UNIT - 8;
</script>

<svg class="tree" viewBox="0 0 {width} {height}" style:max-height="{maxHeight}px" style:max-width="{width * 1.25}px" style:aspect-ratio="{width} / {height}" role="img" aria-label={label}>
	{#each [...shown.values()] as n (n.key)}
		{@const p = n.parent !== undefined ? shown.get(n.parent) : undefined}
		{#if p}
			{@const midY = Math.round((p.y + NODE_H / 2 + n.y - NODE_H / 2) / 2) + 0.5}
			<path
				class="edge"
				class:gone={n.gone}
				d="M{Math.round(p.x) + 0.5} {p.y + NODE_H / 2} V{midY} H{Math.round(n.x) + 0.5} V{n.y - (NODE_H / 2) * n.scale}"
			/>
		{/if}
	{/each}
	{#each [...shown.values()] as n (n.key)}
		{@const hit = hits?.has(n.key)}
		{@const color = hit ? 'var(--warm-a)' : toneVar(tone?.(n.key), 'cool')}
		<g
			transform="translate({n.x} {n.y}) scale({n.scale})"
			style:--c={color}
			class="node"
			class:current={current === n.key}
			style:filter={n.flash > 0 ? `drop-shadow(0 0 ${2 + 5 * n.flash}px ${color}) brightness(${1 + 0.5 * n.flash})` : null}
		>
			{#if move.to.folded.has(n.key) && !n.gone}
				<rect class="fold" x={-boxW / 2 + 4} y={-NODE_H / 2 - 4} width={boxW} height={NODE_H} />
			{/if}
			<rect class="box" x={-boxW / 2} y={-NODE_H / 2} width={boxW} height={NODE_H} />
			<text>{text(n.key).slice(0, 6)}</text>
		</g>
	{/each}
</svg>

<style>
	.tree {
		display: block;
		width: 100%;
		margin: 0 auto;
		font-family: var(--pixel);
		overflow: visible;
	}
	.edge {
		fill: none;
		stroke: var(--dim);
		stroke-width: 1;
		shape-rendering: crispEdges;
	}
	.edge.gone {
		stroke: var(--line);
	}
	.box {
		fill: var(--bg);
		stroke: var(--c);
		shape-rendering: crispEdges;
	}
	.fold {
		fill: var(--bg);
		stroke: color-mix(in srgb, var(--c) 55%, transparent);
		shape-rendering: crispEdges;
	}
	.current .box {
		fill: color-mix(in srgb, var(--c) 22%, var(--bg));
		stroke-width: 2;
	}
	text {
		font-size: 16px;
		fill: var(--c);
		text-anchor: middle;
		dominant-baseline: central;
	}
</style>

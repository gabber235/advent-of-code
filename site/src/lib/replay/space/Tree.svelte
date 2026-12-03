<script lang="ts" generics="K">
	import { easeIn, easeInOut, easeOut, glowLevel, DURATION } from '../motion/motion';
	import { SizeTween } from '../motion/size.svelte';
	import type { Tone } from '../surface/ascii';
	import { parents, tidy, type TreeNode } from './tree';
	import { phase } from './structural-motion';
	import { mix, toneVar, Transit } from './transit.svelte';

	/**
	 * A tree in a tidy layout: directories, expressions, call trees. New nodes sprout from under their
	 * parent and grow along the branch to their place, a level at a time, as branches grow, so they never
	 * cross a label; nodes folded away (a collapsed node, a cache hit) are drawn back up their branch into
	 * the node that hides them, which flashes as it takes them in and then shows a folded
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

	type Drawn = {
		key: K;
		x: number;
		y: number;
		scale: number;
		parent?: K;
		gone: boolean;
		flash: number;
		depth: number;
		/** Where its edge turns sideways; by default halfway between it and its parent. */
		mid?: number;
		opacity?: number;
	};

	/** The smallest a sprouting node is drawn, as it leaves its parent. */
	const BUD = 0.25;

	/**
	 * A node `k` of the way along the branch from parent `p` to `end`: it buds just under the parent's
	 * box, drops to the branch's turn, runs along it below the parent's row and above its own, then drops
	 * into place, growing as it goes. The edge turns where the node is until the node is past the turn.
	 */
	function along(p: { x: number; y: number }, end: { x: number; y: number }, k: number) {
		const scale = BUD + (1 - BUD) * k;
		const top = p.y + NODE_H / 2 + 2 + (NODE_H / 2) * BUD;
		const turn = (p.y + NODE_H / 2 + end.y - NODE_H / 2) / 2;
		const legs = [Math.max(0, turn - top), Math.abs(end.x - p.x), Math.max(0, end.y - turn)];
		let d = k * (legs[0] + legs[1] + legs[2]);
		let x = p.x;
		let y = top;
		if (d <= legs[0]) y += d;
		else {
			d -= legs[0];
			y = turn;
			if (d <= legs[1]) x = mix(p.x, end.x, legs[1] ? d / legs[1] : 1);
			else {
				x = end.x;
				y = turn + d - legs[1];
			}
		}
		return { x, y, scale, mid: Math.min(turn, y - (NODE_H / 2) * scale) };
	}

	const drawn = $derived.by(() => {
		const { from, to } = move;
		const still = from === to;
		const out = new Map<K, Drawn>();
		/** How many levels below what was already there a new node is. */
		const level = (key: K, p: { y: number }) => {
			const base = anchor(key, to.parent, from.layout.positions);
			return p.y - (base ? (from.layout.positions.get(base.key)?.y ?? 0) : 0);
		};
		let levels = 1;
		if (!still) for (const [key, p] of to.layout.positions) if (!from.layout.positions.has(key)) levels = Math.max(levels, level(key, p));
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
			}
			let mid: number | undefined;
			const parentKey = to.parent.get(key);
			const parent = parentKey === undefined ? undefined : out.get(parentKey);
			if (!still && !old && parent) {
				// Grows out of its parent as drawn now (preorder: parents come first). Each level waits until
				// the one above has nearly landed, and is not there before it buds; it leaves from rest and lands
				// softly, as a bud does not start at full speed.
				const span = 1 / (1 + 0.8 * (levels - 1));
				const start = (level(key, p) - 1) * 0.8 * span;
				if (t < start) continue;
				const k = easeInOut(phase(t, start, start + span));
				({ x, y, scale, mid } = along(parent, end, k));
			}
			const fold = !still && to.folded.has(key) && !from.folded.has(key) ? glowLevel(phase(t, 0.45, 1)) * (1 - phase(t, 0.9, 1)) : 0;
			out.set(key, { key, x, y, scale, parent: parentKey, gone: false, flash: fold, depth: p.y, mid });
		}
		if (!still)
			for (const [key, p] of from.layout.positions) {
				if (to.layout.positions.has(key)) continue;
				// Drawn back up its branch into the parent, speeding up as it is pulled in, and out at the end.
				const parentKey = from.parent.get(key);
				const parent = parentKey === undefined ? undefined : out.get(parentKey);
				const k = easeIn(phase(t, 0, 0.6));
				if (k >= 1 || !parent) continue;
				const pose = along(parent, px(p), 1 - k);
				out.set(key, { key, ...pose, parent: parentKey, gone: true, flash: 0, depth: p.y, opacity: 1 - phase(k, 0.6, 1) });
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
		// A node held at the floor keeps its edge's turn above it, so the edge never hangs out of the box.
		for (const [key, n] of drawn) out.set(key, n.y > floor ? { ...n, y: floor, mid: n.mid === undefined ? undefined : Math.min(n.mid, floor - (NODE_H / 2) * n.scale) } : n);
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
	/** The box trails the layout on a spring; it never lets a node gliding outward poke out of it. */
	const width = $derived(Math.max(size.w.value, ...[...drawn.values()].map((n) => n.x + UNIT / 2 + 1)));
	const height = $derived(size.h.value);
	const boxW = UNIT - 8;
</script>

<svg class="tree" viewBox="0 0 {width} {height}" style:max-height="{maxHeight}px" style:max-width="{width * 1.25}px" style:aspect-ratio="{width} / {height}" role="img" aria-label={label}>
	{#each [...shown.values()] as n (n.key)}
		{@const p = n.parent !== undefined ? shown.get(n.parent) : undefined}
		{#if p}
			{@const midY = Math.round(n.mid ?? (p.y + NODE_H / 2 + n.y - NODE_H / 2) / 2) + 0.5}
			<path
				class="edge"
				class:gone={n.gone}
				opacity={n.opacity}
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
			opacity={n.opacity}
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

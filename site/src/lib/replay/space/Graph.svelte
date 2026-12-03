<script lang="ts" generics="K">
	import Pulse from '../mark-structural/Pulse.svelte';
	import { easeOut, glowLevel, DURATION } from '../motion/motion';
	import type { Tone } from '../surface/ascii';
	import { clusterBoxes, layout, type ClusterBox, type GraphInput } from './graph';
	import { overshoot, phase, travel } from './structural-motion';
	import { mix, toneVar, Transit } from './transit.svelte';

	/**
	 * Nodes and edges in a seeded layout that is computed once per graph and never jumps. A node that
	 * changes tone lights up too bright and settles, like a bulb coming on. `pulses` are signals sent this
	 * step: sparks that run along their edges and light the node they reach. `group` rings each cluster
	 * of two or more nodes in a box with round corners that hugs it, long or round; when clusters join, the smaller ring flows into the bigger one like two
	 * drops merging, and a new ring springs out round its nodes.
	 */
	let {
		graph,
		seed = 1,
		kind,
		text = (k) => String(k),
		tone,
		edgeTone,
		group,
		pulses = [],
		duration = DURATION.small * 2.5,
		maxHeight = 420,
		label
	}: {
		graph: GraphInput<K>;
		seed?: number;
		kind?: 'layered' | 'force';
		text?: (key: K) => string;
		tone?: (key: K) => Tone | undefined;
		edgeTone?: (from: K, to: K) => Tone | undefined;
		group?: (key: K) => unknown;
		pulses?: readonly { from: K; to: K }[];
		duration?: number;
		maxHeight?: number;
		label: string;
	} = $props();

	const UNIT = 46;
	const PAD = 40;
	const NODE = 18;
	/** How far a cluster's ring sits past its outermost nodes' centres, in units: clear of a node drawn large, inside the margin. */
	const RING_PAD = (PAD - 6) / UNIT;
	/** The smallest label on screen, in px, however far the picture is scaled down to fit. */
	const MIN_TEXT = 12;

	const placed = $derived(layout(graph, { seed, kind }));
	const at = (k: K) => {
		const p = placed.positions.get(k)!;
		return { x: PAD + p.x * UNIT, y: PAD + p.y * UNIT };
	};

	const groups = $derived.by(() => {
		if (!group) return [];
		const counts = new Map<unknown, number>();
		for (const k of graph.nodes) counts.set(group(k), (counts.get(group(k)) ?? 0) + 1);
		return clusterBoxes(placed.positions, group, { pad: RING_PAD }).filter((c) => counts.get(c.group)! > 1);
	});
	const tones = $derived(new Map(graph.nodes.map((k) => [k, tone?.(k)])));
	const members = $derived(group ? new Map(graph.nodes.map((k) => [k, group(k)])) : new Map<K, unknown>());

	const move = new Transit(
		() => ({ groups, tones, pulses, members }),
		() => duration
	);
	const t = $derived(move.t);

	type Box = { x0: number; y0: number; x1: number; y1: number };
	type Ring = Box & { key: string; opacity: number };
	const lerpBox = (a: Box, b: Box, k: number): Box => ({ x0: mix(a.x0, b.x0, k), y0: mix(a.y0, b.y0, k), x1: mix(a.x1, b.x1, k), y1: mix(a.y1, b.y1, k) });
	/** `b` grown by `by` about its centre: 0 is a point, 1 itself; past 1 it grows by a few px, not by its size. */
	const grown = (b: Box, by: number): Box => {
		const cx = (b.x0 + b.x1) / 2;
		const cy = (b.y0 + b.y1) / 2;
		if (by > 1) {
			const more = (by - 1) * NODE;
			return { x0: b.x0 - more, y0: b.y0 - more, x1: b.x1 + more, y1: b.y1 + more };
		}
		const k = Math.max(0, by);
		return { x0: mix(cx, b.x0, k), y0: mix(cy, b.y0, k), x1: mix(cx, b.x1, k), y1: mix(cy, b.y1, k) };
	};
	const rings = $derived.by(() => {
		const { from, to } = move;
		const still = from === to;
		const scale = (c: ClusterBox<unknown>): Box => ({ x0: PAD + c.x0 * UNIT, y0: PAD + c.y0 * UNIT, x1: PAD + c.x1 * UNIT, y1: PAD + c.y1 * UNIT });
		const before = new Map(from.groups.map((c) => [c.group, scale(c)]));
		const out: Ring[] = [];
		for (const c of to.groups) {
			const end = scale(c);
			const old = before.get(c.group);
			if (still || old) out.push({ key: String(c.group), ...lerpBox(old ?? end, end, easeOut(t)), opacity: 1 });
			// A new ring springs out from the middle of its nodes, a little past its size, and settles.
			else out.push({ key: String(c.group), ...grown(end, overshoot(phase(t, 0.1, 1))), opacity: 1 });
		}
		if (!still)
			for (const c of from.groups) {
				if (to.groups.some((n) => n.group === c.group)) continue;
				// A ring that is gone flows into the ring its nodes joined.
				const a = scale(c);
				const someone = [...from.members].find(([, g]) => g === c.group)?.[0];
				const into = to.groups.find((n) => someone !== undefined && n.group === to.members.get(someone));
				const b = into ? scale(into) : grown(a, 0);
				out.push({ key: `gone ${String(c.group)}`, ...lerpBox(a, b, easeOut(phase(t, 0, 0.8))), opacity: 1 - phase(t, 0.55, 0.8) });
			}
		return out;
	});

	/** Edges as two points each, cut back so arrows meet the node's edge. */
	const edges = $derived(
		graph.edges.map(([a, b]) => {
			const p = at(a);
			const q = at(b);
			const len = Math.hypot(q.x - p.x, q.y - p.y) || 1;
			const ux = (q.x - p.x) / len;
			const uy = (q.y - p.y) / len;
			const cut = node / 2 + 2;
			return { a, b, x1: p.x + ux * cut, y1: p.y + uy * cut, x2: q.x - ux * cut, y2: q.y - uy * cut, ux, uy };
		})
	);

	/** How bright node `k` is now: a flash when its tone changed or a pulse reached it. */
	function flash(k: K): number {
		if (move.from === move.to || t >= 1) return 0;
		const changed = move.from.tones.get(k) !== move.to.tones.get(k);
		const reached = move.to.pulses.some((p) => p.to === k);
		if (reached) return glowLevel(phase(t, 0.7, 1)) * (t < 0.7 ? 0 : 1) * (1 - phase(t, 0.92, 1));
		if (changed) return glowLevel(t) * (1 - phase(t, 0.8, 1));
		return 0;
	}

	const width = $derived(placed.width * UNIT + PAD * 2);
	const height = $derived(placed.height * UNIT + PAD * 2);

	/**
	 * Labels keep a readable size on screen: a wide graph is scaled down to fit, so its labels and the
	 * nodes round them are drawn larger in the picture's own units to make up for it.
	 */
	let shown = $state({ w: 0, h: 0 });
	const fit = $derived(shown.w > 0 ? Math.min(shown.w / width, shown.h / height) : 1);
	const font = $derived(Math.max(14, MIN_TEXT / fit));
	const node = $derived(Math.max(NODE, Math.round(font + 6)));
	function measure(svg: SVGSVGElement) {
		const read = () => {
			const box = svg.getBoundingClientRect();
			shown = { w: box.width, h: box.height };
		};
		read();
		const observer = new ResizeObserver(read);
		observer.observe(svg);
		return () => observer.disconnect();
	}
</script>

<svg class="graph" viewBox="0 0 {width} {height}" style:max-height="{maxHeight}px" style:max-width="{width * 1.25}px" style:aspect-ratio="{width} / {height}" style:--font="{font}px" role="img" aria-label={label} {@attach measure}>
	{#each rings as ring (ring.key)}
		{@const w = Math.max(0, ring.x1 - ring.x0)}
		{@const h = Math.max(0, ring.y1 - ring.y0)}
		<rect class="ring" x={ring.x0} y={ring.y0} width={w} height={h} rx={Math.min(RING_PAD * UNIT, w / 2, h / 2)} opacity={ring.opacity} />
	{/each}
	{#each edges as e, i (i)}
		{@const color = toneVar(edgeTone?.(e.a, e.b), 'line')}
		<line x1={e.x1} y1={e.y1} x2={e.x2} y2={e.y2} stroke={color} class="edge" />
		{#if graph.directed}
			<polygon
				points="{e.x2},{e.y2} {e.x2 - e.ux * 6 - e.uy * 3},{e.y2 - e.uy * 6 + e.ux * 3} {e.x2 - e.ux * 6 + e.uy * 3},{e.y2 - e.uy * 6 - e.ux * 3}"
				fill={color}
			/>
		{/if}
	{/each}
	{#each move.to.pulses as p, i (i)}
		{@const e = edges.find((e) => (e.a === p.from && e.b === p.to) || (!graph.directed && e.a === p.to && e.b === p.from))}
		{#if e && move.from !== move.to}
			{@const forward = e.a === p.from}
			<Pulse
				path={forward ? [{ x: e.x1, y: e.y1 }, { x: e.x2, y: e.y2 }] : [{ x: e.x2, y: e.y2 }, { x: e.x1, y: e.y1 }]}
				t={travel(phase(t, 0, 0.75))}
			/>
		{/if}
	{/each}
	{#each graph.nodes as k (k)}
		{@const p = at(k)}
		{@const color = toneVar(move.to.tones.get(k), 'cool')}
		{@const lit = flash(k)}
		{@const name = text(k)}
		<g
			transform="translate({p.x} {p.y})"
			class="node"
			style:--c={color}
			style:filter={lit > 0 ? `drop-shadow(0 0 ${2 + 6 * lit}px ${color}) brightness(${1 + 0.6 * lit})` : null}
		>
			<rect x={-node / 2} y={-node / 2} width={node} height={node} />
			{#if name.length <= 2}
				<text>{name}</text>
			{:else}
				<text y={node / 2 + font * 0.6} class="below">{name}</text>
			{/if}
		</g>
	{/each}
</svg>

<style>
	.graph {
		display: block;
		width: 100%;
		margin: 0 auto;
		overflow: visible;
		font-family: var(--pixel);
	}
	.ring {
		fill: rgba(79, 227, 208, 0.06);
		stroke: var(--cool-mid);
		stroke-dasharray: 2 3;
	}
	.edge {
		stroke-width: 1.5;
	}
	.node rect {
		fill: var(--bg);
		stroke: var(--c);
		stroke-width: 1.5;
		shape-rendering: crispEdges;
	}
	text {
		font-size: var(--font);
		fill: var(--c);
		text-anchor: middle;
		dominant-baseline: central;
	}
</style>

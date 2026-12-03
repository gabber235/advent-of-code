<script lang="ts">
	import Span from '../mark-structural/Span.svelte';
	import { spanBox } from '../mark-structural/span';
	import { compact, linearAxis, logAxis, type LinePoint, type LineSpan, type Span as Interval } from './numberLine';
	import { easeOut, glowLevel, DURATION } from '../motion/motion';
	import type { Tone } from '../surface/ascii';
	import { SizeTween } from '../motion/size.svelte';
	import { phase } from './structural-motion';
	import { mix, toneVar, Transit } from './transit.svelte';

	/**
	 * Ranges on a number line, linear or log (for huge numbers). Spans are followed by `key`: a moved
	 * span slides along like the slide of a slide rule; a span split into `key.0` and `key.1` parts at
	 * the cut, which sparks; spans merged into one slide together and weld with a flash; a new span is
	 * drawn by the beam, left to right; a span that is gone switches off like a picture tube. `lane`
	 * stacks spans in rows (for example, the seeds above and the map's ranges below).
	 */
	let {
		domain,
		scale = 'linear',
		spans = [],
		points = [],
		ticks = 6,
		lanes,
		duration = DURATION.small * 2.5,
		label
	}: {
		domain: readonly [number, number];
		scale?: 'linear' | 'log';
		spans?: readonly LineSpan[];
		points?: readonly LinePoint[];
		ticks?: number;
		lanes?: number;
		duration?: number;
		label: string;
	} = $props();

	let width = $state(320);
	const PAD = 18;
	const LANE = 20;
	const laneCount = $derived(lanes ?? Math.max(1, ...spans.map((s) => (s.lane ?? 0) + 1)));
	const axis = $derived((scale === 'log' ? logAxis : linearAxis)(domain, [PAD, Math.max(PAD + 10, width - PAD)]));
	// A lane gained or lost glides the line's height (`SizeTween`), so what sits under it never jumps.
	const axisAt = new SizeTween(() => laneCount * LANE + 8);
	const axisY = $derived(axisAt.value);

	const keyed = (list: readonly LineSpan[]) => list.map((s, i) => ({ ...s, key: s.key ?? `#${i}` }));
	const move = new Transit(
		() => keyed(spans),
		() => duration
	);
	const t = $derived(move.t);

	const parentKey = (key: string) => key.replace(/\.\d+$/, '');
	const box = (s: Interval) => spanBox(s, axis, { min: 2 });

	const drawn = $derived.by(() => {
		const before = new Map(move.from.map((s) => [s.key!, s]));
		const after = new Map(move.to.map((s) => [s.key!, s]));
		const still = move.from === move.to;
		const out: { key: string; x: number; y: number; width: number; tone?: Tone; label?: string; draw: number; off: number; glow: number }[] = [];
		const welds = new Set<string>();
		for (const s of move.from) {
			if (still || after.has(s.key!)) continue;
			const into = move.to.find((n) => n.lane === s.lane && n.from < s.to && s.from < n.to) ?? move.to.find((n) => n.from <= s.from && s.to <= n.to);
			const a = box(s);
			if (into) {
				welds.add(into.key!);
				const b = box(into);
				const k = easeOut(phase(t, 0, 0.7));
				if (t < 0.7) out.push({ key: `gone ${s.key}`, x: mix(a.x, b.x, k), y: (s.lane ?? 0) * LANE, width: mix(a.width, b.width, k), tone: s.tone, draw: 1, off: 0, glow: 0 });
			} else {
				out.push({ key: `gone ${s.key}`, x: a.x, y: (s.lane ?? 0) * LANE, width: a.width, tone: s.tone, draw: 1, off: t, glow: 0 });
			}
		}
		for (const s of move.to) {
			const b = box(s);
			const y = (s.lane ?? 0) * LANE;
			const old = before.get(s.key!);
			const parent = still ? undefined : before.get(parentKey(s.key!));
			if (still || old) {
				const a = old ? box(old) : b;
				const k = easeOut(t);
				out.push({ key: s.key!, x: mix(a.x, b.x, k), y, width: mix(a.width, b.width, k), tone: s.tone, label: s.label, draw: 1, off: 0, glow: welds.has(s.key!) ? glowLevel(phase(t, 0.55, 1)) * (1 - phase(t, 0.85, 1)) : 0 });
			} else if (parent && parentKey(s.key!) !== s.key) {
				// A split part starts as the whole parent and parts from its sibling at the cut.
				const a = box(parent);
				const k = easeOut(phase(t, 0.2, 1));
				const gap = 3 * Math.sin(Math.PI * phase(t, 0.2, 1));
				const right = s.key!.endsWith('.1');
				out.push({ key: s.key!, x: mix(a.x, b.x, k) + (right ? gap : 0), y, width: Math.max(1, mix(a.width, b.width, k) - gap), tone: s.tone, label: s.label, draw: 1, off: 0, glow: 0 });
			} else {
				out.push({ key: s.key!, x: b.x, y, width: b.width, tone: s.tone, label: s.label, draw: easeOut(phase(t, 0.15, 0.85)), off: 0, glow: 0 });
			}
		}
		return out;
	});

	/** Cuts made this step: where a span's `.0` part ends, a spark. */
	const cuts = $derived.by(() => {
		if (move.from === move.to || t >= 1) return [];
		const before = new Set(move.from.map((s) => s.key));
		return move.to
			.filter((s) => s.key!.endsWith('.0') && before.has(parentKey(s.key!)) && !before.has(s.key))
			.map((s) => ({ key: s.key!, x: axis.at(s.to), y: (s.lane ?? 0) * LANE, glow: glowLevel(phase(t, 0, 0.6)) * (1 - phase(t, 0.6, 1)) }));
	});

	const tickList = $derived(axis.ticks(Math.max(2, Math.min(ticks, Math.floor(width / 60)))));
</script>

<div class="line" bind:clientWidth={width}>
	<svg {width} height={axisY + 24} role="img" aria-label={label}>
		<line class="axis" x1={PAD - 6} x2={width - PAD + 6} y1={axisY} y2={axisY} />
		{#each tickList as v (v)}
			{@const x = Math.round(axis.at(v)) + 0.5}
			<line class="tick" x1={x} x2={x} y1={axisY} y2={axisY + 4} />
			<text class="num" {x} y={axisY + 14}>{compact(v)}</text>
		{/each}
		<g transform="translate(0 4)">
			{#each drawn as s (s.key)}
				<Span x={s.x} y={s.y} width={s.width} tone={s.tone} label={s.label} draw={s.draw} off={s.off} glow={s.glow} />
			{/each}
			{#each cuts as c (c.key)}
				<rect class="spark" x={c.x - 1} y={c.y - 4} width={2} height={20} opacity={Math.min(1, c.glow)} />
			{/each}
		</g>
		{#each points as p, i (p.key ?? i)}
			{@const x = Math.round(axis.at(p.at))}
			<rect x={x - 2} y={axisY - 2} width={4} height={4} style:fill={toneVar(p.tone, 'warm')} class="point" />
			{#if p.label}<text class="num" {x} y={axisY - 9} style:fill={toneVar(p.tone, 'warm')}>{p.label}</text>{/if}
		{/each}
	</svg>
</div>

<style>
	.line {
		width: 100%;
		font-family: var(--pixel);
	}
	svg {
		display: block;
		overflow: visible;
	}
	.axis,
	.tick {
		stroke: var(--dim);
		shape-rendering: crispEdges;
	}
	.num {
		font-size: 12px;
		fill: var(--dim);
		text-anchor: middle;
	}
	.spark {
		fill: var(--warm-a);
		filter: drop-shadow(0 0 4px var(--warm-a));
	}
	.point {
		filter: drop-shadow(0 0 3px var(--warm-a));
	}
</style>

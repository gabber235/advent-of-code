<script lang="ts" generics="V">
	import { compact } from './numberLine';
	import { angleBetween, angleOf, arcPath, nearestTurn, pointAt, rimArc, turnTo } from './ring';
	import { anticipate, overshoot, phase } from './structural-motion';
	import { mix, toneVar, Transit } from './transit.svelte';
	import { DURATION, easeInOut, easeOut, glowLevel } from '../motion/motion';
	import type { Tone } from '../surface/ascii';

	/**
	 * A circular list or a dial: `size` places round a rim, clockwise from twelve o clock. A `pointer`
	 * is a needle that winds up, swings to its place, overshoots and settles; the ticks it sweeps over
	 * glow behind it and fade, like phosphor after the beam. With `items` (one per place, optional),
	 * values sit on the rim; with `keyOf`, an item that jumps is lifted off the rim and carried round the
	 * short way while its neighbours slide one place along, and a new one is struck onto the rim, flaring
	 * and settling. An `arc` is a brace outside the rim over a run of places (a period, a window): drawn
	 * in by the beam when it appears, gliding when its run changes, fading when it goes.
	 */
	let {
		size,
		items,
		keyOf,
		text = (v) => String(v),
		tone,
		pointer = null,
		turn = 'short',
		ticks = true,
		major = 10,
		tickTone,
		arc = null,
		duration = DURATION.small * 2.5,
		label
	}: {
		size: number;
		items?: readonly (V | null | undefined)[];
		keyOf?: (value: V) => unknown;
		text?: (value: V, place: number) => string;
		tone?: (value: V, place: number) => Tone | undefined;
		/** The place the needle points at. With `turn: 'exact'` it is unwrapped: 250 on a ring of 100 is 2.5 turns. */
		pointer?: number | null;
		/** How the needle reaches a new place: the short way, clockwise, counter clockwise, or exactly as counted. */
		turn?: 'short' | 'cw' | 'ccw' | 'exact';
		ticks?: boolean;
		/** Every `major`th tick is longer and numbered. */
		major?: number;
		tickTone?: (place: number) => Tone | undefined;
		/** A brace over places `from` through `to`, clockwise, with an optional word beside it. */
		arc?: { from: number; to: number; tone?: Tone; label?: string } | null;
		duration?: number;
		label: string;
	} = $props();

	const R = 80;

	let lastAngle: number | null = null;
	const needle = $derived.by(() => {
		if (pointer == null) return (lastAngle = null);
		const at = turn === 'exact' ? (pointer / size) * 360 - 90 : angleOf(pointer, size);
		if (lastAngle == null || turn === 'exact') return (lastAngle = at);
		const next = turn === 'short' ? nearestTurn(lastAngle, at) : turnTo(lastAngle, at, turn === 'cw' ? 1 : -1);
		return (lastAngle = next);
	});

	const move = new Transit(
		() => ({ items, needle, arc }),
		() => duration
	);
	const t = $derived(move.t);

	const angle = $derived.by(() => {
		const a = move.from.needle;
		const b = move.to.needle;
		if (b == null) return null;
		if (a == null || a === b) return b;
		const ease = Math.abs(b - a) > 40 ? anticipate : overshoot;
		return mix(a, b, ease(t));
	});

	/** How bright the tick at `deg` is: lit as the needle passes and fading over the next 70 degrees. */
	function afterglow(deg: number): number {
		const a = move.from.needle;
		const b = move.to.needle;
		if (a == null || b == null || angle == null || a === b || t >= 1) return 0;
		const dir = Math.sign(b - a);
		const travelled = (angle - a) * dir;
		const reach = ((((deg - a) * dir) % 360) + 360) % 360;
		const turns = Math.floor((travelled - reach) / 360);
		if (travelled < reach) return 0;
		const behind = travelled - reach - turns * 360;
		return Math.max(0, 1 - behind / 70) * (1 - phase(t, 0.7, 1));
	}

	const tickList = $derived.by(() => {
		if (!ticks) return [];
		const every = size > 120 ? Math.ceil(size / 120) : 1;
		const out: { place: number; deg: number; big: boolean }[] = [];
		for (let i = 0; i < size; i += every) out.push({ place: i, deg: angleOf(i, size), big: i % major === 0 });
		return out;
	});

	const placed = $derived.by(() => {
		const now = move.to.items;
		if (!now) return [];
		const before = move.from.items;
		const where = new Map<unknown, number>();
		if (keyOf && before && before !== now) before.forEach((v, i) => v != null && where.set(keyOf(v), i));
		// Items sit on the rim like beads on a string, each centred on its place; a jump lifts off the
		// string toward the middle, where nothing sits, travels round inside and sets back down.
		const chip = Math.min(28, ((2 * Math.PI * R) / size) * 0.6);
		return now.flatMap((v, i) => {
			if (v == null) return [];
			const was = keyOf ? where.get(keyOf(v)) : undefined;
			let deg = angleOf(i, size);
			let up = 0;
			if (was !== undefined && was !== i) {
				const steps = Math.abs(nearestTurn(angleOf(was, size), deg) - angleOf(was, size)) / (360 / size);
				// A jump lifts off the rim first, travels while up, and sets down after it arrives.
				const local = steps > 1.5 ? easeInOut(phase(t, 0.2, 0.8)) : easeInOut(t);
				deg = angleBetween(was, i, size, local);
				if (steps > 1.5) up = easeInOut(phase(t, 0, 0.2)) * (1 - easeInOut(phase(t, 0.8, 1)));
			}
			const p = pointAt(deg, R - up * chip * 1.25);
			const label = text(v, i);
			// A new keyed item is struck onto the rim: it flares too bright and big, and settles.
			const born = keyOf && before && before !== now && was === undefined ? t : 1;
			return [{ key: keyOf ? keyOf(v) : i, x: p.x, y: p.y, up, chip, label, born, font: chip * Math.min(0.72, 1.3 / Math.max(1, label.length)), color: toneVar(tone?.(v, i), 'cool') }];
		});
	});

	/** The brace: the beam draws it in, it glides to a new run, and it fades out when it goes. */
	const RB = R + 13;
	const brace = $derived.by(() => {
		const a = move.from.arc;
		const b = move.to.arc;
		const at = (x: NonNullable<typeof arc>) => rimArc(x.from, x.to, size);
		if (!b) return a && t < 1 ? { ...at(a), draw: 1, opacity: 1 - easeOut(t), tone: a.tone, label: a.label } : null;
		const end = at(b);
		if (!a) return { ...end, draw: easeOut(t), opacity: glowLevel(t), tone: b.tone, label: b.label };
		const start = at(a);
		const k = easeInOut(t);
		const lo = mix(start.start, nearestTurn(start.start, end.start), k);
		return { start: lo, end: lo + mix(start.end - start.start, end.end - end.start, k), draw: 1, opacity: 1, tone: b.tone, label: b.label };
	});
</script>

<svg class="ring" viewBox="-110 -110 220 220" role="img" aria-label={label}>
	<circle r={R} class="rim" />
	{#each tickList as tick (tick.place)}
		{@const a = pointAt(tick.deg, R)}
		{@const b = pointAt(tick.deg, R + (tick.big ? 9 : 5))}
		{@const lit = afterglow(tick.deg)}
		<line
			x1={a.x}
			y1={a.y}
			x2={b.x}
			y2={b.y}
			stroke={lit > 0.02 ? 'var(--warm-a)' : toneVar(tickTone?.(tick.place), tick.big ? 'mid' : 'line')}
			stroke-opacity={lit > 0.02 ? 0.35 + 0.65 * lit : 1}
			stroke-width={tick.big ? 1.6 : 1}
		/>
		{#if tick.big && !items}
			{@const l = pointAt(tick.deg, R + 19)}
			<text x={l.x} y={l.y} class="num">{compact(tick.place)}</text>
		{/if}
	{/each}
	{#if brace}
		{@const end = brace.start + (brace.end - brace.start) * brace.draw}
		{@const color = toneVar(brace.tone, 'warm')}
		<g class="brace" style:color style:opacity={Math.min(1, brace.opacity)} style:filter={brace.opacity > 1 ? `brightness(${brace.opacity})` : null}>
			<path d={arcPath(brace.start, end, RB)} />
			<!-- The ends turn in toward the rim; the far end rides on the beam's head while it draws. -->
			{#each [brace.start, end] as deg, i (i)}
				{@const p = pointAt(deg, RB)}
				{@const q = pointAt(deg, RB - 6)}
				<line x1={p.x} y1={p.y} x2={q.x} y2={q.y} />
			{/each}
			{#if brace.label}
				{@const l = pointAt((brace.start + brace.end) / 2, RB + 10)}
				<text x={l.x} y={l.y} class="brace-label" opacity={phase(brace.draw, 0.6, 1)}>{brace.label}</text>
			{/if}
		</g>
	{/if}
	{#each placed as item (item.key)}
		<g transform="translate({item.x} {item.y}) scale({1 + 0.35 * (1 - easeOut(item.born))})" class:up={item.up > 0.05} style:opacity={Math.min(1, item.born * 4)} style:filter={item.born < 1 ? `brightness(${glowLevel(item.born)})` : null}>
			{#if item.chip >= 10}
				<rect x={-item.chip / 2} y={-item.chip / 2} width={item.chip} height={item.chip} class="chip" style:stroke={item.color} />
				<text class="label" style:fill={item.color} style:font-size="{item.font}px">{item.label}</text>
			{:else}
				<rect x={-1.5} y={-1.5} width={3} height={3} style:fill={item.color} />
			{/if}
		</g>
	{/each}
	{#if angle != null}
		<g transform="rotate({angle})" class="needle">
			<polygon points="-6,-3 {R - 22},-1 {R - 16},0 {R - 22},1 -6,3" />
		</g>
		<rect x="-5" y="-5" width="10" height="10" class="cap" />
	{/if}
</svg>

<style>
	.ring {
		display: block;
		width: 100%;
		max-height: 360px;
		overflow: visible;
		font-family: var(--pixel);
	}
	.rim {
		fill: rgba(27, 80, 71, 0.12);
		stroke: var(--line);
	}
	line {
		shape-rendering: crispEdges;
	}
	text {
		text-anchor: middle;
		dominant-baseline: central;
	}
	/* Sized so the numbers read at 11 px or more where the dial is drawn small (a phone, two dials side by side). */
	.num {
		font-size: 16px;
		fill: var(--dim);
	}
	/* A tone change fades like a glow. */
	.chip,
	.label {
		transition:
			stroke 300ms var(--ease-out),
			fill 300ms var(--ease-out);
	}
	.chip {
		fill: var(--bg);
		stroke-width: 1;
		shape-rendering: crispEdges;
	}
	.up .chip {
		stroke: var(--warm-a) !important;
		filter: drop-shadow(0 0 3px var(--warm-a));
	}
	.up .label {
		fill: var(--warm-a) !important;
	}
	.brace path,
	.brace line {
		fill: none;
		stroke: currentColor;
		stroke-width: 1.6;
	}
	.brace-label {
		font-size: 16px;
		fill: currentColor;
	}
	.needle polygon {
		fill: var(--warm-a);
		filter: drop-shadow(0 0 3px var(--warm-a));
	}
	.cap {
		fill: var(--bg);
		stroke: var(--warm-a);
		shape-rendering: crispEdges;
	}
	@media (prefers-reduced-motion: reduce) {
		.chip,
		.label {
			transition: none;
		}
	}
</style>

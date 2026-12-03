<script lang="ts" generics="V">
	import { compact } from './numberLine';
	import { angleBetween, angleOf, arcPath, nearestTurn, pointAt, rimArc, turnTo, wrap } from './ring';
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
	 * and settling. An `arc` is a brace outside the rim, clear of the items, over a run of places (a
	 * period, a window): drawn in by the beam when it appears, gliding when its run changes, fading when
	 * it goes. With `hops`, it is a count instead: it runs clockwise from the item at `from` to the item
	 * at `to`, marking each place it passes with +1, +2, … as its head reaches it, and ends in an arrow
	 * on `to`; `from` equal to `to` is a whole turn.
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
		/** A brace over places `from` through `to`, clockwise, with an optional word beside it; with `hops`, a count from `from` to `to`. */
		arc?: { from: number; to: number; tone?: Tone; label?: string; hops?: boolean } | null;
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
	// The needle keeps its own clock: a change to the items or the arc alone leaves it standing.
	const swing = new Transit(
		() => needle,
		() => duration
	);

	// A new place that comes while the needle still swings sets off from where it stands, not from the
	// place it was heading for, so a fast run never makes it jump.
	let shownAngle: number | null = null;
	let heading: number | null = null;
	let begin: number | null = null;
	const angle = $derived.by(() => {
		const b = swing.to;
		if (b == null) return (shownAngle = heading = begin = null);
		if (b !== heading) {
			begin = shownAngle ?? swing.from ?? b;
			heading = b;
		}
		const a = begin;
		if (a == null || a === b) return (shownAngle = b);
		const ease = Math.abs(b - a) > 40 ? anticipate : overshoot;
		return (shownAngle = mix(a, b, ease(swing.t)));
	});

	/** How bright the tick at `deg` is: lit as the needle passes and fading over the next 70 degrees. */
	function afterglow(deg: number): number {
		const a = swing.from;
		const b = swing.to;
		if (a == null || b == null || angle == null || a === b || swing.t >= 1) return 0;
		const dir = Math.sign(b - a);
		const travelled = (angle - a) * dir;
		const reach = ((((deg - a) * dir) % 360) + 360) % 360;
		const turns = Math.floor((travelled - reach) / 360);
		if (travelled < reach) return 0;
		const behind = travelled - reach - turns * 360;
		return Math.max(0, 1 - behind / 70) * (1 - phase(swing.t, 0.7, 1));
	}

	const tickList = $derived.by(() => {
		if (!ticks) return [];
		const every = size > 120 ? Math.ceil(size / 120) : 1;
		const out: { place: number; deg: number; big: boolean }[] = [];
		for (let i = 0; i < size; i += every) out.push({ place: i, deg: angleOf(i, size), big: i % major === 0 });
		return out;
	});

	/** The side of an item's box on the rim. */
	const chip = $derived(Math.min(28, ((2 * Math.PI * R) / size) * 0.6));

	const placed = $derived.by(() => {
		const now = move.to.items;
		if (!now) return [];
		const before = move.from.items;
		const where = new Map<unknown, number>();
		if (keyOf && before && before !== now) before.forEach((v, i) => v != null && where.set(keyOf(v), i));
		// Items sit on the rim like beads on a string, each centred on its place; a jump lifts off the
		// string toward the middle, where nothing sits, travels round inside and sets back down.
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

	/** Where a ray from the centre at `deg` leaves the box of the item it points at. */
	const edge = (deg: number) => {
		const rad = (deg * Math.PI) / 180;
		return R + chip / 2 / Math.max(Math.abs(Math.cos(rad)), Math.abs(Math.sin(rad)));
	};
	/** The needle's tip: short of the items' boxes at any angle, so it never crosses their letters. */
	const tip = $derived(items ? R - chip * 0.71 - 3 : R - 16);

	/** The brace's radius: clear of the items' boxes (their corners included), or just outside the ticks. */
	const RB = $derived(items ? R + chip * 0.72 + 6 : R + 13);

	/** A hop count: the places it passes, the share of it drawn, and how it fades when it goes. */
	const hops = $derived.by(() => {
		const a = move.from.arc;
		const b = move.to.arc;
		const live = b?.hops ? b : null;
		const gone = !live && a?.hops && t < 1 ? a : null;
		const h = live ?? gone;
		if (!h) return null;
		const n = wrap(h.to - h.from, size) || size;
		const start = angleOf(h.from, size);
		const fresh = !a?.hops || a.from !== h.from || a.to !== h.to;
		const draw = gone ? 1 : fresh ? easeInOut(t) : 1;
		return { n, start, step: 360 / size, draw, opacity: gone ? 1 - easeOut(t) : 1, tone: h.tone };
	});

	/** The brace: the beam draws it in, it glides to a new run, and it fades out when it goes. */
	const brace = $derived.by(() => {
		const a = move.from.arc?.hops ? null : move.from.arc;
		const b = move.to.arc?.hops ? null : move.to.arc;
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
	{#if hops}
		{@const head = hops.start + hops.n * hops.step * hops.draw}
		{@const color = toneVar(hops.tone, 'warm')}
		{@const run = hops.n * hops.draw}
		<g class="hops" style:color style:opacity={hops.opacity}>
			<!-- It sets off from the edge of the first item's box and runs round outside the boxes. -->
			<line x1={pointAt(hops.start, edge(hops.start)).x} y1={pointAt(hops.start, edge(hops.start)).y} x2={pointAt(hops.start, RB).x} y2={pointAt(hops.start, RB).y} />
			{#if hops.draw > 0}
				<path d={arcPath(hops.start, Math.max(hops.start + 0.01, Math.min(head, hops.start + 359.5)), RB)} />
			{/if}
			<!-- Each place's mark and number fade in as the head reaches it; the last, the distance, is larger. -->
			{#each { length: hops.n } as _, k (k)}
				{@const deg = hops.start + (k + 1) * hops.step}
				{@const last = k + 1 === hops.n}
				{@const seen = Math.max(0, Math.min(1, (run - k - 1) * 3 + 1))}
				{@const l = pointAt(deg, RB + (last ? 19 : 15))}
				{#if seen > 0}
					<g opacity={seen}>
						{#if last}
							{@const tip = pointAt(deg, edge(deg) + 1)}
							{@const back = pointAt(deg, RB)}
							<line x1={back.x} y1={back.y} x2={tip.x} y2={tip.y} />
							<polygon points="{tip.x},{tip.y} {pointAt(deg - 3, edge(deg) + 7).x},{pointAt(deg - 3, edge(deg) + 7).y} {pointAt(deg + 3, edge(deg) + 7).x},{pointAt(deg + 3, edge(deg) + 7).y}" />
						{:else}
							<line x1={pointAt(deg, RB - 4).x} y1={pointAt(deg, RB - 4).y} x2={pointAt(deg, RB + 4).x} y2={pointAt(deg, RB + 4).y} />
						{/if}
						<text x={l.x} y={l.y} class="hop" class:last>+{k + 1}</text>
					</g>
				{/if}
			{/each}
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
			<polygon points="-6,-3 {tip - 6},-1 {tip},0 {tip - 6},1 -6,3" />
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
	.hops path,
	.hops line {
		fill: none;
		stroke: currentColor;
		stroke-width: 1.6;
	}
	.hops polygon {
		fill: currentColor;
	}
	.hop {
		font-size: 17px;
		fill: currentColor;
		opacity: 0.7;
	}
	.hop.last {
		font-size: 21px;
		opacity: 1;
		filter: drop-shadow(0 0 3px currentColor);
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

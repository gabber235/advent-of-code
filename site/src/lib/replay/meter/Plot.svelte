<script lang="ts">
	import { compact as short } from '../space/numberLine';
	import { easeOut, DURATION } from '../motion/motion';
	import { mix, Transit } from '../space/transit.svelte';

	/**
	 * A series drawn by the pen of a chart recorder: new values are inked from the last point on, the pen
	 * a bright dot at the tip, and when the range grows the paper rescales smoothly instead of jumping.
	 * The line steps between values, as a pen that holds each reading would. `compact` drops the labels
	 * and frame, for a sparkline in a line of text.
	 */
	let {
		values,
		min,
		max,
		label,
		height = 90,
		compact = false,
		duration = DURATION.small * 2
	}: {
		values: readonly number[];
		/** Fixed ends of the range; by default the range of the values. */
		min?: number;
		max?: number;
		label?: string;
		height?: number;
		compact?: boolean;
		duration?: number;
	} = $props();

	let width = $state(240);
	const move = new Transit(
		() => values,
		() => duration
	);
	const range = (vs: readonly number[]) => ({ lo: min ?? Math.min(0, ...vs), hi: max ?? Math.max(1, ...vs) });

	const pad = $derived(compact ? 2 : 6);
	const left = $derived(compact ? 2 : 40);
	const drawn = $derived.by(() => {
		const { from, to, t } = move;
		const k = easeOut(t);
		const a = range(from.length ? from : to);
		const b = range(to);
		const lo = mix(a.lo, b.lo, k);
		const hi = mix(a.hi, b.hi, k);
		const grows = to.length > from.length;
		const n = Math.max(1, mix(grows ? Math.max(1, from.length) : to.length, to.length, k));
		const w = width - left - pad;
		const h = height - pad * 2;
		const step = n > 1 ? w / (n - 1) : 0;
		const y = (v: number) => pad + (hi === lo ? h / 2 : h - ((v - lo) / (hi - lo)) * h);
		const x = (i: number) => left + i * step;
		const end = grows ? mix(Math.max(0, from.length - 1), to.length - 1, k) : to.length - 1;
		let d = '';
		let tip = { x: x(0), y: y(to[0] ?? 0) };
		for (let i = 0; i <= Math.floor(end) && i < to.length; i++) {
			const px = Math.round(x(i));
			const py = Math.round(y(to[i])) + 0.5;
			d += i === 0 ? `M${px} ${py}` : ` V${py}`;
			const next = i + 1 <= end ? Math.round(x(i + 1)) : Math.round(x(i) + step * (end - i));
			d += ` H${next}`;
			tip = { x: next, y: py };
		}
		// The labels name the range being moved to, not the in-between ones the paper passes through.
		return { d, tip, lo: b.lo, hi: b.hi };
	});
</script>

<svelte:element this={compact ? 'span' : 'div'} class="plot" class:compact bind:clientWidth={width} style:height="{height}px">
	<svg {width} {height} role="img" aria-label={label ?? 'plot'}>
		{#if !compact}
			<line class="frame" x1={left - 4} x2={left - 4} y1={pad} y2={height - pad} />
			<text class="num" x={left - 8} y={pad + 4}>{short(drawn.hi)}</text>
			<text class="num" x={left - 8} y={height - pad}>{short(drawn.lo)}</text>
		{/if}
		<path class="ink" d={drawn.d} />
		{#if values.length}
			<rect class="pen" x={drawn.tip.x - 1.5} y={drawn.tip.y - 2} width="3" height="3" />
		{/if}
	</svg>
	{#if label && !compact}<span class="label">{label}</span>{/if}
</svelte:element>

<style>
	.plot {
		position: relative;
		width: 100%;
		font-family: var(--pixel);
	}
	.plot.compact {
		display: inline-block;
		width: 6em;
		vertical-align: middle;
	}
	svg {
		display: block;
		overflow: visible;
	}
	.frame {
		stroke: var(--line);
		shape-rendering: crispEdges;
	}
	.num {
		font-size: 12px;
		fill: var(--dim);
		text-anchor: end;
	}
	.ink {
		fill: none;
		stroke: var(--cool-mid);
		stroke-width: 1;
		shape-rendering: crispEdges;
		filter: drop-shadow(0 0 2px rgba(79, 227, 208, 0.5));
	}
	.pen {
		fill: var(--warm-a);
		filter: drop-shadow(0 0 3px var(--warm-a));
	}
	.label {
		position: absolute;
		top: 0;
		left: 46px;
		font-size: 14px;
		color: var(--dim);
		text-shadow: none;
	}
</style>

<script lang="ts">
	import Redact from '../timeline/Redact.svelte';
	import { isHidden, type Hidden } from '../timeline/redact';
	import { easeOut, glowLevel, steps, DURATION } from '../motion/motion';
	import type { Tone } from '../surface/ascii';
	import { arrow, type Cell } from './table';
	import { phase } from './structural-motion';
	import { toneVar, Transit } from './transit.svelte';

	/**
	 * A DP table or matrix. When the `current` cell is computed, its `from` cells light up as sources,
	 * arrows are drawn from each of them by the beam, and then the new value is typed into the cell,
	 * which glows too bright and settles. Cells that are not filled yet stay dark. Cells too small for
	 * digits show their tone only, like a heat map.
	 */
	let {
		rows,
		cols,
		value,
		current = null,
		from = [],
		tone,
		rowLabels,
		colLabels,
		maxCell = 34,
		duration = DURATION.small * 2.5,
		label
	}: {
		rows: number;
		cols: number;
		/** A cell's value; `undefined` while it is not filled. */
		value: (row: number, col: number) => string | number | Hidden | undefined;
		current?: Cell | null;
		/** The cells `current` was computed from. */
		from?: readonly Cell[];
		tone?: (row: number, col: number) => Tone | undefined;
		rowLabels?: readonly string[];
		colLabels?: readonly string[];
		maxCell?: number;
		duration?: number;
		label: string;
	} = $props();

	let width = $state(320);
	const head = $derived(rowLabels ? 1 : 0);
	const top = $derived(colLabels ? 1 : 0);
	const size = $derived(Math.max(6, Math.min(maxCell, Math.floor(width / (cols + head)))));
	const digits = $derived(size >= 16);

	const move = new Transit(
		() => ({ current, from }),
		() => duration
	);
	const t = $derived(move.t);
	const fresh = $derived(move.from !== move.to);

	const same = (a: Cell | null | undefined, b: Cell | null | undefined) => !!a && !!b && a.row === b.row && a.col === b.col;
	const isSource = (r: number, c: number) => move.to.from.some((s) => s.row === r && s.col === c);

	function cellStyle(r: number, c: number) {
		const v = value(r, c);
		const color = toneVar(tone?.(r, c), 'cool');
		let glow = 0;
		if (fresh && same(move.to.current, { row: r, col: c })) glow = glowLevel(phase(t, 0.45, 1));
		else if (fresh && isSource(r, c)) glow = glowLevel(phase(t, 0, 0.5)) * (1 - phase(t, 0.6, 1)) * 0.8;
		return { v, color, glow };
	}

	/** The new value, typed character by character once the arrows have arrived. */
	function typed(v: string | number, r: number, c: number) {
		const s = String(v);
		if (!fresh || !same(move.to.current, { row: r, col: c })) return s;
		const k = steps(Math.max(1, s.length))(phase(t, 0.45, 0.85) + 1e-9);
		return s.slice(0, Math.round(k * s.length));
	}
</script>

<div class="table" bind:clientWidth={width} role="img" aria-label={label} style:--size="{size}px">
	<div class="inner">
	<div class="grid" style:grid-template-columns="repeat({cols + head}, var(--size))">
		{#if colLabels}
			{#if head}<span></span>{/if}
			{#each { length: cols } as _, c (c)}<span class="label">{colLabels[c] ?? ''}</span>{/each}
		{/if}
		{#each { length: rows } as _, r (r)}
			{#if rowLabels}<span class="label">{rowLabels[r] ?? ''}</span>{/if}
			{#each { length: cols } as _, c (c)}
				{@const s = cellStyle(r, c)}
				<span
					class="cell"
					class:empty={s.v === undefined}
					class:current={same(move.to.current, { row: r, col: c })}
					class:source={isSource(r, c)}
					style:--c={s.color}
					style:filter={s.glow > 0 && s.glow !== 1 ? `brightness(${1 + 0.7 * s.glow}) drop-shadow(0 0 ${3 * s.glow}px ${s.color})` : null}
				>
					{#if s.v !== undefined && digits}
						{#if isHidden(s.v)}<Redact value={s.v} width={2} />{:else}{typed(s.v, r, c)}{/if}
					{/if}
				</span>
			{/each}
		{/each}
	</div>
	{#if move.to.current && digits}
		<svg class="arrows" width={(cols + head) * size} height={(rows + top) * size}>
			<g transform="translate({head * size} {top * size})">
				{#each move.to.from as s, i (`${s.row},${s.col}`)}
					{@const a = arrow(s, move.to.current, size, 0.32)}
					{@const k = fresh ? easeOut(phase(t, i * 0.08, 0.45 + i * 0.08)) : 1}
					{#if k > 0}
						{@const x2 = a.x1 + (a.x2 - a.x1) * k}
						{@const y2 = a.y1 + (a.y2 - a.y1) * k}
						{@const len = Math.hypot(a.x2 - a.x1, a.y2 - a.y1) || 1}
						{@const ux = (a.x2 - a.x1) / len}
						{@const uy = (a.y2 - a.y1) / len}
						<line x1={a.x1} y1={a.y1} {x2} {y2} />
						<polygon points="{x2},{y2} {x2 - ux * 5 - uy * 3},{y2 - uy * 5 + ux * 3} {x2 - ux * 5 + uy * 3},{y2 - uy * 5 - ux * 3}" />
					{/if}
				{/each}
			</g>
		</svg>
	{/if}
	</div>
</div>

<style>
	.table {
		position: relative;
		width: 100%;
		font-family: var(--pixel);
		overflow-x: auto;
	}
	.inner {
		position: relative;
		width: max-content;
		margin: 0 auto;
	}
	.grid {
		display: grid;
	}
	.cell,
	.label {
		height: var(--size);
		display: grid;
		place-items: center;
		font-size: calc(var(--size) * 0.55);
		line-height: 1;
		overflow: hidden;
	}
	.label {
		color: var(--dim);
		text-shadow: none;
	}
	.cell {
		color: var(--c);
		box-shadow: inset 0 0 0 1px rgba(27, 80, 71, 0.6);
		background: color-mix(in srgb, var(--c) 9%, transparent);
	}
	.cell.empty {
		background: none;
	}
	.cell.source {
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--c) 70%, transparent);
	}
	.cell.current {
		color: var(--warm-a);
		box-shadow: inset 0 0 0 1px var(--warm-a);
		background: rgba(255, 226, 122, 0.12);
	}
	.arrows {
		position: absolute;
		top: 0;
		left: 0;
		pointer-events: none;
		overflow: visible;
	}
	.arrows line {
		stroke: var(--warm-a);
		stroke-width: 1.5;
	}
	.arrows polygon {
		fill: var(--warm-a);
	}
</style>

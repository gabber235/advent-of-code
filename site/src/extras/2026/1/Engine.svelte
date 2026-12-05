<script lang="ts">
	import { Counter } from '#lib/replay/index.js';

	/**
	 * The old engine, facing left, with its plate on the side: the running product (`name` says which
	 * variable it is). Its head lamp warms on the return line, the finish of a part (`lamp`, 0 to about
	 * 1.6, glowing past full and settling), and stays lit. On the developer's input the plate is sealed:
	 * one colour, nothing written on it (see `heat.ts`).
	 */
	let {
		x,
		w,
		h,
		value,
		name,
		hidden = false,
		lamp = 0
	}: { x: number; w: number; h: number; value: number | null; name: string; hidden?: boolean; lamp?: number } = $props();

	const body = $derived(Math.max(24, h - 14));
	const plateH = $derived(Math.max(16, Math.min(30, body * 0.5)));
	/** The plate's digits shrink to fit its width (a long product on a phone). */
	const font = $derived(Math.max(10, Math.min(24, plateH * 0.8, (w - 52) / (Math.max(1, String(value ?? 0).length) * 0.6))));</script>

<div class="engine" style:left="{x}px" style:width="{w}px" style:height="{h}px" style:--lamp={Math.min(1, lamp)}>
	<svg width={w} height={h} shape-rendering="crispEdges" aria-hidden="true">
		<!-- Boiler, cab, chimney, cowcatcher and wheels on whole pixels. -->
		<rect class="body" x="10" y={h - 14 - body * 0.72} width={w - 30} height={body * 0.72} />
		<rect class="body" x={w - 24} y={h - 14 - body} width="22" height={body} />
		<rect class="roof" x={w - 27} y={h - 16 - body} width="28" height="3" />
		<rect class="body" x="18" y={h - 14 - body * 0.72 - 9} width="8" height="9" />
		<path class="catch" d="M10 {h - 14}l-8 0l8 -8z" />
		<rect class="lampbox" x="4" y={h - 14 - body * 0.72 + 2} width="6" height="6" />
		{#each [0.22, 0.5, 0.82] as k (k)}
			<rect class="wheel" x={10 + (w - 30) * k - 4} y={h - 12} width="8" height="8" />
		{/each}
		<line class="rail" x1="0" x2={w} y1={h - 3} y2={h - 3} />
	</svg>
	<span class="glow" style:left="0px" style:top="{h - 14 - body * 0.72 - 6}px" style:filter={lamp > 1 ? `brightness(${lamp})` : null}></span>
	<span class="plate" style:left="14px" style:width="{w - 44}px" style:top="{h - 14 - body * 0.72 / 2 - plateH / 2}px" style:height="{plateH}px" style:font-size="{font}px">
		{#if hidden}
			<span class="sealed"></span>
		{:else if value !== null}
			<Counter {value} size={font} tone="warm" />
		{:else}
			<span class="name">{name}</span>
		{/if}
	</span>
</div>

<style>
	.engine {
		position: absolute;
		bottom: 0;
	}
	svg {
		position: absolute;
		inset: 0;
	}
	.body {
		fill: color-mix(in srgb, var(--cool-mid) 14%, var(--bg));
		stroke: var(--cool-mid);
		stroke-width: 1;
	}
	.roof {
		fill: var(--cool-mid);
	}
	.catch {
		fill: var(--dim);
	}
	.wheel {
		fill: var(--bg);
		stroke: var(--cool-b);
	}
	.rail {
		stroke: var(--line);
		stroke-width: 2;
	}
	.lampbox {
		fill: color-mix(in srgb, var(--warm-a) calc(var(--lamp) * 100%), var(--dim));
	}
	/* The head lamp's light: a soft round glow in the lamp's own colour, fading in, never popping. */
	.glow {
		position: absolute;
		width: 18px;
		height: 18px;
		margin-left: -2px;
		border-radius: 50%;
		background: radial-gradient(circle, rgba(255, 226, 122, 0.85), rgba(255, 226, 122, 0) 70%);
		opacity: var(--lamp);
		pointer-events: none;
	}
	.plate {
		position: absolute;
		display: grid;
		place-items: center;
		overflow: hidden;
		box-sizing: border-box;
		border: 1px solid color-mix(in srgb, var(--warm-a) 50%, var(--line));
		background: var(--bg);
		font-family: var(--pixel);
		color: var(--warm-a);
	}
	/* The product on the developer's input: sealed, one colour, its size never shown. */
	.sealed {
		position: absolute;
		inset: 3px;
		background: color-mix(in srgb, var(--cool-b) 50%, var(--bg));
	}
	.name {
		color: var(--dim);
		font-family: var(--mono);
		font-size: 11px;
	}
</style>

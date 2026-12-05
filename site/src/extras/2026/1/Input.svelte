<script lang="ts">
	import { easeIn, easeOut } from '#lib/replay/index.js';
	import { NARROW, type ActorView } from '#lib/replay/stage/index.js';
	import Box from './Box.svelte';
	import { toneOf } from './tone';
	import { codesOf, inputCells, LABEL, reads, within } from './world';

	/**
	 * `input`, the code list pinned up in the shed: one paper slip per line. Its slips type in one after
	 * another; as the code reads a line its slip is torn off (the actor reading it draws the slip in
	 * flight) and a dashed outline stays where it hung. When the code is done with the input it switches
	 * off like a picture tube: down to a bright line, then a dot, then dark. On the developer's input it
	 * is a row of sealed slips, all one colour and never written on, with a bar showing how far the
	 * reading has come.
	 *
	 * `setup` names the lines that only look at the input (v3): on a `count` line its line breaks blink
	 * once, one after another, as the code counts them; from a `lazy` line on a dashed frame stands
	 * around the slips, chalked `numbers`: the lazy sequence over them, which reads nothing yet.
	 */
	let { view, takes, setup = null }: { view: ActorView; takes: readonly number[]; setup?: { count: readonly number[]; lazy: readonly number[] } | null } = $props();
	const step = $derived(view.steps[view.leaving ? view.prev.index : view.now.index]);
	const fresh = $derived(view.prev.index === view.now.index - 1 && !view.leaving && !view.entering);
	/**
	 * On the count line its line breaks light in a wave along the list, one after another on the step's
	 * own beat, and each stays faintly lit once counted; on the next step they fade. The part's first
	 * step only takes the input, so the count line is always stepped into and its beat runs.
	 */
	const isCount = (s: { line: number; data: unknown } | undefined) => !!setup && !!s && setup.count.includes(s.line) && !!s.data && 'lines' in (s.data as object);
	const counting = $derived(isCount(step) && !view.leaving);
	const counted = $derived(!counting && fresh && isCount(view.steps[view.now.index - 1]) ? 1 - within(view.t, 0, 0.3) : 0);
	const tick = $derived(fresh || counting ? view.t : 1);
	/** How lit the line break after code `i` is: up to full as the count passes it, settling to half. */
	const breakAt = (i: number) => {
		if (counted > 0) return 0.5 * counted;
		const k = within(tick, 0.05 + (0.6 * i) / Math.max(1, n), 0.3);
		return k < 0.5 ? 2 * k : 1 - (k - 0.5);
	};
	/** How far the `numbers` frame has been drawn: along its edges on the lazy line, whole after it. */
	const lazyAt = $derived.by(() => {
		if (!setup || !step) return -1;
		const k = view.steps.findIndex((s) => s.part === step.part && setup!.lazy.includes(s.line));
		return k;
	});
	const frame = $derived(lazyAt < 0 || (view.leaving ? view.prev.index : view.now.index) < lazyAt ? 0 : view.now.index === lazyAt && fresh ? within(view.t, 0, 0.7) : 1);
	const box = $derived.by(() => {
		if (n === 0) return { x: 12, y: LABEL + 2, w: Math.max(0, view.size.w - 24), h: Math.max(0, view.size.h - LABEL - 8) };
		let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
		for (let i = 0; i < n; i++) {
			const p = cells.at(i);
			x0 = Math.min(x0, p.x - cells.size * 0.56);
			x1 = Math.max(x1, p.x + cells.size * 0.56);
			y0 = Math.min(y0, p.y - cells.size * 0.45);
			y1 = Math.max(y1, p.y + cells.size * 0.45);
		}
		return { x: x0 - 4, y: y0 - 4, w: x1 - x0 + 8, h: y1 - y0 + 8 };
	});

	const codes = $derived(codesOf(view.actor.value));
	const n = $derived(codes.length);
	const cells = $derived(inputCells(n, { x: 0, y: 0, w: view.size.w, h: view.size.h }));
	const typing = $derived(view.entering ? within(view.t, 0, 0.85) : 1);

	/** How many lines the code has read in this part: the steps on a reading line so far, of all of them. */
	const part = $derived(view.steps[view.now.index]?.part);
	const total = $derived(view.steps.filter((s) => s.part === part && reads(s, takes)).length);
	const read = $derived(view.steps.slice(0, view.now.index + 1).filter((s) => s.part === part && reads(s, takes)).length);
	/**
	 * The newest slip leaves its place from its step's first frame: the reader draws it in flight from
	 * that very place, so two slips never stand on the same spot while the step waits to start.
	 */
	const torn = (i: number) => i < read;

	const off = $derived(view.leaving ? view.t : 0);
	const sy = $derived(view.leaving ? 1 - 0.97 * easeIn(within(off, 0, 0.45)) : 1);
	const sx = $derived(view.leaving ? 1 - 0.97 * easeIn(within(off, 0.45, 0.3)) : 1);
	const bright = $derived(view.leaving ? 1 + 1.6 * within(off, 0, 0.45) : 1);
	const fade = $derived(view.leaving ? 1 - easeOut(within(off, 0.7, 0.3)) : 1);
</script>

<div class="input" style:transform="scale({sx}, {sy})" style:filter={bright > 1 ? `brightness(${bright})` : null} style:opacity={fade}>
	<span class="label">input<span class="type">: String</span></span>
	{#if n > 0}
		{#each codes as code, i (i)}
			{@const p = cells.at(i)}
			{@const show = within(typing * n - i, 0, 1)}
			{#if show > 0}
				{#if torn(i)}
					<span class="hole" style:left="{p.x}px" style:top="{p.y}px" style:width="{cells.size * 1.12}px" style:height="{cells.size * 0.9}px"></span>
				{:else}
					<Box x={p.x} y={p.y} w={cells.size * 1.12} h={cells.size * 0.9} kind="slip" text={code} tone={toneOf(view.steps, code)} opacity={show} font={cells.size * 0.5} />
				{/if}
				{#if (counting || counted > 0) && breakAt(i) > 0}
					<!-- The line break at the end of this code's line, drawn on the slip's right end as it is counted. -->
					{@const s = cells.size}
					<svg class="break" style:left="{p.x + s * 0.3}px" style:top="{p.y - s * 0.2}px" width={s * 0.24} height={s * 0.4} viewBox="0 0 6 10" style:opacity={breakAt(i)} aria-hidden="true">
						<path d="M5 1v6H1M3 5L1 7l2 2" />
					</svg>
				{/if}
			{/if}
		{/each}
	{:else}
		<span class="secret" style:top="{LABEL + (view.size.h - LABEL) / 2 - 4}px" style:width="{Math.max(40, Math.min(360, view.size.w - 64))}px" style:clip-path="inset(0 {100 - typing * 100}% 0 0)" aria-label="input: sealed"></span>
		{#if counting && tick < 1}
			<!-- Counting the hidden lines: a beam runs along the block once, on the step's beat. -->
			{@const k = within(tick, 0.05, 0.8)}
			<span class="beam" style:left="{box.x + box.w * k}px" style:top="{box.y}px" style:height="{box.h}px" style:opacity={Math.min(within(k, 0, 0.1), 1 - within(k, 0.85, 0.15))}></span>
		{/if}
		<span class="bar" style:width="{Math.max(0, view.size.w - 32)}px"><i style:transform="scaleX({total ? read / total : 0})"></i></span>
	{/if}
	{#if frame > 0}
		<!-- `numbers`: a lazy sequence over the slips, drawn round them edge by edge. -->
		{@const per = 2 * (box.w + box.h)}
		<svg class="lazy" width={view.size.w} height={view.size.h} aria-hidden="true">
			<rect x={box.x + 0.5} y={box.y + 0.5} width={box.w} height={box.h} stroke-dasharray="4 3" style:clip-path="inset(0 {100 - Math.min(1, frame * per / Math.max(1, box.w)) * 100}% {100 - Math.min(1, Math.max(0, frame * per - box.w) / Math.max(1, box.h)) * 100}% 0)" />
		</svg>
		<span class="lazyname" style:right="{view.size.w - box.x - box.w}px" style:opacity={within(frame, 0.5, 0.5)}>numbers{#if view.size.w >= NARROW}<span class="type">: Sequence&lt;Int&gt;</span>{/if}</span>
	{/if}
</div>

<style>
	.input {
		position: absolute;
		inset: 0;
		transform-origin: 50% 55%;
	}
	.label {
		position: absolute;
		left: 8px;
		top: 1px;
		font-family: var(--mono);
		font-size: 12px;
		color: var(--cool-b);
		white-space: nowrap;
	}
	.type {
		color: var(--dim);
	}
	/* Where a slip hung before it was torn off. */
	.hole {
		position: absolute;
		transform: translate(-50%, -50%);
		box-sizing: border-box;
		border: 1px dashed var(--line);
		opacity: 0.6;
	}
	/* A counted line break: a small return mark drawn at the end of the slip's line, glowing warm. */
	.break {
		position: absolute;
		overflow: visible;
		pointer-events: none;
		filter: drop-shadow(0 0 3px rgba(255, 226, 122, 0.8));
	}
	.break path {
		fill: none;
		stroke: var(--warm-a);
		stroke-width: 1.4;
	}
	.beam {
		position: absolute;
		width: 2px;
		background: var(--cool-b);
		box-shadow: 0 0 8px var(--cool-b);
	}
	.lazy {
		position: absolute;
		inset: 0;
		overflow: visible;
		pointer-events: none;
	}
	.lazy rect {
		fill: none;
		stroke: var(--cool-mid);
		stroke-width: 1;
		shape-rendering: crispEdges;
	}
	.lazyname {
		position: absolute;
		top: 1px;
		font-family: var(--mono);
		font-size: 12px;
		color: var(--cool-mid);
		white-space: nowrap;
	}
	/* The developer's input: sealed slips side by side, one colour, nothing written on them. */
	.secret {
		position: absolute;
		left: 50%;
		height: 16px;
		transform: translate(-50%, -50%);
		background: repeating-linear-gradient(90deg, color-mix(in srgb, var(--cool-b) 42%, var(--bg)) 0 18px, transparent 18px 24px);
	}
	.bar {
		position: absolute;
		left: 16px;
		bottom: 6px;
		height: 3px;
		background: var(--line);
	}
	.bar i {
		display: block;
		height: 100%;
		background: var(--cool-mid);
		transform-origin: left;
		transition: transform 300ms var(--ease-out);
	}
	@media (prefers-reduced-motion: reduce) {
		.bar i {
			transition: none;
		}
	}
</style>

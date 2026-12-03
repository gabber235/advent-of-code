<script lang="ts">
	import { Redact, easeIn, easeOut } from '#lib/replay/index.js';
	import type { ActorView } from '#lib/replay/stage/index.js';
	import Box from './Box.svelte';
	import { codesOf, inputCells, LABEL, within } from './world';

	/**
	 * `input`, the code list pinned up in the shed: one paper slip per line. Its slips type in one after
	 * another; as the code reads a line its slip is torn off (the actor reading it draws the slip in
	 * flight) and a dashed outline stays where it hung. When the code is done with the input it switches
	 * off like a picture tube: down to a bright line, then a dot, then dark. On the developer's input it
	 * is a hidden block with a bar showing how far the reading has come.
	 */
	let { view, takes }: { view: ActorView; takes: readonly number[] } = $props();

	const codes = $derived(codesOf(view.actor.value));
	const n = $derived(codes.length);
	const cells = $derived(inputCells(n, { x: 0, y: 0, w: view.size.w, h: view.size.h }));
	const typing = $derived(view.entering ? within(view.t, 0, 0.85) : 1);

	/** How many lines the code has read in this part: the steps on a reading line so far, of all of them. */
	const part = $derived(view.steps[view.now.index]?.part);
	const reads = $derived(view.steps.filter((s) => s.part === part && takes.includes(s.line)).length);
	const read = $derived(view.steps.slice(0, view.now.index + 1).filter((s) => s.part === part && takes.includes(s.line)).length);
	/** The newest slip is torn off at the start of its step, so it stays until its flight begins. */
	const torn = (i: number) => i < read - 1 || (i === read - 1 && (view.steps[view.now.index] && takes.includes(view.steps[view.now.index].line) ? view.t > 0.02 : true));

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
					<span class="hole" style:left="{p.x}px" style:top="{p.y}px" style:width="{cells.size * 1.12}px" style:height="{cells.size * 0.78}px"></span>
				{:else}
					<Box x={p.x} y={p.y} w={cells.size * 1.12} h={cells.size * 0.78} kind="slip" text={code} opacity={show} font={cells.size * 0.5} />
				{/if}
			{/if}
		{/each}
	{:else}
		<span class="secret" style:top="{LABEL + (view.size.h - LABEL) / 2 - 4}px" style:clip-path="inset(0 {100 - typing * 100}% 0 0)"><Redact hidden width={18} /></span>
		<span class="bar" style:width="{Math.max(0, view.size.w - 32)}px"><i style:transform="scaleX({reads ? read / reads : 0})"></i></span>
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
	.secret {
		position: absolute;
		left: 50%;
		transform: translate(-50%, -50%);
		font-size: 24px;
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

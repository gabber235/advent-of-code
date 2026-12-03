<script lang="ts">
	import { Redact, easeIn, easeOut } from '#lib/replay/index.js';
	import type { ActorView } from '#lib/replay/stage/index.js';
	import { LETTER, listOf } from './colors';
	import { cells, LABEL, within } from './geometry';
	import { lift } from './timing';

	/**
	 * The puzzle input, as the terminal printed it. It types itself in; then each letter lifts out (the
	 * chips take them, see Chips) and leaves a dim ghost behind. When the code is done with it, it
	 * switches off like a picture tube: down to a bright line, then a dot, then dark.
	 */
	let { view }: { view: ActorView } = $props();

	const list = $derived(listOf(view.actor.value));
	const n = $derived(list?.length ?? 0);
	const grid = $derived(cells(n, view.size.w, view.size.h, 34, view.rect));
	const typing = $derived(view.entering ? within(view.t, 0, 0.3) : 1);
	const shown = $derived(Math.floor(n * typing));
	/** Collapse to a line (0 to 0.18), to a dot (0.18 to 0.3), then out by 0.4, before the next actor takes the room (see timing.ts). */
	const off = $derived(view.leaving ? view.t : 0);
	const sy = $derived(view.leaving ? 1 - 0.97 * easeIn(within(off, 0, 0.18)) : 1);
	const sx = $derived(view.leaving ? 1 - 0.97 * easeIn(within(off, 0.18, 0.12)) : 1);
	const bright = $derived(view.leaving ? 1 + 1.6 * within(off, 0, 0.18) : 1);
	const fade = $derived(view.leaving ? 1 - easeOut(within(off, 0.28, 0.12)) : 1);
</script>

<div class="input" style:transform="scale({sx}, {sy})" style:filter="brightness({bright})" style:opacity={fade}>
	<span class="label">input<span class="type">: String</span></span>
	{#if list}
		{#each list as c, i (i)}
			{@const p = grid.at(i)}
			{@const gone = view.entering ? lift(view.t, i, n) > 0 : true}
			{#if i < shown}
				<span class="ch" class:gone style:left="{p.x}px" style:top="{p.y}px" style:font-size="{grid.size * 0.95}px">{LETTER[c]}</span>
			{/if}
		{/each}
		{#if view.entering && typing < 1}
			{@const p = grid.at(shown)}
			<span class="cursor" style:left="{p.x}px" style:top="{p.y}px" style:width="{grid.size * 0.5}px" style:height="{grid.size * 0.8}px"></span>
		{/if}
	{:else}
		<span class="secret" style:top="{LABEL + (view.size.h - LABEL) / 2}px" style:clip-path="inset(0 {100 - typing * 100}% 0 0)"><Redact hidden width={22} /></span>
	{/if}
</div>

<style>
	.input {
		position: absolute;
		inset: 0;
		transform-origin: 50% 55%;
		border: 1px dashed var(--line);
	}
	.label {
		position: absolute;
		left: 8px;
		top: 4px;
		font-family: var(--mono);
		font-size: 12px;
		color: var(--cool-b);
	}
	.type {
		color: var(--dim);
	}
	.ch {
		position: absolute;
		transform: translate(-50%, -50%);
		font-family: var(--pixel);
		line-height: 1;
		color: var(--text);
		text-shadow: 0 0 6px var(--glow);
		transition: color 260ms var(--ease-out), opacity 260ms var(--ease-out);
	}
	.ch.gone {
		color: var(--dim);
		text-shadow: none;
		opacity: 0.55;
	}
	.cursor {
		position: absolute;
		transform: translate(-50%, -50%);
		background: var(--cool-a);
		box-shadow: 0 0 8px var(--glow);
	}
	.secret {
		position: absolute;
		left: 50%;
		transform: translate(-50%, -50%);
		font-size: 30px;
	}
	@media (prefers-reduced-motion: reduce) {
		.ch {
			transition: none;
		}
	}
</style>

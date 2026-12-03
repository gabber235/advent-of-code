<script lang="ts">
	import { Redact, easeIn, easeOut } from '#lib/replay/index.js';
	import type { ActorView } from '#lib/replay/stage/index.js';
	import { takenOf } from './colors';
	import { cells, LABEL, within } from './geometry';

	/**
	 * `input`, as the terminal printed it. It types itself in; then the code takes it letter by letter
	 * (the actor born from it, chips or piles, takes each one) and every letter taken stays as a dim
	 * ghost. When the code is done with it, it switches off like a picture tube: down to a bright line,
	 * then a dot, then dark. On the developer's input it is a hidden block.
	 */
	let { view }: { view: ActorView } = $props();

	const text = $derived(typeof view.actor.value === 'string' ? view.actor.value : null);
	const n = $derived(text?.length ?? 0);
	const grid = $derived(cells(n, view.size.w, view.size.h, 34, view.rect));
	const typing = $derived(view.entering ? within(view.t, 0, 0.8) : 1);
	const shown = $derived(Math.floor(n * typing));

	/** The actor taking its letters, and how many it has taken: the newest one goes grey as it lifts off. */
	const heir = $derived(view.now.actors.find((a) => a.from?.id === view.actor.id));
	const taken = $derived(view.leaving ? n : takenOf(view.now.vars.program));
	const lifting = $derived(heir ? view.timeOf(heir.id) : 1);
	const gone = (i: number) => i < taken - 1 || (i === taken - 1 && lifting > 0.1);

	const off = $derived(view.leaving ? view.t : 0);
	const sy = $derived(view.leaving ? 1 - 0.97 * easeIn(within(off, 0, 0.45)) : 1);
	const sx = $derived(view.leaving ? 1 - 0.97 * easeIn(within(off, 0.45, 0.3)) : 1);
	const bright = $derived(view.leaving ? 1 + 1.6 * within(off, 0, 0.45) : 1);
	const fade = $derived(view.leaving ? 1 - easeOut(within(off, 0.7, 0.3)) : 1);
</script>

<div class="input" style:transform="scale({sx}, {sy})" style:filter="brightness({bright})" style:opacity={fade}>
	<span class="label">input<span class="type">: String</span></span>
	{#if text}
		{#each text as c, i (i)}
			{@const p = grid.at(i)}
			{#if i < shown}
				<span class="ch" class:gone={gone(i)} style:left="{p.x}px" style:top="{p.y}px" style:font-size="{grid.size * 0.95}px">{c}</span>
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
		transition:
			color 260ms var(--ease-out),
			opacity 260ms var(--ease-out);
	}
	.ch.gone {
		color: var(--dim);
		text-shadow: none;
		opacity: 0.4;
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

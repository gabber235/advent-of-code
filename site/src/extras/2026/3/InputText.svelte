<script lang="ts">
	import { Redact, easeIn, easeOut } from '#lib/replay/index.js';
	import type { ActorView } from '#lib/replay/stage/index.js';
	import { LABEL, textBox, within } from './layout';
	import { mapOf } from './survey';

	/**
	 * `input`, the tree map as the terminal printed it. It types itself in row by row; then the code
	 * reads it letter by letter into the grid, the letter being read lights warm and every letter read
	 * stays as a dim ghost. When the code is done with it, it switches off like a picture tube: down to
	 * a bright line, then a dot, then dark. On the developer's input it is a hidden block.
	 */
	let { view }: { view: ActorView } = $props();

	const text = $derived(typeof view.actor.value === 'string' ? view.actor.value : null);
	const rows = $derived(text ? text.split('\n') : []);
	const cols = $derived(Math.max(1, ...rows.map((r) => r.length)));
	const box = $derived(textBox(cols, rows.length, view.size));
	const typing = $derived(view.entering ? within(view.t, 0, 0.8) : 1);
	const shown = $derived(Math.floor(rows.length * cols * typing));

	/** How many letters the grid holds so far: the one being read is the last of them. */
	const read = $derived(view.leaving ? rows.length * cols : (mapOf(view.now.vars.grid)?.n ?? 0));

	const off = $derived(view.leaving ? view.t : 0);
	const sy = $derived(view.leaving ? 1 - 0.97 * easeIn(within(off, 0, 0.45)) : 1);
	const sx = $derived(view.leaving ? 1 - 0.97 * easeIn(within(off, 0.45, 0.3)) : 1);
	const bright = $derived(view.leaving ? 1 + 1.6 * within(off, 0, 0.45) : 1);
	const fade = $derived(view.leaving ? 1 - easeOut(within(off, 0.7, 0.3)) : 1);
</script>

<div class="input" style:transform="scale({sx}, {sy})" style:filter={bright > 1 ? `brightness(${bright})` : null} style:opacity={fade}>
	<span class="label">input</span>
	{#if text}
		{#each rows as row, y (y)}
			{#each row as c, x (x)}
				{@const i = y * cols + x}
				{@const p = box.at(x, y)}
				{#if i < shown}
					<span class="ch" class:tree={c === '#'} class:now={!view.leaving && i === read - 1} class:gone={i < read - 1} style:left="{p.x}px" style:top="{p.y}px" style:font-size="{box.size * 0.95}px"
						>{c}</span
					>
				{/if}
			{/each}
		{/each}
	{:else}
		<span class="secret" style:top="{LABEL + (view.size.h - LABEL) / 2}px" style:clip-path="inset(0 {100 - typing * 100}% 0 0)"
			><Redact hidden width={Math.max(4, Math.min(12, Math.floor(view.size.w / 18)))} /></span
		>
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
		top: 4px;
		font-family: var(--mono);
		font-size: 12px;
		color: var(--cool-b);
	}
	.ch {
		position: absolute;
		transform: translate(-50%, -50%);
		font-family: var(--pixel);
		line-height: 1;
		color: var(--dim);
		transition:
			color 260ms var(--ease-out),
			text-shadow 260ms var(--ease-out);
	}
	.ch.tree {
		color: var(--cool-a);
		text-shadow: 0 0 6px var(--glow);
	}
	.ch.now {
		color: var(--warm-a);
		text-shadow: 0 0 10px rgba(255, 226, 122, 0.6);
	}
	/* Read: dim but still readable, so the text reads as the input it was. */
	.ch.gone {
		color: color-mix(in srgb, var(--dim) 70%, transparent);
		text-shadow: none;
	}
	.secret {
		position: absolute;
		left: 50%;
		transform: translate(-50%, -50%);
		font-size: 22px;
	}
	@media (prefers-reduced-motion: reduce) {
		.ch {
			transition: none;
		}
	}
</style>

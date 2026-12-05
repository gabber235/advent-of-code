<script lang="ts">
	import { Redact, redactWidth } from '#lib/replay/index.js';
	import { TypedInput, type ActorView } from '#lib/replay/stage/index.js';
	import { textBox } from './layout';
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

	/** How many letters the grid holds so far: the one being read is the last of them. */
	const read = $derived(view.leaving ? rows.length * cols : (mapOf(view.now.vars.grid)?.n ?? 0));

	/** Letter `i` in reading order over the full rows and columns (a short row leaves its cells empty). */
	const cellOf = (i: number) => ({ x: i % cols, y: Math.floor(i / cols) });
</script>

<TypedInput {view} count={rows.length * cols} at={(i) => box.at(cellOf(i).x, cellOf(i).y)} cell={box.size} hidden={!text} cursor={false}>
	{#snippet char(i)}
		{@const { x, y } = cellOf(i)}
		{@const c = rows[y]?.[x]}
		{#if c !== undefined}
			{@const p = box.at(x, y)}
			<span class="ch" class:tree={c === '#'} class:now={!view.leaving && i === read - 1} class:gone={i < read - 1} style:left="{p.x}px" style:top="{p.y}px" style:font-size="{box.size * 0.95}px"
				>{c}</span
			>
		{/if}
	{/snippet}
	{#snippet secret()}<span class="secret"><Redact hidden width={redactWidth(view.size.w, { per: 18 })} /></span>{/snippet}
</TypedInput>

<style>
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
		display: block;
		font-size: 22px;
	}
	@media (prefers-reduced-motion: reduce) {
		.ch {
			transition: none;
		}
	}
</style>

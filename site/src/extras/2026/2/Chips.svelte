<script lang="ts">
	import { Redact, arc, easeInOut } from '#lib/replay/index.js';
	import type { ActorView } from '#lib/replay/stage/index.js';
	import { INK, LETTER, listOf, type Color } from './colors';
	import { cells, LABEL, within } from './geometry';
	import { lift } from './timing';

	/**
	 * `program`, the list of colours: one chip per letter of the input. Born from the input text, each
	 * letter rises straight out of it, then flies on an arc to its place and takes its colour on the way.
	 * While the loop walks the list, the chip being read is framed warm and the ones already read dim.
	 */
	let { view }: { view: ActorView } = $props();

	const list = $derived(listOf(view.actor.value));
	const n = $derived(list?.length ?? (typeof view.actor.value === 'number' ? view.actor.value : 0));
	const grid = $derived(cells(list?.length ?? 0, view.size.w, view.size.h, 40, view.rect));
	const from = $derived(view.origin && list ? cells(list.length, view.origin.w, view.origin.h, 34) : null);

	/** How many chips the part 1 loop has read so far (examples are traced in full). */
	const read = $derived(view.steps.slice(0, view.now.index + 1).filter((s) => s.part === 1 && s.line === 27).length);
	const label = $derived(view.leaving ? 1 - within(view.t, 0, 0.3) : 1);

	function place(i: number) {
		const to = grid.at(i);
		if (!view.entering || !from || !view.origin) return { ...to, flying: 0 };
		const f = lift(view.t, i, list!.length);
		const o = from.at(i);
		const start = { x: view.origin.x - view.rect.x + o.x, y: view.origin.y - view.rect.y + o.y };
		// Rises straight out of the text first (a quarter of the flight), then arcs over to its place.
		const up = { x: start.x, y: start.y - 10 };
		if (f < 0.25) return { x: start.x, y: start.y - 10 * easeInOut(f / 0.25), flying: f };
		return { ...arc(up, to, (f - 0.25) / 0.75, 36), flying: f };
	}
</script>

<div class="chips" style:opacity={label > 0 || !view.leaving ? 1 : 0}>
	<span class="label" style:opacity={label}>program<span class="type">: List&lt;Color&gt;</span>{#if !list}<span class="type"> · {n}</span>{/if}</span>
	{#if list && !view.leaving}
		{#each list as c, i (i)}
			{@const p = place(i)}
			{@const tint = view.entering && from ? within(p.flying, 0.3, 0.7) : 1}
			{#if !view.entering || !from || p.flying > 0}
				{@render chip(c, p.x, p.y, grid.size * 0.86, tint, read > 0 && i === read - 1, read > 0 && i < read - 1)}
			{/if}
		{/each}
	{:else if !list && !view.leaving}
		<span class="secret" style:top="{LABEL + (view.size.h - LABEL) / 2}px"><Redact hidden width={Math.max(6, Math.min(18, Math.floor(view.size.w / 12)))} /></span>
	{/if}
</div>

{#snippet chip(c: Color, x: number, y: number, s: number, tint: number, lit: boolean, past: boolean)}
	<span
		class="chip"
		class:lit
		class:past
		style:left="{x}px"
		style:top="{y}px"
		style:width="{s}px"
		style:height="{s}px"
		style:font-size="{s * 0.8}px"
		style:--ink={INK[c]}
		style:--tint={tint}
	>{LETTER[c]}</span>
{/snippet}

<style>
	.chips {
		position: absolute;
		inset: 0;
	}
	.label {
		position: absolute;
		left: 8px;
		top: 4px;
		font-family: var(--mono);
		font-size: 12px;
		color: var(--cool-b);
		white-space: nowrap;
	}
	.type {
		color: var(--dim);
	}
	.chip {
		position: absolute;
		display: grid;
		place-items: center;
		box-sizing: border-box;
		transform: translate(-50%, -50%);
		font-family: var(--pixel);
		line-height: 1;
		color: color-mix(in srgb, var(--ink) calc(var(--tint) * 100%), var(--text));
		border: 1px solid color-mix(in srgb, var(--ink) calc(var(--tint) * 100%), transparent);
		background: color-mix(in srgb, var(--ink) calc(var(--tint) * 14%), transparent);
		transition:
			opacity 300ms var(--ease-out),
			box-shadow 300ms var(--ease-out),
			outline-color 300ms var(--ease-out);
		outline: 2px solid transparent;
		outline-offset: 2px;
	}
	.chip.past {
		opacity: 0.35;
	}
	.chip.lit {
		outline-color: var(--warm-a);
		box-shadow: 0 0 12px rgba(255, 226, 122, 0.55);
	}
	.secret {
		position: absolute;
		left: 50%;
		transform: translate(-50%, -50%);
		font-size: 26px;
	}
	@media (prefers-reduced-motion: reduce) {
		.chip {
			transition: none;
		}
	}
</style>

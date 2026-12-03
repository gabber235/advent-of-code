<script lang="ts">
	import { Redact, arc, easeInOut } from '#lib/replay/index.js';
	import type { ActorView } from '#lib/replay/stage/index.js';
	import { INK, LETTER, listOf, type Color } from './colors';
	import { cells, LABEL, within } from './geometry';

	/**
	 * `program`, the list `input.map { it.toColor() }` builds: one step per letter. The letter rises out
	 * of the input text, turns into its colour on an arc over to the end of the list, and lands as a chip.
	 * While the loop walks the list, the chip being read is framed warm and the ones already read dim.
	 * On the developer's input the list is a hidden block with its size.
	 */
	let { view }: { view: ActorView } = $props();

	const list = $derived(listOf(view.actor.value));
	const n = $derived(list?.length ?? (typeof view.actor.value === 'number' ? view.actor.value : 0));
	/** The whole list once mapped, so the grid keeps its shape while the list grows into it. */
	const total = $derived.by(() => {
		const parse = view.steps.filter((s) => s.part === 1 && s.line === 22);
		const last = parse.at(-1)?.data.program;
		return Array.isArray(last) ? last.length : (list?.length ?? 0);
	});
	const grid = $derived(cells(total, view.size.w, view.size.h, 40, view.rect));

	/** Where the input text stands, to lift the newest letter out of it. */
	const source = $derived(view.place('input'));
	const letters = $derived(source ? cells(total, source.w, source.h, 34) : null);
	const growing = $derived(view.steps[view.now.index]?.line === 22 && view.now.part === 1 && !!list);

	/** How many chips the part 1 loop has read so far (examples are traced in full). */
	const read = $derived(view.steps.slice(0, view.now.index + 1).filter((s) => s.part === 1 && s.line === 26).length);
	const fade = $derived(view.leaving ? 1 - within(view.t, 0, 0.5) : 1);

	/** The newest chip's flight: up out of its letter (a quarter), then an arc over to its place. */
	function flight(i: number) {
		const to = grid.at(i);
		if (!growing || i !== n - 1 || !letters || !source || view.t >= 1) return { ...to, f: 1 };
		const f = within(view.t, 0, 0.85);
		const o = letters.at(i);
		const start = { x: source.x - view.rect.x + o.x, y: source.y - view.rect.y + o.y };
		if (f < 0.25) return { x: start.x, y: start.y - 12 * easeInOut(f / 0.25), f };
		return { ...arc({ x: start.x, y: start.y - 12 }, to, easeInOut((f - 0.25) / 0.75), 36), f };
	}
</script>

<div class="chips" style:opacity={fade}>
	<span class="label">program<span class="type">: List&lt;Color&gt;</span>{#if !list}<span class="type"> · {n}</span>{/if}</span>
	{#if list}
		{#each list as c, i (i)}
			{@const p = flight(i)}
			{@render chip(c, p.x, p.y, grid.size * 0.86, within(p.f, 0.25, 0.5), read > 0 && i === read - 1, read > 0 && i < read - 1)}
		{/each}
	{:else}
		<span class="secret" style:top="{LABEL + (view.size.h - LABEL) / 2}px"><Redact hidden width={Math.max(6, Math.min(18, Math.floor(view.size.w / 12)))} /></span>
	{/if}
</div>

<!-- A chip turns from the plain letter into its colour (`toColor`) as `tint` goes from 0 to 1. -->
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

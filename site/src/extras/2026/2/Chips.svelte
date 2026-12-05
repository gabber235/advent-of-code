<script lang="ts">
	import { Redact, easeInOut, redactWidth } from '#lib/replay/index.js';
	import type { ActorView } from '#lib/replay/stage/index.js';
	import { INK, LETTER, listOf, type Color } from './colors';
	import { along, cells, cellsIn, LABEL, lanePath, within } from './geometry';

	/**
	 * `program`, the list `input.map { it.toColor() }` builds: one step per letter. The letter drops out
	 * of the input text into the free lane at the top of the list, turns into its colour on the way, and
	 * slides into its place from the empty side, so it never crosses a chip or a word. Its name sits at
	 * the bottom of its box, out of the way of everything that flies in.
	 * While the loop walks the list, the chip being read is framed warm and the ones already read dim.
	 * On the developer's input the list is a hidden block with its size.
	 */
	let { view }: { view: ActorView } = $props();

	const list = $derived(listOf(view.actor.value));
	const n = $derived(list?.length ?? (typeof view.actor.value === 'number' ? view.actor.value : 0));
	/** The whole list once mapped, so the grid keeps its shape while the list grows into it. */
	const total = $derived.by(() => {
		const parse = view.steps.filter((s) => s.part === 1 && s.line === 25);
		const last = parse.at(-1)?.data.program;
		return Array.isArray(last) ? last.length : (list?.length ?? 0);
	});
	const grid = $derived(cellsIn(total, view, 40, LABEL));

	/** Where the input text stands, to lift the newest letter out of it. */
	const source = $derived(view.place('input'));
	const letters = $derived(source ? cells(total, source.w, source.h, 34) : null);
	const growing = $derived(view.steps[view.now.index]?.line === 25 && view.now.part === 1 && !!list);

	/** How many chips the part 1 loop has read so far (examples are traced in full). */
	const read = $derived(view.steps.slice(0, view.now.index + 1).filter((s) => s.part === 1 && s.line === 29).length);
	/** The type sits beside the name only where the whole title fits (12px mono runs about 7.3px a letter). */
	const typed = $derived(('program: List<Color>'.length + (list ? 0 : ` · ${n}`.length)) * 7.3 + 16 <= view.size.w);
	/** Without the type, the size on the developer's input still needs its own room. */
	const counted = $derived(typed || `program · ${n}`.length * 7.3 + 16 <= view.size.w);
	const fade = $derived(view.leaving ? 1 - within(view.t, 0, 0.5) : 1);

	/** The newest chip's flight, and its size: small while it travels, its own size as it lands. */
	function flight(i: number) {
		const to = grid.at(i);
		const s = grid.size * 0.86;
		if (!growing || i !== n - 1 || !letters || !source || view.t >= 1) return { ...to, f: 1, s };
		const f = easeInOut(within(view.t, 0, 0.85));
		const o = letters.at(i);
		const start = { x: source.x - view.rect.x + o.x, y: source.y - view.rect.y + o.y };
		const small = Math.min(18, s);
		const side = Math.max(to.x, grid.right + small);
		const p = along(lanePath(start, to, LABEL / 2, side), f);
		return { ...p, f, s: small + (s - small) * within(f, 0.85, 0.15) };
	}
</script>

<div class="chips" style:opacity={fade}>
	<span class="label">program<span class="type kind" class:hide={!typed}>: List&lt;Color&gt;</span>{#if !list}<span class="type kind" class:hide={!counted}> · {n}</span>{/if}</span>
	{#if list}
		{#each list as c, i (i)}
			{@const p = flight(i)}
			{@render chip(c, p.x, p.y, p.s, within(p.f, 0.2, 0.4), read > 0 && i === read - 1, read > 0 && i < read - 1)}
		{/each}
	{:else}
		<span class="secret" style:top="{view.size.h / 2}px"><Redact hidden width={redactWidth(view.size.w, { per: 16, min: 6, max: 18 })} /></span>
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
		bottom: 4px;
		font-family: var(--mono);
		font-size: 12px;
		color: var(--cool-b);
		white-space: nowrap;
	}
	.type {
		color: var(--dim);
	}
	/* The type folds away (and back) when the box grows too narrow for it, so the title never jumps. */
	.kind {
		display: inline-block;
		vertical-align: bottom;
		overflow: hidden;
		max-width: 20ch;
		transition:
			max-width 320ms var(--ease-out),
			opacity 320ms var(--ease-out);
	}
	.kind.hide {
		max-width: 0;
		opacity: 0;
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
		.chip,
		.kind {
			transition: none;
		}
	}
</style>

<script lang="ts">
	import { Redact, arc, easeOut, flareFilter, glowLevel, glowColor, within } from '#lib/replay/index.js';
	import { wave, type ActorView } from '#lib/replay/stage/index.js';
	import { cardLayout, inputLayout } from './card';
	import { passAt, seedSize } from './model';

	/**
	 * The `Pass` the parse builds, written like its constructor call: `Pass(seed, start, length)`. It
	 * switches on empty when the parse starts; on line 32 the three values fly up out of the input's
	 * lines and stamp onto it (the card presses and its frame flares once). Part 2 builds the same pass
	 * again: the values fly in once more and it re-stamps in place. The seed's letters are hidden on the
	 * developer's input; its size, the start and the length are shown.
	 */
	let { view }: { view: ActorView } = $props();

	const n = $derived(seedSize(view.steps));
	const pass = $derived(passAt(view.steps, view.now.index));
	/** The values as the run's pass holds them, so the card's layout is the same before and after they land. */
	const built = $derived(passAt(view.steps, view.steps.length - 1));
	const startText = $derived(built ? String(built.start) : '··');
	const lengthText = $derived(built ? String(built.length) : '·');
	const lay = $derived(cardLayout(view.size, n, startText, lengthText));

	const step = $derived(view.steps[view.now.index]);
	/** On line 32 the values fly in over the move; else they rest on the card (or it is still empty). */
	const stamping = $derived(step?.line === 32 && !view.leaving && !view.entering);
	const flyT = $derived(stamping ? view.t : 1);
	const landed = $derived(!!pass && (!stamping || flyT >= 0.75));
	const press = $derived(stamping ? glowLevel(within(flyT, 0.7, 0.3)) : 1);
	const opening = $derived(view.entering ? easeOut(within(view.t, 0, 0.7)) : 1);

	/** Where each value starts its flight: its place in the input's line, in the card's px. */
	const source = $derived.by(() => {
		const box = view.place('input');
		if (!box || !stamping) return null;
		let text: string | null = null;
		for (const s of view.steps) if (s.part === step?.part && typeof s.data.input === 'string') text = s.data.input;
		const lines = text ? text.split('\n') : ['', '', ''];
		const il = inputLayout(box, lines);
		const ox = box.x - view.rect.x;
		const oy = box.y - view.rect.y;
		return { at: (row: number, col: number) => ({ x: ox + il.left + col * il.ch, y: oy + il.top + row * il.line }), size: il.size };
	});
	const flights = $derived.by(() => {
		if (!source || !pass || flyT >= 1) return [];
		const out: { text: string; from: { x: number; y: number }; to: { x: number; y: number }; k: number; cell: boolean }[] = [];
		const parts = [
			...Array.from({ length: n }, (_, i) => ({ text: pass.seed?.[i] ?? '', row: 0, col: i, to: { x: lay.seedX + (i + 0.5) * lay.cell, y: lay.y }, cell: true })),
			...[...startText].map((c, i) => ({ text: c, row: 1, col: i, to: { x: lay.startX + (i + 0.5) * lay.ch, y: lay.y }, cell: false })),
			...[...lengthText].map((c, i) => ({ text: c, row: 2, col: i, to: { x: lay.lengthX + (i + 0.5) * lay.ch, y: lay.y }, cell: false }))
		];
		// One value after another in reading order (seed, start, length), a few characters in the air at a
		// time, so a later line's characters never cross an earlier line's on their way up.
		parts.forEach((p, i) => {
			const k = wave(within(flyT, 0, 0.75), i, parts.length, { flight: 0.3, gap: 0.07 });
			out.push({ text: p.text, from: source.at(p.row, p.col), to: p.to, k, cell: p.cell });
		});
		return out;
	});
	/** A flying character grows from its size in the input to its size on the card, so neighbours never overlap on the way. */
	const flySize = (k: number) => (source ? source.size + (lay.font - source.size) * k : lay.font);
	/** While the values fly in, the card's empty value places step aside, so nothing lands on a `·`. */
	const waiting = $derived(stamping && !landed ? 1 - within(flyT, 0, 0.12) : null);
	const fade = $derived(view.leaving ? 1 - within(view.t, 0, 0.6) : 1);
</script>

<div class="card" style:opacity={fade}>
	<span
		class="frame"
		style:transform="scaleY({opening})"
		style:filter={flareFilter(press)}
		style:border-color={press > 1 ? 'var(--warm-a)' : null}
		style:box-shadow={press > 1 ? `0 0 14px ${glowColor('warm', 0.5)}` : null}
	></span>
	<div class="line" style:font-size="{lay.font}px" style:opacity={opening}>
		<span class="code" style:left="{lay.x}px" style:top="{lay.y}px"><span class="name">Pass</span>(<span class="name">seed</span></span>
		{#each { length: n } as _, i (i)}
			<span class="cell" class:full={landed} style:left="{lay.seedX + i * lay.cell}px" style:top="{lay.y - lay.cell / 2}px" style:width="{lay.cell}px" style:height="{lay.cell}px" style:font-size="{lay.cell * 0.82}px">
				{#if landed}
					{#if pass?.seed}{pass.seed[i]}{:else}<Redact hidden width={1} />{/if}
				{/if}
			</span>
		{/each}
		<span class="code" style:left="{lay.startName}px" style:top="{lay.y}px">, <span class="name">start</span></span>
		<span class="code num" class:full={landed} style:left="{lay.startX}px" style:top="{lay.y}px" style:opacity={waiting}>{landed ? startText : '·'.repeat(startText.length)}</span>
		<span class="code" style:left="{lay.lengthName}px" style:top="{lay.y}px">, <span class="name">length</span></span>
		<span class="code num" class:full={landed} style:left="{lay.lengthX}px" style:top="{lay.y}px" style:opacity={waiting}>{landed ? lengthText : '·'.repeat(lengthText.length)}</span>
		<span class="code" style:left="{lay.close}px" style:top="{lay.y}px">)</span>
	</div>
	{#each flights as f, i (i)}
		{#if f.k > 0 && !landed}
			{@const p = arc(f.from, f.to, f.k, 18)}
			<span class="fly" class:cellfly={f.cell} style:left="{p.x}px" style:top="{p.y}px" style:font-size="{flySize(f.k)}px">
				{#if f.cell && !pass?.seed}<Redact hidden width={1} />{:else}{f.text}{/if}
			</span>
		{/if}
	{/each}
</div>

<style>
	.card {
		position: absolute;
		inset: 0;
	}
	.frame {
		position: absolute;
		inset: 2px 0;
		border: 1px solid var(--line);
		background: color-mix(in srgb, var(--bg) 60%, transparent);
		transform-origin: 50% 50%;
	}
	.line {
		position: absolute;
		inset: 0;
		font-family: var(--pixel);
		line-height: 1;
	}
	.code {
		position: absolute;
		transform: translateY(-50%);
		color: var(--dim);
		white-space: pre;
	}
	.name {
		color: var(--text);
	}
	.num.full {
		color: var(--cool-a);
		text-shadow: 0 0 6px var(--glow);
	}
	.cell {
		position: absolute;
		box-sizing: border-box;
		display: grid;
		place-items: center;
		border: 1px solid var(--line);
		color: var(--cool-a);
		font-family: var(--pixel);
		line-height: 1;
		overflow: hidden;
	}
	.cell.full {
		border-color: color-mix(in srgb, var(--cool-a) 55%, transparent);
	}
	.fly {
		position: absolute;
		transform: translate(-50%, -50%);
		font-family: var(--pixel);
		line-height: 1;
		color: var(--cool-a);
		text-shadow: 0 0 8px var(--glow);
		pointer-events: none;
	}
</style>

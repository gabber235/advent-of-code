<script lang="ts">
	import { Redact, redactWidth } from '#lib/replay/index.js';
	import { TITLE, TypedInput, titled, type ActorView } from '#lib/replay/stage/index.js';
	import { pack, regionsOf } from './model';

	/**
	 * `input`, the map: one block per region, blank lines between, laid side by side the way the lake
	 * packs them. It types itself in; each parse reads it a row at a time (`block.grid()`), the row read
	 * glowing warm and the rows read before it dimming. On the developer's input it is a hidden block.
	 */
	let { view }: { view: ActorView } = $props();

	const regions = $derived(regionsOf(view.steps));
	const hidden = $derived(view.mine || regions.some((r) => !r.rows));
	const body = $derived(titled(view.size, TITLE).body);
	/** Characters are half as wide as they are tall (VT323), so the blocks pack on a board of half-width cells. */
	const ASPECT = 0.5;
	const lay = $derived.by(() => {
		const p = pack(regions, (body.w - 16) / ASPECT, body.h - 6);
		const size = Math.max(8, Math.min(22, (body.w - 16) / (p.w * ASPECT), (body.h - 6) / p.h));
		const left = (body.w - p.w * size * ASPECT) / 2 + (size * ASPECT) / 2;
		const top = body.y + (body.h - p.h * size) / 2 + size / 2;
		return { p, size, left, top };
	});
	/** Every character: its region, row and column, in reading order. */
	const cells = $derived(regions.flatMap((r) => (r.rows ?? []).flatMap((row, y) => [...row].map((ch, x) => ({ r: r.id, x, y, ch })))));
	const at = (i: number) => {
		const c = cells[i] ?? { r: 0, x: 0, y: 0 };
		const o = lay.p.at[c.r] ?? { x: 0, y: 0 };
		return { x: lay.left + (o.x + c.x) * lay.size * ASPECT, y: lay.top + (o.y + c.y) * lay.size };
	};
	/** The row the parse reads now, and the rows it has read (this part only). */
	const step = $derived(view.steps[view.now.index]);
	const reading = $derived(step?.line === 23 && typeof step.data.y === 'number' ? { r: Number(step.data.region), y: step.data.y } : null);
	const order = (r: number, y: number) => r * 1000 + y;
	const done = $derived(view.entering ? -1 : reading ? order(reading.r, reading.y) : -1);
</script>

<TypedInput {view} count={cells.length} {at} cell={lay.size} {hidden} type="String">
	{#snippet char(i)}
		{@const c = cells[i]}
		{#if c}
			{@const p = at(i)}
			{@const k = order(c.r, c.y)}
			<span class="ch" class:read={k === done} class:gone={k < done} class:wall={c.ch === '#'} style:left="{p.x}px" style:top="{p.y}px" style:font-size="{lay.size}px">{c.ch}</span>
		{/if}
	{/snippet}
	{#snippet secret()}<span class="secret"><Redact hidden width={redactWidth(body.w, { per: 14, min: 6, max: 22 })} /></span>{/snippet}
</TypedInput>

<style>
	.ch {
		position: absolute;
		transform: translate(-50%, -50%);
		font-family: var(--pixel);
		line-height: 1;
		color: var(--text);
		transition:
			color 220ms var(--ease-out),
			opacity 220ms var(--ease-out);
	}
	.ch.wall {
		color: var(--dim);
	}
	/* The row the parser reads now glows warm. */
	.ch.read {
		color: var(--warm-a);
		text-shadow: 0 0 6px color-mix(in srgb, var(--warm-a) 55%, transparent);
	}
	.ch.gone {
		opacity: 0.45;
	}
	.secret {
		display: block;
		font-size: 24px;
	}
	@media (prefers-reduced-motion: reduce) {
		.ch {
			transition: none;
		}
	}
</style>

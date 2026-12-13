<script lang="ts">
	import { Redact, easeOut, redactWidth, within } from '#lib/replay/index.js';
	import { NARROW, TYPING, TypedInput, titled, type ActorView } from '#lib/replay/stage/index.js';
	import { inputBlockAt, inputLayout, worldAt } from './model';

	/**
	 * `input`, the schematic as the terminal printed it: per room a header, a square of letters and a
	 * square of walls, each room in a column of its own so the whole sheet fits the band. `.blocks()`
	 * pulls the blocks apart at their blank lines (74), `.chunked(3)` clips each room's three together in
	 * a frame (76), each header shrinks to its letter as `header.matchEntire` reads it (79), and each
	 * room's squares dim as they drop into its card (84). On the developer's input it is a hidden block.
	 */
	let { view }: { view: ActorView } = $props();

	const index = $derived(view.leaving ? view.prev.index : view.now.index);
	const world = $derived(worldAt(view.steps, index));
	const rooms = $derived(world.rooms);
	const hidden = $derived(view.mine || rooms.some((r) => !r.recursive || !r.mundane));
	const step = $derived(view.steps[index]);
	/** Where the parse stands: blocks pulled apart, clipped in threes. */
	// On its entrance it types itself in first (`TYPING`), then the blocks come apart.
	const apart = $derived(!step ? 0 : step.line === 74 && !view.leaving ? easeOut(view.entering ? within(view.t, TYPING, 1 - TYPING) : view.t) : 1);
	const clipped = $derived(!step || step.line === 74 ? 0 : step.line === 76 ? easeOut(view.t) : 1);
	const now = $derived(step?.line === 79 ? world.titled - 1 : step?.line === 84 ? world.carded - 1 : -1);

	const body = $derived(titled(view.size).body);
	/**
	 * Lines of one room's column: its header, its letters and its walls, with a gap row between blocks;
	 * on a phone the two squares stand side by side, so the type stays readable in the short band.
	 */
	const lay = $derived(inputLayout(body, rooms.length, view.stage.w < NARROW));
	/** Every printed character, room by room in the order the text has them. */
	const cells = $derived.by(() => {
		const out: { room: number; block: number; row: number; col: number; ch: string }[] = [];
		rooms.forEach((r, ri) => {
			const title = `Room "${r.name ?? '?'}":`;
			[...title].forEach((ch, col) => out.push({ room: ri, block: 0, row: 0, col, ch }));
			(r.recursive ?? []).forEach((line, row) => [...line].forEach((ch, col) => out.push({ room: ri, block: 1, row, col, ch })));
			(r.mundane ?? []).forEach((line, row) => [...line].forEach((ch, col) => out.push({ room: ri, block: 2, row, col, ch })));
		});
		return out;
	});
	/** A block's first row and column in its column: the gaps between blocks widen as the blocks come apart. */
	const blockAt = (block: number) => inputBlockAt(lay.beside, block, apart);
	const at = (i: number) => {
		const c = cells[i] ?? { room: 0, block: 0, row: 0, col: 0 };
		const b = blockAt(c.block);
		return { x: lay.left + c.room * lay.colW + (c.col + b.col) * lay.ch, y: lay.top + (b.row + c.row) * lay.size };
	};
	/** The header shrinking to its letter as the regex reads it. */
	const shrink = (room: number, col: number) => {
		if (col === 6) return 1;
		if (room < world.titled - (now === room && step?.line === 79 ? 1 : 0)) return 0;
		if (room === now && step?.line === 79) return 1 - easeOut(within(view.t, 0, 0.7));
		return 1;
	};
</script>

<TypedInput {view} count={cells.length} {at} cell={lay.size} {hidden} type="String">
	{#snippet char(i)}
		{@const c = cells[i]}
		{#if c}
			{@const p = at(i)}
			{@const k = c.block === 0 ? shrink(c.room, c.col) : 1}
			<span
				class="ch"
				class:read={c.room === now && (step?.line === 79 ? c.block === 0 : true)}
				class:gone={c.room < world.carded && !(c.room === now && step?.line === 84 && view.t < 0.5)}
				class:letter={c.block === 0 && c.col === 6}
				style:left="{p.x}px"
				style:top="{p.y}px"
				style:font-size="{lay.size}px"
				style:opacity={k}
				style:transform="translate(-50%, -50%) scaleX({0.4 + 0.6 * k})">{c.ch}</span
			>
		{/if}
	{/snippet}
	{#snippet over()}
		<!-- `.chunked(3)` clips a room's three blocks into one frame, drawn in from the top. -->
		{#if clipped > 0 && !hidden}
			{#each rooms as _, ri (ri)}
				<span
					class="frame"
					style:left="{lay.left + ri * lay.colW - lay.ch * 0.8}px"
					style:top="{lay.top - lay.size * 0.7}px"
					style:width="{lay.colW - lay.ch * 0.4}px"
					style:height="{(blockAt(2).row + 5.4) * lay.size}px"
					style:clip-path="inset(0 0 {100 - clipped * 100}% 0)"
				></span>
			{/each}
		{/if}
	{/snippet}
	{#snippet secret()}<span class="secret"><Redact hidden width={redactWidth(body.w, { per: 14, min: 6, max: 22 })} /></span>{/snippet}
</TypedInput>

<style>
	.ch {
		position: absolute;
		font-family: var(--pixel);
		line-height: 1;
		color: var(--text);
		transition: color 220ms var(--ease-out);
	}
	.ch.read {
		color: var(--warm-a);
		text-shadow: 0 0 8px color-mix(in srgb, var(--warm-a) 60%, transparent);
	}
	.ch.gone {
		color: var(--dim);
	}
	.frame {
		position: absolute;
		border: 1px solid var(--line);
		pointer-events: none;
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

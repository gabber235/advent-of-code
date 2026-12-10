<script lang="ts">
	import { Redact, redactWidth, within } from '#lib/replay/index.js';
	import { NARROW, TITLE, TYPING, TypedInput, titled, type ActorView } from '#lib/replay/stage/index.js';
	import { pack, regionsOf } from './model';

	/**
	 * `input`, the map: one block per region, blank lines between, laid side by side the way the lake
	 * packs them (on a phone, a strip that slides the block at work into view). It types itself in;
	 * each parse reads it a row at a time (`block.grid()`), the row read
	 * glowing warm and the rows read before it dimming. On the developer's input it is a hidden block.
	 */
	let { view }: { view: ActorView } = $props();

	const regions = $derived(regionsOf(view.steps));
	const hidden = $derived(view.mine || regions.some((r) => !r.rows));
	const body = $derived(titled(view.size, TITLE).body);
	/** A VT323 character is 0.4 of its size wide, so the blocks pack on a board of cells that shape. */
	const ASPECT = 0.4;
	/**
	 * The least a character may be drawn at on a phone with every block in view (6 px wide, its letters
	 * 8 px tall; a wide stage keeps them in view down to 10 px); under it the blocks stand in a strip,
	 * one block in view at a time, at `STRIP` or more.
	 */
	const LEAST = 15;
	const STRIP = 16;
	/** Character widths between blocks in the strip. */
	const APART = 6;
	const lay = $derived.by(() => {
		const p = pack(regions, (body.w - 16) / ASPECT, body.h - 6);
		const size = Math.min(22, (body.w - 16) / (p.w * ASPECT), (body.h - 6) / p.h);
		const left = (body.w - p.w * size * ASPECT) / 2 + (size * ASPECT) / 2;
		const top = body.y + (body.h - p.h * size) / 2 + size / 2;
		// A phone has no room for every block at a size that reads: the blocks stand side by side in a
		// strip that slides the block at work into view, the way the parse moves from block to block. A
		// block taller than the band shows the rows around the one being read, scrolling down with it.
		const strip = size < (body.w < NARROW ? LEAST : 10) && regions.length > 1;
		const widest = Math.max(1, ...regions.map((r) => r.w));
		const tallest = Math.max(1, ...regions.map((r) => r.h));
		const stripSize = Math.min(22, (body.w - 16) / (widest * ASPECT), Math.max(STRIP, (body.h - 6) / tallest));
		const rows = Math.max(1, Math.floor((body.h - 6) / stripSize));
		const starts: number[] = [];
		regions.forEach((r, i) => starts.push(i ? starts[i - 1] + regions[i - 1].w + APART : 0));
		return { p, size: strip ? stripSize : size, left, top, strip, starts, rows };
	});
	/** Every character: its region, row and column, in reading order. */
	const cells = $derived(regions.flatMap((r) => (r.rows ?? []).flatMap((row, y) => [...row].map((ch, x) => ({ r: r.id, x, y, ch })))));
	/** The row the parse reads now, and the rows it has read (this part only). */
	const step = $derived(view.steps[view.now.index]);
	const reading = $derived(step?.line === 23 && typeof step.data.y === 'number' ? { r: Number(step.data.region), y: step.data.y } : null);
	/** The block in view in the strip: the one being typed, then the one the parse reads, then the last one read. */
	const focus = $derived.by((): { r: number; y: number } => {
		if (reading) return reading;
		if (view.entering) {
			const c = cells[Math.min(cells.length - 1, Math.floor(cells.length * within(view.t, 0, TYPING)))];
			return c ? { r: c.r, y: c.y } : { r: 0, y: 0 };
		}
		const r = Math.max(0, regions.length - 1);
		return { r, y: (regions[r]?.h ?? 1) - 1 };
	});
	const current = $derived(focus.r);
	/** The first row of each block in view in the strip: the row at work stays in the band's middle. */
	const firstRow = (r: number) => {
		const h = regions[r]?.h ?? 1;
		if (h <= lay.rows) return 0;
		const y = r === focus.r ? focus.y : r < focus.r ? h - 1 : 0;
		return Math.max(0, Math.min(h - lay.rows, y - Math.floor(lay.rows / 2)));
	};
	/** A character in the strip outside the block in view, or outside the rows in view, is turned away. */
	const away = (c: { r: number; y: number }) => lay.strip && (c.r !== current || c.y < firstRow(c.r) || c.y >= firstRow(c.r) + lay.rows);
	const at = (i: number) => {
		const c = cells[i] ?? { r: 0, x: 0, y: 0 };
		if (lay.strip) {
			const r = regions[c.r] ?? { w: 1, h: 1 };
			const cur = regions[current] ?? r;
			const centre = (lay.starts[current] ?? 0) + cur.w / 2;
			const shown = Math.min(r.h, lay.rows);
			// A row out of view waits, turned away, under the edge row it will scroll in past, so nothing
			// stands outside the band.
			const row = Math.max(0, Math.min(shown - 1, c.y - firstRow(c.r)));
			return {
				x: body.w / 2 + ((lay.starts[c.r] ?? 0) + c.x + 0.5 - centre) * lay.size * ASPECT,
				y: body.y + (body.h - shown * lay.size) / 2 + (row + 0.5) * lay.size
			};
		}
		const o = lay.p.at[c.r] ?? { x: 0, y: 0 };
		return { x: lay.left + (o.x + c.x) * lay.size * ASPECT, y: lay.top + (o.y + c.y) * lay.size };
	};
	const order = (r: number, y: number) => r * 1000 + y;
	const done = $derived(view.entering ? -1 : reading ? order(reading.r, reading.y) : -1);
	/**
	 * In the strip each block slides as one box (its first character's corner at 0, 0), not character by
	 * character: hundreds of characters each gliding on their own repainted every frame and stalled the
	 * page, so the lake's camera beside it moved in leaps. The box carries the block along the strip and
	 * scrolls its rows; its characters stand still inside it.
	 */
	const slide = (r: number) => {
		const reg = regions[r] ?? { w: 1, h: 1 };
		const cur = regions[current] ?? reg;
		const centre = (lay.starts[current] ?? 0) + cur.w / 2;
		return {
			x: body.w / 2 + ((lay.starts[r] ?? 0) - centre) * lay.size * ASPECT,
			y: body.y + (body.h - Math.min(reg.h, lay.rows) * lay.size) / 2 - firstRow(r) * lay.size
		};
	};
	/** The characters of each block, by their index in reading order. */
	const byBlock = $derived(regions.map((r) => cells.flatMap((c, i) => (c.r === r.id ? [i] : []))));
</script>

<TypedInput {view} count={cells.length} {at} cell={lay.size} {hidden} type="String">
	{#snippet char(i)}
		{@const c = cells[i]}
		{#if c && !lay.strip}
			{@const p = at(i)}
			{@const k = order(c.r, c.y)}
			<span class="ch" class:read={k === done} class:gone={k < done} class:wall={c.ch === '#'} style:transform="translate({p.x}px, {p.y}px) translate(-50%, -50%)" style:font-size="{lay.size}px">{c.ch}</span>
		{/if}
	{/snippet}
	{#snippet over(shown)}
		{#if lay.strip}
			{#each byBlock as ids, r (r)}
				{@const s = slide(r)}
				<!-- A block out of view fades as one; only the rows of the block in view that are scrolled out of the band turn away one by one. -->
				<div class="block" class:away={r !== current} style:transform="translate({s.x}px, {s.y}px)">
					{#each ids as i (i)}
						{#if i < shown}
							{@const c = cells[i]}
							{@const k = order(c.r, c.y)}
							<!-- A row out of view waits, turned away, on the edge row it will scroll in past, so nothing stands outside the band. -->
							{@const top = firstRow(r)}
							{@const y = Math.max(top, Math.min(top + Math.min(regions[r].h, lay.rows) - 1, c.y))}
							<span class="ch" class:read={k === done} class:gone={k < done} class:wall={c.ch === '#'} class:away={r === current && away(c)} style:transform="translate({(c.x + 0.5) * lay.size * ASPECT}px, {(y + 0.5) * lay.size}px) translate(-50%, -50%)" style:font-size="{lay.size}px">{c.ch}</span>
						{/if}
					{/each}
				</div>
			{/each}
		{/if}
	{/snippet}
	{#snippet secret()}<span class="secret"><Redact hidden width={redactWidth(body.w, { per: 14, min: 6, max: 22 })} /></span>{/snippet}
</TypedInput>

<style>
	/* Placed by `transform` (set inline), not `left` and `top`: the strip slides hundreds of these at once, and a transform glides without a layout per frame. */
	.ch {
		position: absolute;
		left: 0;
		top: 0;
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
	/* In the strip, the blocks slide along together, each one box on its own layer; the blocks out of view fade as they pass the edge. */
	.block {
		position: absolute;
		left: 0;
		top: 0;
		will-change: transform, opacity;
		transition:
			transform 520ms var(--ease-out),
			opacity 260ms var(--ease-out);
	}
	.block.away {
		opacity: 0;
	}
	.block .ch {
		transition:
			color 220ms var(--ease-out),
			opacity 260ms var(--ease-out);
	}
	.ch.away {
		opacity: 0;
	}
	.secret {
		display: block;
		font-size: 24px;
	}
	@media (prefers-reduced-motion: reduce) {
		.ch,
		.block,
		.block .ch {
			transition: none;
		}
	}
</style>

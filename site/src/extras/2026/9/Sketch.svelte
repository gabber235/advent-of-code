<script lang="ts">
	import { Redact } from '#lib/replay/index.js';
	import { TITLE, TypedInput, titled, type ActorView } from '#lib/replay/stage/index.js';
	import { decode, single } from './board';

	/**
	 * `input`, the pencil sketch of the board's underside: `#` for a pad, `.` for a burnt tile, a shape
	 * for a trace that survived. It types itself in; the parse reads its first row char by char (the char
	 * lit warm), then a row at a time, and what it has read dims. On the developer's input it is a hidden
	 * block, and the parse goes by twenty rows a step.
	 */
	let { view }: { view: ActorView } = $props();

	const step = $derived(view.steps[view.now.index]);
	const part = $derived(step?.part ?? 1);
	/** The sketch as the parse read it: the last full board this part traced at its parse, a char per cell. */
	const sketch = $derived.by(() => {
		let board = '';
		let w = 0;
		for (const s of view.steps) {
			if (s.part !== part || s.line !== 105) continue;
			const b = s.data?.board;
			if (typeof b === 'string' && b.length >= board.length) {
				board = b;
				w = Number(s.data?.w ?? 0);
			}
		}
		const rows: string[] = [];
		for (let y = 0; w > 0 && y * w < board.length; y++)
			rows.push(
				[...board.slice(y * w, y * w + w)]
					.map((c) => {
						const m = decode(c);
						return m < 0 ? '#' : (single(m) ?? '.');
					})
					.join('')
			);
		return rows;
	});
	const hidden = $derived(view.mine || sketch.length === 0);
	const w = $derived(sketch[0]?.length ?? 1);
	const text = $derived(sketch.join('\n'));

	const body = $derived(titled(view.size, TITLE).body);
	/**
	 * The sketch in the board's own shape: one block, a char per cell on a square pitch (as wide as it is
	 * tall), so its rows and columns match the board's beside it and a row of the sketch is the row of
	 * tiles it becomes. The pitch is the largest that fits the column.
	 */
	const lay = $derived.by(() => {
		const rows = Math.max(1, sketch.length);
		const pitch = Math.min(26, (body.h - 8) / rows, (body.w - 8) / w);
		const left = body.x + (body.w - w * pitch) / 2 + pitch / 2;
		const top = body.y + (body.h - rows * pitch) / 2 + pitch / 2;
		return { pitch, size: Math.max(10, pitch * 0.92), left, top };
	});
	const at = (i: number) => {
		const y = Math.floor(i / (w + 1));
		const x = i % (w + 1);
		return { x: lay.left + Math.min(x, w - 1) * lay.pitch, y: lay.top + y * lay.pitch };
	};
	/** The row and column the parse reads now (col -1 for a whole row). */
	const reading = $derived.by(() => {
		if (step?.line !== 105 || view.entering) return { row: -1, col: -1 };
		return { row: Number(step.data?.row ?? -1), col: 'col' in (step.data ?? {}) ? Number(step.data?.col) : -1 };
	});
	const lit = (y: number, x: number) => y === reading.row && (reading.col < 0 || x === reading.col);
	const read = (y: number, x: number) => y < reading.row || (y === reading.row && reading.col >= 0 && x < reading.col);
</script>

<TypedInput {view} count={text.length} {at} cell={lay.size} {hidden} type="String">
	{#snippet char(i)}
		{@const y = Math.floor(i / (w + 1))}
		{@const x = i % (w + 1)}
		{#if x < w && sketch[y]}
			{@const p = at(i)}
			<span class="ch" class:lit={lit(y, x)} class:read={read(y, x)} style:left="{p.x}px" style:top="{p.y}px" style:font-size="{lay.size}px">{sketch[y][x]}</span>
		{/if}
	{/snippet}
	{#snippet secret()}<span class="secret"><Redact hidden width={Math.max(4, Math.min(14, Math.floor((view.size.w - 24) / 10)))} /></span>{/snippet}
</TypedInput>

<style>
	.ch {
		position: absolute;
		transform: translate(-50%, -50%);
		font-family: var(--mono);
		/* A line box as tall as the glyph, so no char reads as cut by its own box. */
		line-height: 1.2;
		color: var(--text);
		text-shadow: 0 0 6px var(--glow);
		transition:
			transform 220ms var(--ease-out),
			color 220ms var(--ease-out),
			text-shadow 220ms var(--ease-out);
	}
	/* The char or row the parse reads now glows warm, like a pencil line under the lamp, and lifts a
	   little off the paper as it is read across to the board. */
	.ch.lit {
		transform: translate(-50%, -56%);
		color: var(--warm-a);
		text-shadow: 0 0 8px color-mix(in srgb, var(--warm-a) 60%, transparent);
	}
	.ch.read {
		color: var(--dim);
		text-shadow: none;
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

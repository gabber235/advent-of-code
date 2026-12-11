<script lang="ts">
	import { Redact, redactWidth } from '#lib/replay/index.js';
	import { TITLE, TypedInput, titled, type ActorView } from '#lib/replay/stage/index.js';

	/**
	 * `input`, the backup printout as the terminal shows it: one instruction per line. It types itself in;
	 * each parse reads it a line at a time (`Parse.parseOrThrow(it)`), the line read lighting warm and
	 * the lines before it dimming as they lift off into `program`. The lines sit side by side in rows, so
	 * a dozen fit the band. On the developer's input it is a hidden block.
	 */
	let { view }: { view: ActorView } = $props();

	const part = $derived(view.now.part ?? 1);
	const parseLine = $derived(part === 2 ? 164 : 155);
	const lines = $derived.by(() => {
		const out: string[] = [];
		for (const s of view.steps) if (s.part === part && s.line === parseLine && typeof s.data?.it === 'string') out.push(s.data.it);
		return out;
	});
	const hidden = $derived(view.mine || lines.length === 0);
	const text = $derived(lines.join('\n'));

	const body = $derived(titled(view.size, TITLE).body);
	/** Lines side by side in rows, at the largest type that fits the band; a VT323 letter is half its size wide. */
	const lay = $derived.by(() => {
		const widest = Math.max(1, ...lines.map((l) => l.length));
		for (let size = 22; size >= 10; size--) {
			const ch = size * 0.5;
			const col = (widest + 2) * ch;
			const perRow = Math.max(1, Math.floor((body.w - 16) / col));
			const rows = Math.ceil(lines.length / perRow);
			if (rows * size * 1.05 <= body.h - 4 || size === 10) {
				const left = (body.w - perRow * col) / 2 + ch;
				const top = body.y + (body.h - rows * size * 1.05) / 2 + size * 0.55;
				return { size, ch, col, perRow, left, top };
			}
		}
		return { size: 10, ch: 5, col: 50, perRow: 1, left: 8, top: body.y + 8 };
	});
	const cells = $derived.by(() => {
		const out: { line: number; col: number }[] = [];
		lines.forEach((l, li) => {
			for (let c = 0; c < l.length; c++) out.push({ line: li, col: c });
			if (li < lines.length - 1) out.push({ line: li, col: -1 });
		});
		return out;
	});
	const at = (i: number) => {
		const c = cells[i] ?? { line: 0, col: 0 };
		const row = Math.floor(c.line / lay.perRow);
		return { x: lay.left + (c.line % lay.perRow) * lay.col + Math.max(0, c.col) * lay.ch, y: lay.top + row * lay.size * 1.05 };
	};
	/** The line read now (0 based); the lines before it have lifted off. */
	const reading = $derived.by(() => {
		const s = view.steps[view.now.index];
		return s && s.line === parseLine && typeof s.data?.instructions === 'number' ? s.data.instructions - 1 : -1;
	});
	const done = $derived(view.entering ? 0 : reading < 0 ? lines.length : reading);
</script>

<TypedInput {view} count={text.length} {at} cell={lay.size} {hidden} type="String">
	{#snippet char(i)}
		{@const c = cells[i]}
		{#if c && c.col >= 0}
			{@const p = at(i)}
			<span class="ch" class:read={c.line === reading} class:gone={c.line < done} style:left="{p.x}px" style:top="{p.y}px" style:font-size="{lay.size}px">{lines[c.line][c.col]}</span>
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
	/* The line the parser reads now glows warm. */
	.ch.read {
		color: var(--warm-a);
		text-shadow: 0 0 8px color-mix(in srgb, var(--warm-a) 60%, transparent);
	}
	.ch.gone {
		color: var(--dim);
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

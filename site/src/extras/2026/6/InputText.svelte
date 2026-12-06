<script lang="ts">
	import { Redact } from '#lib/replay/index.js';
	import { TITLE, TypedInput, titled, type ActorView } from '#lib/replay/stage/index.js';

	/**
	 * `input`, the manual: one line per lamp, naming the lamps it is wired to. It types itself in; each
	 * parse reads it a line at a time (`Parse.parseOrThrow(line)`), the line read lighting warm and the
	 * lines read before it dimming. The lines sit side by side in rows, the way a booklet fits a band. On
	 * the developer's input it is a hidden block, and the parse goes by in chunks of a hundred lines.
	 */
	let { view }: { view: ActorView } = $props();

	const step = $derived(view.steps[view.now.index]);
	/** The manual's text: the example's lines as the parse read them (every line is traced on an example). */
	const lines = $derived.by(() => {
		const out: string[] = [];
		for (const s of view.steps) {
			if (s.part !== (step?.part ?? 1)) continue;
			if (s.line === 29 && typeof s.data?.line === 'string') out.push(s.data.line);
		}
		return out;
	});
	const hidden = $derived(view.mine || lines.length === 0);
	const text = $derived(lines.join('\n'));

	const body = $derived(titled(view.size, TITLE).body);
	/** Lines side by side in rows, at the largest type that fits the band. */
	const lay = $derived.by(() => {
		const widest = Math.max(1, ...lines.map((l) => l.length));
		for (let size = 26; size >= 10; size--) {
			const ch = size * 0.5;
			const col = (widest + 2) * ch;
			const perRow = Math.max(1, Math.floor((body.w - 16) / col));
			const rows = Math.ceil(lines.length / perRow);
			if (rows * size * 1.1 <= body.h - 6 || size === 10) {
				const left = (body.w - perRow * col) / 2 + ch;
				const top = body.y + (body.h - rows * size * 1.1) / 2 + size * 0.55;
				return { size, ch, col, perRow, left, top };
			}
		}
		return { size: 10, ch: 5, col: 50, perRow: 1, left: 8, top: body.y + 8 };
	});
	/** Each character's line and column. */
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
		const x = lay.left + (c.line % lay.perRow) * lay.col + Math.max(0, c.col) * lay.ch;
		return { x, y: lay.top + row * lay.size * 1.1 };
	};
	/** The line being read now (0 based), and how many the parse has done. */
	const reading = $derived(step?.line === 29 || step?.line === 30 || step?.line === 31 ? Number(lastRow()) - 1 : -1);
	function lastRow(): number {
		for (let i = view.now.index; i >= 0; i--) {
			const s = view.steps[i];
			if (s.line === 29 && typeof s.data?.row === 'number') return s.data.row;
		}
		return 0;
	}
	const done = $derived(view.entering ? 0 : reading >= 0 ? reading : 0);
</script>

<TypedInput {view} count={text.length} {at} cell={lay.size} {hidden} type="String">
	{#snippet char(i)}
		{@const c = cells[i]}
		{#if c && c.col >= 0}
			{@const p = at(i)}
			<span class="ch" class:read={c.line === reading} class:gone={c.line < done} style:left="{p.x}px" style:top="{p.y}px" style:font-size="{lay.size}px">{lines[c.line][c.col]}</span>
		{/if}
	{/snippet}
	{#snippet secret()}<span class="secret"><Redact hidden width={18} /></span>{/snippet}
</TypedInput>

<style>
	.ch {
		position: absolute;
		transform: translate(-50%, -50%);
		font-family: var(--pixel);
		line-height: 1;
		color: var(--text);
		text-shadow: 0 0 6px var(--glow);
		transition:
			color 220ms var(--ease-out),
			text-shadow 220ms var(--ease-out);
	}
	/* The line the parser reads now glows warm, like the lamp it names. */
	.ch.read {
		color: var(--warm-a);
		text-shadow: 0 0 8px color-mix(in srgb, var(--warm-a) 60%, transparent);
	}
	.ch.gone {
		color: var(--dim);
		text-shadow: none;
	}
	.secret {
		display: block;
		font-size: 26px;
	}
	@media (prefers-reduced-motion: reduce) {
		.ch {
			transition: none;
		}
	}
</style>

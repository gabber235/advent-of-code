<script lang="ts">
	import { arc, followTape, within } from '#lib/replay/index.js';
	import { ActorTitle, TITLE, titled, type ActorView } from '#lib/replay/stage/index.js';
	import Icon from './Icon.svelte';
	import RowText from './RowText.svelte';
	import { eventOf } from './model';

	/**
	 * `instructions`, the backup printout: one row per instruction, each with its icon (a slide arrow or a
	 * mirror, and the gate's side or none) and its text. Each parse lifts a line off the input and lands
	 * it here as a row. A warm pointer marks the instruction the fold applies now, and the list follows it
	 * like paper through a reader: still while the pointer is in its middle 60%, then scrolled so the
	 * pointer is in the middle again. Part 2's parse re-stamps the rows in place. On the developer's input
	 * every number is hidden; the icons show.
	 */
	let { view }: { view: ActorView } = $props();

	const part = $derived(view.now.part ?? 1);
	const parseLine = $derived(part === 2 ? 164 : 155);
	/** The rows of this part as parsed so far: the raw row data, by line. */
	const rows = $derived(view.steps.filter((s) => s.part === part && s.line === parseLine).map((s) => s.data.row));
	const stepNow = $derived(view.steps[view.now.index]);
	/** How many rows stand: every one after the parse, the ones parsed so far during it. */
	const shown = $derived(stepNow && stepNow.line === parseLine ? Number(stepNow.data.instructions) : part === (view.now.part ?? 1) ? rows.length : 0);
	/** The row the fold applies now, by the last pass begun in this part; -1 outside the fold. */
	const pointerAt = (index: number): number => {
		for (let i = index; i >= 0; i--) {
			const s = view.steps[i];
			if (!s || s.part !== part) break;
			const ev = eventOf(s);
			if (ev === 'pointer') return Number(s.data.pass) - 1;
			if (ev === 'parse' || ev === 'open' || ev === 'band') return -1;
			if (ev === 'filter' || (ev === 'end' && s.part === 2)) return -1;
		}
		return -1;
	};
	const pointer = $derived(pointerAt(view.now.index));

	const body = $derived(titled(view.size, TITLE).body);
	const ROW = $derived(view.size.h < 120 ? 18 : 21);
	const visible = $derived(Math.max(1, Math.floor((body.h - 4) / ROW)));
	/** The first row in view: the pointer followed as it moves, or the last row parsed while the parse runs. */
	const scroll = $derived.by(() => {
		let s = 0;
		const n = Math.max(1, rows.length);
		const opts = { width: visible, length: n, margin: 1 };
		let start = view.now.index;
		while (start > 0 && view.steps[start - 1]?.part === part) start--;
		for (let i = start; i <= view.now.index; i++) {
			const st = view.steps[i];
			const target = st.line === parseLine ? Number(st.data.instructions) - 1 : pointerAt(i);
			if (target >= 0) s = followTape(s, target, opts);
		}
		return s;
	});
	/** A VT323 letter is half its size wide, with a little to spare for letter spacing. */
	const CH = 0.52;
	/** A row's text in letters, as `RowText` writes it (a hidden number is three glyphs wide). */
	const lettersOf = (raw: unknown, short: boolean): number => {
		const r = raw && typeof raw === 'object' ? (raw as { value?: number | null; if?: string; than?: number | null }) : null;
		if (!r) return 0;
		const num = (v: number | null | undefined) => (view.mine || v == null ? 3 : String(v).length);
		return 6 + num(r.value) + (r.if ? (short ? 3 : 10) + num(r.than) : 0);
	};
	/** Room for the text: the row less its insets, the pointer mark, the icon and the gaps between them. */
	const room = $derived(body.w - 2 - 8 - 8 - (ROW - 6) * 1.9 - 8);
	const fits = (short: boolean, size: number) => Math.max(0, ...rows.map((r) => lettersOf(r, short))) * CH * size <= room;
	/** The text drops its `if acc` where the column is too narrow for it, and then folds to a smaller size, never cut. */
	const short = $derived(!fits(false, ROW - 4));
	const font = $derived.by(() => {
		let size = ROW - 4;
		while (size > 10 && !fits(short, size)) size--;
		return size;
	});

	/** The new row of a parse step lifts off the input and lands here, on an arc. */
	const fly = $derived.by(() => {
		if (!stepNow || stepNow.line !== parseLine || view.t >= 1) return null;
		const i = Number(stepNow.data.instructions) - 1;
		// A step too short for a flight across the stage prints the row in place instead, like a line off the printer.
		if (view.ms < 220) return { i, x: 0, y: 0, k: view.t, print: true };
		const src = view.place('input');
		if (!src) return null;
		const y = body.y + 2 + (i - scroll) * ROW + ROW / 2;
		const dx = src.x + src.w / 2 - (view.rect.x + body.w / 2);
		const dy = src.y + src.h / 2 - (view.rect.y + y);
		const k = within(view.t, 0, 1);
		const p = arc({ x: dx, y: dy }, { x: 0, y: 0 }, k, Math.min(60, Math.abs(dx) * 0.3 + 20));
		return { i, x: p.x, y: p.y, k, print: false };
	});
</script>

<div class="program">
	<ActorTitle name="instructions" type="List<Instruction>" typeShown={view.size.w > 220} note={rows.length || undefined} />
	<div class="window" style:top="{body.y + 2}px" style:height="{visible * ROW}px">
		<div class="list" style:transform="translateY({-scroll * ROW}px)">
			{#each rows as raw, i (i)}
				{#if i < shown}
					{@const f = fly && fly.i === i ? fly : null}
					<div
						class="row"
						class:on={i === pointer}
						class:past={pointer >= 0 && i < pointer}
						style:top="{i * ROW}px"
						style:height="{ROW}px"
						style:font-size="{font}px"
						style:transform={f ? (f.print ? `scaleX(${0.05 + 0.95 * f.k})` : `translate(${f.x}px, ${f.y}px)`) : null}
						style:transform-origin={f?.print ? 'left center' : null}
					>
						<svg class="mark" width="8" height="10" viewBox="0 0 8 10" aria-hidden="true">{#if i === pointer}<path d="M1 1 L7 5 L1 9 Z" />{/if}</svg>
						<Icon {raw} size={ROW - 6} />
						<RowText {raw} mine={view.mine} {short} />
					</div>
				{/if}
			{/each}
		</div>
	</div>
</div>

<style>
	.program {
		position: absolute;
		inset: 0;
		border: 1px solid var(--line);
		background: color-mix(in srgb, var(--bg, #000) 70%, transparent);
	}
	.window {
		position: absolute;
		left: 0;
		right: 0;
		overflow: hidden;
	}
	.list {
		position: absolute;
		inset: 0;
		transition: transform 380ms var(--ease-out);
	}
	.row {
		position: absolute;
		left: 4px;
		right: 4px;
		display: flex;
		align-items: center;
		gap: 4px;
		overflow: hidden;
		font-family: var(--pixel);
		line-height: 1;
		color: var(--text);
		transition:
			color 220ms var(--ease-out),
			background-color 220ms var(--ease-out);
	}
	.row.past {
		opacity: 0.55;
	}
	.row.on {
		background: color-mix(in srgb, var(--warm-a) 12%, transparent);
	}
	.row.on :global(.row) {
		color: var(--warm-a);
	}
	.mark {
		flex: none;
		fill: var(--warm-a);
	}
	@media (prefers-reduced-motion: reduce) {
		.list,
		.row {
			transition: none;
		}
	}
</style>

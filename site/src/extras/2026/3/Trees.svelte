<script lang="ts">
	import { Counter, arc, easeIn, easeInOut, easeOut } from '#lib/replay/index.js';
	import type { ActorView } from '#lib/replay/stage/index.js';
	import { FLIGHT, LABEL, QUICK, canFly, chipBox, lerp, mapBox, within, type ChipBox } from './layout';
	import { countsAt, key, mapOf, type Pos } from './survey';

	/**
	 * `grid.findAll(Place.Tree)`, the trees in reading order, each a chip with its place `x,y`. Each one
	 * lifts off its tree on the map and lands in the list; while the code works on a tree its chip is
	 * lit, and when the tree's count comes back the count settles on its chip. On the developer's input
	 * the list is only its length.
	 */
	let { view }: { view: ActorView } = $props();

	const part = $derived((view.leaving ? view.prev.part : view.now.part) ?? 1);
	const index = $derived(view.leaving ? view.prev.index : view.now.index);
	const t = $derived(view.leaving ? 1 : view.t);
	/** A chip lifting off its tree plays in the quick share of the move. */
	const quick = $derived(within(t, 0, QUICK));
	const list = $derived(Array.isArray(view.actor.value) ? (view.actor.value as Pos[]) : null);
	const length = $derived(list ? list.length : typeof view.actor.value === 'number' ? view.actor.value : 0);
	/** The whole list once found, so the block keeps its shape while it grows into it. */
	const total = $derived.by(() => {
		for (let i = view.steps.length - 1; i >= 0; i--) {
			const s = view.steps[i];
			if (s.part === part && 'grid.findAll(Place.Tree)' in s.data) {
				const v = s.data['grid.findAll(Place.Tree)'];
				return Array.isArray(v) ? v.length : Number(v);
			}
		}
		return length;
	});
	/**
	 * The chips' layout. While the column glides to a new shape (the result band opening above it) each
	 * chip glides from its place in the old layout to its place in the new one: laid out afresh for the
	 * box shown, the chips would switch to another column count in one frame.
	 */
	const box = $derived.by((): ChipBox => {
		const to = chipBox(total, view.rect);
		if (!view.glide) return to;
		const from = chipBox(total, view.glide.from);
		const k = view.glide.k;
		const at = (i: number) => {
			const [a, b] = [from.at(i), to.at(i)];
			return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) };
		};
		return { cols: to.cols, w: lerp(from.w, to.w, k), h: lerp(from.h, to.h, k), at };
	});
	/** Whether "trees · N" fits the column (12 px mono, about 7.3 px a letter, 8 px in from each side). */
	const roomy = $derived(16 + (8 + String(total).length) * 7.3 <= view.size.w);
	const finding = $derived(view.steps[index]?.part === part && 'grid.findAll(Place.Tree)' in (view.steps[index]?.data ?? {}));
	/** Squares phases are the third chapter of each part in both scripts. */
	const working = $derived(!view.leaving && view.now.phase % 4 === 2);
	const summing = $derived(!view.leaving && view.now.phase % 4 === 3);
	const at = $derived(working ? (view.now.vars.startPoint as Pos | undefined) : undefined);
	const counts = $derived(countsAt(view.steps, index));
	const before = $derived(countsAt(view.steps, index - 1));

	/** Where the map stands, to lift the newest chip off its tree. */
	const grid = $derived.by(() => {
		const actor = view.now.actors.find((a) => a.kind.startsWith('map'));
		const m = actor ? mapOf(actor.value) : null;
		const rect = actor ? view.place(actor.id) : null;
		return m && rect && m.rows ? { rect, board: mapBox(m.w, m.h, rect) } : null;
	});

	/** A flight's own time: most of the move, so a chip crosses the stage at a pace the eye follows. */
	const fly = $derived(within(t, 0, FLIGHT));

	/** The newest chip flies off its tree when the move is long enough for its way; else it lights up in place. */
	function pose(i: number, p: Pos) {
		const to = box.at(i);
		if (!finding || i !== length - 1) return { ...to, k: 1, o: 1 };
		const from = grid ? grid.board.at(p) : null;
		const start = grid && from ? { x: grid.rect.x - view.rect.x + from.x, y: grid.rect.y - view.rect.y + from.y } : null;
		if (!start || !canFly(view.ms, FLIGHT * 0.9, Math.hypot(to.x - start.x, to.y - start.y))) return { ...to, k: 1, o: quick < 1 ? easeOut(quick) : 1 };
		if (fly >= 1) return { ...to, k: 1, o: 1 };
		const k = easeInOut(within(fly, 0.05, 0.9));
		return { ...arc(start, to, k, 40), k, o: 1 };
	}

	const off = $derived(view.leaving ? view.t : 0);
	const sy = $derived(view.leaving ? 1 - 0.97 * easeIn(within(off, 0, 0.45)) : 1);
	const sx = $derived(view.leaving ? 1 - 0.97 * easeIn(within(off, 0.45, 0.3)) : 1);
	const fade = $derived(view.leaving ? 1 - easeOut(within(off, 0.7, 0.3)) : 1);
</script>

<div class="trees" style:transform="scale({sx}, {sy})" style:opacity={fade}>
	<!-- Without chips the counter below shows the length, so the label does not repeat it (on a phone it would not fit). -->
	<span class="label">trees{#if list}<span class="type" class:hide={!roomy}> · {length}</span>{/if}</span>
	{#if list}
		{#each list as p, i (i)}
			{@const q = pose(i, p)}
			{@const n = counts.get(key(p))}
			{@const fresh = n !== undefined && before.get(key(p)) === undefined}
			{@const lit = !!at && at.x === p.x && at.y === p.y}
			<span
				class="chip"
				class:lit
				class:done={n !== undefined}
				class:flying={q.k < 1}
				style:left="{q.x}px"
				style:top="{q.y}px"
				style:width="{box.w}px"
				style:height="{box.h}px"
				style:font-size="{Math.max(10, box.h * 0.62)}px"
				style:opacity={q.o < 1 ? q.o : null}
			>
				<span class="xy">{p.x},{p.y}</span>
				{#if n !== undefined && box.w > 46}
					<b class="count" class:zero={n === 0} style:opacity={fresh ? easeOut(within(t, 0.3, 0.5)) : summing && n > 0 ? 0.55 : 1}>{n}</b>
				{/if}
			</span>
		{/each}
	{:else}
		<div class="many" style:top="{LABEL + (view.size.h - LABEL) / 2}px">
			<Counter value={length} size={Math.max(16, Math.min(30, view.size.w / 7))} />
			<span class="hint">trees</span>
		</div>
	{/if}
</div>

<style>
	.trees {
		position: absolute;
		inset: 0;
		transform-origin: 50% 55%;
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
	/* The length folds away where the column is too narrow for it (a phone), never spilling out. */
	.type {
		display: inline-block;
		vertical-align: bottom;
		overflow: hidden;
		max-width: 8ch;
		white-space: pre;
		color: var(--dim);
		transition:
			max-width 320ms var(--ease-out),
			opacity 320ms var(--ease-out);
	}
	.type.hide {
		max-width: 0;
		opacity: 0;
	}
	.chip {
		position: absolute;
		transform: translate(-50%, -50%);
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.3em;
		box-sizing: border-box;
		font-family: var(--pixel);
		line-height: 1;
		color: var(--cool-a);
		border: 1px solid color-mix(in srgb, var(--cool-a) 55%, transparent);
		background: color-mix(in srgb, var(--cool-a) 8%, transparent);
		white-space: nowrap;
		transition:
			border-color 260ms var(--ease-out),
			box-shadow 260ms var(--ease-out),
			color 260ms var(--ease-out);
	}
	.chip.done {
		color: var(--dim);
		border-color: var(--line);
	}
	.chip.lit {
		color: var(--warm-a);
		border-color: var(--warm-a);
		box-shadow: 0 0 10px rgba(255, 226, 122, 0.45);
	}
	.chip.flying {
		color: var(--warm-a);
		border-color: var(--warm-a);
	}
	.count {
		font-weight: normal;
		color: var(--violet-a);
	}
	.count.zero {
		color: var(--dim);
	}
	.many {
		position: absolute;
		left: 50%;
		transform: translate(-50%, -50%);
		display: grid;
		justify-items: center;
		gap: 4px;
	}
	.hint {
		font-family: var(--mono);
		font-size: 12px;
		color: var(--dim);
	}
	@media (prefers-reduced-motion: reduce) {
		.type,
		.chip {
			transition: none;
		}
	}
</style>

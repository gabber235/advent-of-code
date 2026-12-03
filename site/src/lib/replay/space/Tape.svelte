<script lang="ts" generics="V">
	import { untrack } from 'svelte';
	import Redact from '../timeline/Redact.svelte';
	import { isHidden, type Hidden } from '../timeline/redact';
	import { arc, easeIn, easeOut, glowLevel, DURATION } from '../motion/motion';
	import type { Tone } from '../surface/ascii';
	import { CARRY_LIFT, carryPlan, carryPose, follow, landing, moves, type Window } from './tape';
	import { SizeTween } from '../motion/size.svelte';
	import { overshoot, phase } from './structural-motion';
	import { mix, toneVar, Transit } from './transit.svelte';

	/**
	 * A 1D list drawn as a strip of punched paper tape running under a reader head. The strip is pulled
	 * along to keep the `cursor` (or the `window`) in view, slowing as it stops; the head swings onto its
	 * cell and settles. A sliding window is a frame whose leading edge moves first and whose trailing
	 * edge follows. With `keyOf`, cells that move (compaction) are lifted and thrown in an arc to their
	 * new place, new cells are punched in with a flash, and removed cells drop out of the strip; without
	 * it, a cell whose value changed flashes like freshly lit phosphor. With `carry: 'hoist'` moved cells
	 * are handled like cards on a table instead of thrown (an insertion, a swap): a run shifting one
	 * place slides along the strip, and every other moved cell is lifted straight up, carried over the
	 * rest and lowered into its place (`carryPlan`), so nothing passes through a resting cell.
	 */
	let {
		cells,
		cursor = null,
		window = null,
		keyOf,
		text = (v) => String(v),
		tone,
		cell = 28,
		numbers = true,
		carry = 'throw',
		duration = DURATION.small * 2,
		label
	}: {
		/** The tape; `null` or `undefined` is an empty cell. */
		cells: readonly (V | null | undefined)[];
		cursor?: number | null;
		window?: Window | null;
		/** A unique key per value, to follow cells that move; without it cells are matched by place. */
		keyOf?: (value: V) => unknown;
		text?: (value: V, index: number) => string | Hidden;
		tone?: (value: V, index: number) => Tone | undefined;
		/** Cell size in px. */
		cell?: number;
		/** Index numbers under every fifth cell. */
		numbers?: boolean;
		/** How keyed cells that move travel: thrown in an arc, or slid and hoisted like cards (see above). */
		carry?: 'throw' | 'hoist';
		duration?: number;
		label: string;
	} = $props();

	let width = $state(0);
	/** Room above the strip for cells thrown in an arc, so they never clip on the top edge. */
	const headroom = $derived(keyOf ? Math.round(cell * (carry === 'hoist' ? 2 * CARRY_LIFT + 0.25 : 1.4)) : 0);
	const view = $derived(Math.max(1, Math.floor((width - 8) / cell)));
	/** The cells in view sit centred in the box, so at rest no cell is cut in part by its edge. */
	const margin = $derived(Math.max(4, (width - view * cell) / 2));

	let lastScroll = 0;
	let lastCells = untrack(() => cells);
	/** Follow the cursor or the window; with neither, follow where the latest rewrite lands. */
	const scroll = $derived.by(() => {
		const target = window ?? cursor ?? landing(lastCells, cells, keyOf);
		lastCells = cells;
		const next = target == null ? Math.min(lastScroll, Math.max(0, cells.length - view)) : follow(lastScroll, target, { width: view, length: cells.length, margin: 2 });
		lastScroll = next;
		return next;
	});

	const move = new Transit(
		() => ({ cells, cursor, window, scroll }),
		() => duration
	);

	const t = $derived(move.t);
	const from = $derived(move.from);
	const to = $derived(move.to);

	const offset = $derived(mix(from.scroll, to.scroll, easeOut(t)));
	/** The paper is as long as the tape and glides when cells are added or removed, never snaps. */
	const length = new SizeTween(
		() => cells.length * cell,
		() => duration
	);
	/** The reader head swings past its cell and back; a long jump tugs first. */
	const head = $derived.by(() => {
		if (to.cursor == null) return null;
		if (from.cursor == null) return { at: to.cursor, glow: glowLevel(t) };
		return { at: mix(from.cursor, to.cursor, overshoot(t)), glow: from.cursor === to.cursor ? 1 : 1 + 0.4 * Math.sin(Math.PI * t) };
	});
	/** The leading edge of the window moves first, the trailing edge after, like a caterpillar. */
	const frame = $derived.by(() => {
		if (!to.window) return null;
		const a = from.window ?? to.window;
		const right = to.window.from >= a.from;
		const lead = easeOut(phase(t, 0, 0.75));
		const trail = easeOut(phase(t, 0.25, 1));
		return {
			from: mix(a.from, to.window.from, right ? trail : lead),
			to: mix(a.to, to.window.to, right ? lead : trail),
			fresh: !from.window
		};
	});

	const changes = $derived.by(() => {
		if (!keyOf || from.cells === to.cells) return null;
		const k = (c: V | null | undefined) => (c == null ? null : keyOf(c));
		return moves(from.cells.map(k), to.cells.map(k));
	});
	const flying = $derived(new Map(changes?.moved.map((m, i) => [m.to, { ...m, order: i }]) ?? []));
	const plan = $derived(carry === 'hoist' && changes ? carryPlan(changes.moved) : []);
	const entered = $derived(new Set(changes?.entered.map((e) => e.at)));

	/** Which cells to draw: those in view at either end of the scroll and between. */
	const shown = $derived.by(() => {
		const lo = Math.max(0, Math.floor(Math.min(from.scroll, to.scroll)));
		const hi = Math.min(to.cells.length, Math.ceil(Math.max(from.scroll, to.scroll)) + view);
		const out: number[] = [];
		for (let i = lo; i < hi; i++) out.push(i);
		return out;
	});

	function flight(m: { from: number; to: number; order: number }) {
		const carried = plan.find((c) => c.to === m.to);
		if (carried) {
			const p = carryPose(carried, plan, t);
			return { x: p.x * cell, y: p.y * cell, lit: carried.kind === 'hoist' && t > 0 && t < 1 };
		}
		const count = Math.max(1, flying.size);
		const start = Math.min(0.5, (m.order / count) * 0.5);
		const local = phase(t, start, start + 0.5);
		const height = Math.min(headroom + 6, cell * (0.9 + Math.abs(m.to - m.from) / 12));
		const p = arc({ x: m.from * cell, y: 0 }, { x: m.to * cell, y: 0 }, local, height);
		return { x: p.x, y: p.y, lit: local > 0 && local < 1 };
	}

	function changedAt(i: number) {
		if (keyOf) return entered.has(i);
		return t < 1 && from.cells[i] !== to.cells[i] && to.cells[i] != null;
	}
</script>

<div class="tape" bind:clientWidth={width} role="img" aria-label={label} style:--cell="{cell}px" style:height="{headroom + cell + 22 + (numbers ? 16 : 0)}px">
	<div class="strip" style:top="{headroom}px" style:width="{length.value}px" style:transform="translateX({margin - offset * cell}px)">
		<div class="paper"></div>
		{#if frame}
			<div
				class="window"
				class:fresh={frame.fresh}
				style:left="{frame.from * cell - 2}px"
				style:width="{(frame.to - frame.from) * cell + 4}px"
				style:opacity={frame.fresh ? glowLevel(t) / 1.4 : 1}
			></div>
		{/if}
		{#each shown as i (i)}
			{@const value = to.cells[i]}
			{@const fly = flying.get(i)}
			{#if value != null}
				{@const shownText = text(value, i)}
				{@const f = fly ? flight(fly) : null}
				{@const lit = changedAt(i) ? glowLevel(t) : 0}
				<div
					class="cell"
					class:flying={f?.lit}
					style:transform="translate({f ? f.x : i * cell}px, {f ? f.y : 0}px)"
					style:--tone={toneVar(tone?.(value, i), 'cool')}
					style:filter={lit > 0 && lit !== 1 ? `brightness(${1 + lit * 0.9})` : null}
				>
					{#if isHidden(shownText)}<Redact value={shownText} width={1} />{:else}{shownText}{/if}
				</div>
			{/if}
		{/each}
		{#if changes}
			{#each changes.left as gone (gone.key)}
				{@const old = from.cells[gone.at]}
				{#if old != null && gone.at >= shown[0] && gone.at <= shown[shown.length - 1]}
					{@const fall = easeIn(t)}
					{@const shownText = text(old, gone.at)}
					<div
						class="cell"
						style:transform="translate({gone.at * cell}px, {fall * cell * 1.6}px) rotate({fall * 24}deg)"
						style:opacity={1 - phase(t, 0.5, 1)}
						style:--tone={toneVar(tone?.(old, gone.at), 'cool')}
					>
						{#if isHidden(shownText)}<Redact value={shownText} width={1} />{:else}{shownText}{/if}
					</div>
				{/if}
			{/each}
		{/if}
		{#if head}
			<div class="head" style:transform="translateX({head.at * cell}px)" style:filter="drop-shadow(0 0 {3 * head.glow}px var(--warm-a))"></div>
		{/if}
		{#if numbers}
			{#each shown as i (i)}
				{#if i % 5 === 0}<span class="index" style:left="{i * cell}px">{i}</span>{/if}
			{/each}
		{/if}
	</div>
</div>

<style>
	.tape {
		position: relative;
		width: 100%;
		overflow: hidden;
		font-family: var(--pixel);
		/* The strip fades out at both edges, as tape running off a reader into the dark. */
		mask-image: linear-gradient(90deg, transparent 0, #000 12px, #000 calc(100% - 12px), transparent 100%);
	}
	.strip {
		position: absolute;
		left: 0;
		bottom: 0;
		will-change: transform;
	}
	/* Paper tape: a dark band with sprocket holes along both edges, so its movement shows. */
	.paper {
		position: absolute;
		top: 4px;
		left: 0;
		right: 0;
		height: calc(var(--cell) + 14px);
		background:
			radial-gradient(circle at 50% 50%, var(--line) 0 1.5px, transparent 2px) 0 2px / var(--cell) 4px repeat-x,
			radial-gradient(circle at 50% 50%, var(--line) 0 1.5px, transparent 2px) 0 calc(100% - 2px) / var(--cell) 4px repeat-x,
			rgba(27, 80, 71, 0.18);
		border-top: 1px solid var(--line);
		border-bottom: 1px solid var(--line);
	}
	.cell {
		position: absolute;
		top: 11px;
		left: 0;
		width: var(--cell);
		height: var(--cell);
		display: grid;
		place-items: center;
		font-size: calc(var(--cell) * 0.78);
		line-height: 1;
		color: var(--tone);
		text-shadow: 0 0 6px color-mix(in srgb, var(--tone) 60%, transparent);
		box-shadow: inset 0 0 0 1px rgba(47, 122, 99, 0.35);
		/* A tone change fades like a glow. */
		transition:
			color 300ms var(--ease-out),
			text-shadow 300ms var(--ease-out);
	}
	.cell.flying {
		z-index: 2;
		color: var(--warm-a);
		background: rgba(4, 17, 10, 0.85);
		box-shadow: inset 0 0 0 1px var(--warm-a);
		filter: drop-shadow(0 2px 4px rgba(255, 226, 122, 0.45));
	}
	/* The window: a frame of light over the cells it holds. */
	.window {
		position: absolute;
		top: 7px;
		height: calc(var(--cell) + 8px);
		box-shadow:
			inset 0 0 0 1px var(--cool-mid),
			0 0 10px rgba(79, 227, 208, 0.35);
		background: rgba(79, 227, 208, 0.07);
	}
	/* The reader head: a notch above and below the cell under it. */
	.head {
		position: absolute;
		top: 0;
		left: 0;
		width: var(--cell);
		height: calc(var(--cell) + 22px);
		z-index: 3;
		pointer-events: none;
		background:
			linear-gradient(var(--warm-a), var(--warm-a)) 50% 0 / 6px 3px no-repeat,
			linear-gradient(var(--warm-a), var(--warm-a)) 50% 3px / 2px 3px no-repeat,
			linear-gradient(var(--warm-a), var(--warm-a)) 50% 100% / 6px 3px no-repeat,
			linear-gradient(var(--warm-a), var(--warm-a)) 50% calc(100% - 3px) / 2px 3px no-repeat;
		box-shadow: inset 0 11px 0 -10px transparent;
	}
	.head::after {
		content: '';
		position: absolute;
		inset: 10px 0;
		box-shadow: inset 0 0 0 1px var(--warm-a);
	}
	.index {
		position: absolute;
		top: calc(var(--cell) + 22px);
		width: var(--cell);
		text-align: center;
		font-size: 13px;
		line-height: 16px;
		color: var(--dim);
		text-shadow: none;
	}
	@media (prefers-reduced-motion: reduce) {
		.cell {
			transition: none;
		}
	}
</style>

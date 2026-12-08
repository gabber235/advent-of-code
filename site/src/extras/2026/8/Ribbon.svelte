<script lang="ts">
	import { Redact, arc, compact, easeIn, easeInOut, easeOut, flareFilter, glowColor, glowLevel, lerp, within } from '#lib/replay/index.js';
	import { ActorTitle, keepIn, wave, type ActorView } from '#lib/replay/stage/index.js';
	import { cardLayout } from './card';
	import { copyMove, grouped, lettersAt, passAt, seedSize, type Hop } from './model';
	import { BELOW, ribbonGeometry, reachAt } from './ribbon';
	import { pointerAt } from './trail';

	/**
	 * The ribbon: the string the code never writes out, drawn as a paper tape running down the pass. The
	 * seed's cells sit at its head at a fixed size; the rest of the tape runs on a log scale out past the
	 * furthest position the part asks about. Each letter's pointer is put down at its position (18); the
	 * copy that wrote it is bracketed (11), the bracket's fences tick against the pointer (12, 13), and the
	 * pointer hops back along an arc into the window that copy came from (22), leaving a warm mark and its
	 * arc behind. It lands in the seed (19) with a spark; the seed cell lights (24) and the letter's trail
	 * steps down to dim, staying on the tape. Part 2's shift unspools the tape to a hundred trillion.
	 */
	let { view }: { view: ActorView } = $props();

	const n = $derived(seedSize(view.steps));
	const pass = $derived(passAt(view.steps, view.steps.length - 1));
	const index = $derived(view.now.index);
	const step = $derived(view.steps[index]);
	const line = $derived(step?.line ?? 0);
	/** The move into this step, 0 to 1 (1 after a jump, a step back or under reduced motion). */
	const t = $derived(view.entering ? 1 : view.t);
	/** The pointer's hop: the whole move, or the second half of a merged hop (after the re-aim). */
	const hopT = $derived(view.prev.index < view.now.index - 1 ? within(t, 0.45, 0.55) : t);

	const reach = $derived(reachAt(view.steps, index, t));
	const g = $derived(ribbonGeometry(view.size, n, reach));
	const tapeY = $derived(g.top + g.tapeH / 2);

	const letters = $derived(lettersAt(view.steps, index));
	const current = $derived(letters.at(-1));
	/** The current letter is still being traced back (or is reading its letter on this step). */
	const tracing = $derived(!!current && (current.letter === undefined || line === 24) && line !== 35 && !(line === 37 && !('shift' in (step?.data ?? {}))) && line !== 31 && line !== 32);
	/** How far the current letter's trail has stepped down from warm to dim (on its read, line 24). */
	const retone = $derived(line === 24 ? within(t, 0.35, 0.5) : 0);

	/** A hop's arc over the tape, from the cell it left to the one it went back to. */
	const lift = $derived(Math.max(16, g.top - 30));
	function arcPath(from: number, to: number): string {
		const x1 = g.mid(from);
		const x2 = g.mid(to);
		const h = Math.min(lift, 14 + Math.abs(x1 - x2) * 0.45);
		const y = g.top - 2;
		return `M ${x1} ${y} Q ${(x1 + x2) / 2} ${y - h * 2} ${x2} ${y}`;
	}
	function arcAt(from: number, to: number, k: number) {
		const x1 = g.mid(from);
		const x2 = g.mid(to);
		const h = Math.min(lift, 14 + Math.abs(x1 - x2) * 0.45);
		const y = g.top - 2;
		// The same quadratic curve the arc is drawn with, so the pointer rides exactly on it.
		const u = easeInOut(k);
		const cx = (x1 + x2) / 2;
		const cy = y - h * 2;
		return { x: (1 - u) * (1 - u) * x1 + 2 * (1 - u) * u * cx + u * u * x2, y: (1 - u) * (1 - u) * y + 2 * (1 - u) * u * cy + u * u * y, u };
	}

	/** The hops drawn: every finished hop of every letter (the current one's in warm), and the hop playing. */
	const trails = $derived.by(() => {
		const out: { d: string; tone: 'warm' | 'dim'; draw: number; key: string }[] = [];
		letters.forEach((l, li) => {
			const mine = l === current && tracing;
			l.hops.forEach((h, hi) => {
				if (h.to === null) return;
				const playing = mine && line === 22 && hi === l.hops.length - 1;
				out.push({ d: arcPath(h.from, h.to), tone: mine ? 'warm' : 'dim', draw: playing ? easeInOut(hopT) : 1, key: `${li}:${hi}` });
			});
		});
		return out;
	});
	/** The spots each letter's pointer stood on before it hopped on. */
	const spots = $derived.by(() => {
		const out: { x: number; tone: 'warm' | 'dim'; key: string }[] = [];
		letters.forEach((l, li) => {
			const mine = l === current && tracing;
			l.hops.forEach((h, hi) => {
				if (h.to === null) return;
				const leaving = mine && line === 22 && hi === l.hops.length - 1;
				if (!leaving || hopT > 0.15) out.push({ x: g.mid(h.from), tone: mine ? 'warm' : 'dim', key: `${li}:${hi}` });
			});
		});
		return out;
	});

	/** The bracket and the window: the copy line 11 aimed at last, gliding from the one before on an aim. */
	const copies = $derived(copyMove(view.steps, view.prev.index, index));
	/** A merged hop re-aims in its first half, before the pointer hops. */
	const beat = $derived(view.prev.index < index - 1);
	function spanOf(h: Hop) {
		return { l: g.edge(h.la), r: g.edge(h.lb), wl: g.edge(h.step - 1), wr: g.edge(2 * h.step - 1) };
	}
	const bracket = $derived.by(() => {
		if (!copies.now) return null;
		const to = spanOf(copies.now);
		const aiming = copies.moves && t < 1;
		if (!aiming) return { ...to, close: 1 };
		const k = easeOut(within(t, 0, beat ? 0.45 : 1));
		if (!copies.was) return { ...to, close: k };
		const from = spanOf(copies.was);
		return { l: lerp(from.l, to.l, k), r: lerp(from.r, to.r, k), wl: lerp(from.wl, to.wl, k), wr: lerp(from.wr, to.wr, k), close: 1 };
	});
	/** The bracket is lit while the code works in its copy; between letters it rests, quieter. */
	const active = $derived(tracing && [11, 12, 13, 21, 22].includes(line));
	const fence = (which: 12 | 13) => (line === which ? glowLevel(t) : 0);

	/** The pointer: where it stands now, riding the hop's arc or dropping in from above. */
	const pointer = $derived(pointerAt(view.steps, index));
	const caret = $derived.by(() => {
		if (!pointer) return null;
		const rest = { x: g.mid(pointer.to), y: g.top - 3 };
		const moving = pointer.at === index && t < 1;
		if (!moving) return { ...rest, value: pointer.to };
		if (pointer.how === 22 && pointer.from !== null) {
			const p = arcAt(pointer.from, pointer.to, hopT);
			return { x: p.x, y: p.y - 1, value: p.u > 0.5 ? pointer.to : pointer.from };
		}
		if (pointer.how === 18) {
			// Put down: lifted off where the last letter landed (or from the head of the tape), it flies to its position.
			const from = pointer.from !== null ? { x: g.mid(pointer.from), y: g.top - 3 } : { x: rest.x, y: Math.max(30, g.top - lift) };
			const p = arc(from, rest, easeInOut(t), Math.min(lift, 30 + Math.abs(rest.x - from.x) * 0.2));
			return { ...p, value: t > 0.5 ? pointer.to : (pointer.from ?? pointer.to) };
		}
		return { ...rest, value: pointer.to };
	});
	const landing = $derived(line === 19 && pointer?.how === 19 ? glowLevel(t) : line === 24 ? 1 : 0);
	/** The seed cell the current letter landed on lights when the code reads it. */
	const read = $derived(line === 24 && current?.landed ? { cell: current.landed, glow: glowLevel(within(t, 0, 0.6)) } : null);

	/** The scale's decade marks, with room between their labels. */
	const ticks = $derived.by(() => {
		const out: { x: number; label: string; edge: number }[] = [];
		let lastLabel = -Infinity;
		for (let e = 1; 10 ** e <= g.max; e++) {
			const v = 10 ** e;
			if (v <= n) continue;
			const x = g.edge(v);
			const label = compact(v);
			const shown = x - lastLabel > label.length * 7 + 14;
			if (shown) lastLabel = x;
			out.push({ x, label: shown ? label : '', edge: Math.min(1, (g.right - x) / 24) });
		}
		return out;
	});
	/** The sprocket holes along the tape's top, at an even spacing of the screen (paper, not data). */
	const holes = $derived(Array.from({ length: Math.max(0, Math.floor((g.right - g.seedEnd - 8) / 14)) }, (_, i) => g.seedEnd + 10 + i * 14));

	/** Entering: the seed's cells slide down out of the card, then the tape draws out from the seed. */
	const enterT = $derived(view.entering ? view.t : 1);
	const tapeDraw = $derived(easeOut(within(enterT, 0.45, 0.55)));
	const card = $derived.by(() => {
		const box = view.place('pass');
		if (!box || !view.entering) return null;
		const lay = cardLayout(box, n, pass ? String(pass.start) : '··', pass ? String(pass.length) : '·');
		return { x: box.x - view.rect.x + lay.seedX, y: box.y - view.rect.y + lay.y, cell: lay.cell };
	});
	function seedCell(i: number) {
		const rest = { x: g.x0 + (i + 0.5) * g.cell, y: tapeY, s: g.cell };
		if (!card || enterT >= 1) return rest;
		const k = wave(within(enterT, 0, 0.55), i, n, { flight: 0.6, gap: 0.08 });
		const p = arc({ x: card.x + (i + 0.5) * card.cell, y: card.y }, rest, k, 16);
		return { ...p, s: lerp(card.cell, g.cell, easeIn(k)) };
	}
	const pointerLabel = $derived(caret ? (caret.value < 1e7 ? grouped(caret.value) : compact(caret.value)) : '');
	const labelX = $derived(caret ? keepIn(caret.x, pointerLabel.length * 7.2 + 8, view.size.w) : 0);
</script>

<div class="ribbon">
	<ActorTitle name="the string" type="never written" note="log scale" typeShown={view.size.w > 420} noteShown={view.size.w > 300} />
	<svg class="art" width={view.size.w} height={view.size.h} viewBox="0 0 {view.size.w} {view.size.h}" aria-hidden="true">
		<!-- The tape after the seed, with its sprocket holes, drawn out from the seed as the ribbon arrives. -->
		<g style:transform="scaleX({tapeDraw})" style:transform-origin="{g.seedEnd}px 0">
			<rect class="tape" x={g.seedEnd} y={g.top} width={Math.max(0, g.right - g.seedEnd)} height={g.tapeH} />
			{#each holes as x (x)}<rect class="hole" x={x - 1} y={g.top + 2} width="2" height="2" />{/each}
			{#each ticks as tk (tk.x + tk.label)}
				<line class="tick" x1={tk.x} x2={tk.x} y1={g.top + g.tapeH} y2={g.top + g.tapeH + 4} style:opacity={tk.edge} />
			{/each}
		</g>
		{#if bracket}
			<!-- The copy's window (violet) and its tail (ice), and the bracket round the tail with its two fences. -->
			{@const lit = active ? 1 : 0.45}
			<rect class="window" x={bracket.wl} y={g.top + 1} width={Math.max(1.5, bracket.wr - bracket.wl)} height={g.tapeH - 2} style:opacity={0.55 * lit * bracket.close} />
			<rect class="tail" x={bracket.l} y={g.top + 1} width={Math.max(1.5, bracket.r - bracket.l)} height={g.tapeH - 2} style:opacity={0.5 * lit * bracket.close} />
			{@const spread = (1 - bracket.close) * 26}
			<g class="bracket" style:opacity={lit}>
				<path d="M {bracket.l - spread + 4} {g.top - 5} H {bracket.l - spread} V {g.top + g.tapeH + 5} H {bracket.l - spread + 4}" style:filter={flareFilter(fence(13) || 1)} class:flash={fence(13) > 0} />
				<path d="M {bracket.r + spread - 4} {g.top - 5} H {bracket.r + spread} V {g.top + g.tapeH + 5} H {bracket.r + spread - 4}" style:filter={flareFilter(fence(12) || 1)} class:flash={fence(12) > 0} />
			</g>
		{/if}
		<!-- Each letter's hops: its arcs and the spots it left, warm while it is traced, then dim. -->
		{#each trails as tr (tr.key)}
			<path
				class="arc"
				d={tr.d}
				pathLength="1"
				stroke-dasharray="1 1"
				stroke-dashoffset={1 - tr.draw}
				style:stroke={tr.tone === 'warm' ? `color-mix(in srgb, var(--dim) ${retone * 100}%, var(--warm-a))` : 'var(--dim)'}
				style:opacity={tr.tone === 'warm' ? 0.95 : 0.4}
			/>
		{/each}
		{#each spots as s (s.key)}
			<rect class="spot" x={s.x - 1.5} y={g.top - 4} width="3" height="4" style:fill={s.tone === 'warm' ? `color-mix(in srgb, var(--dim) ${retone * 100}%, var(--warm-a))` : 'var(--dim)'} />
		{/each}
		{#if caret}
			<!-- The pointer: a warm caret standing on the tape over its cell. -->
			<path class="caret" d="M {caret.x - 5} {caret.y - 8} H {caret.x + 5} L {caret.x} {caret.y} Z" />
			<line class="stem" x1={caret.x} x2={caret.x} y1={caret.y} y2={g.top + g.tapeH} style:opacity={caret.y >= g.top - 4 ? 0.8 : 0} />
		{/if}
	</svg>
	<!-- The seed's cells at the head of the tape. -->
	{#each { length: n } as _, i (i)}
		{@const c = seedCell(i)}
		{@const lit = read && read.cell === i + 1 ? read.glow : 0}
		{@const spark = current?.landed === i + 1 && landing > 0 && line === 19 ? landing : 0}
		<span
			class="seed"
			style:left="{c.x}px"
			style:top="{c.y}px"
			style:width="{c.s}px"
			style:height="{c.s}px"
			style:font-size="{c.s * 0.8}px"
			style:filter={flareFilter(Math.max(lit, spark, 1))}
			style:border-color={lit > 0 ? 'var(--cool-a)' : null}
			style:box-shadow={lit > 0 ? `0 0 ${10 * Math.min(1, lit)}px ${glowColor('cool', 0.6)}` : null}
		>
			{#if pass?.seed}{pass.seed[i]}{:else}<Redact hidden width={1} />{/if}
		</span>
		{#if spark > 0}
			<span class="spark" style:left="{c.x}px" style:top="{g.top - 2}px" style:opacity={Math.min(1, spark)} style:transform="translate(-50%, -50%) scale({0.6 + 0.6 * Math.min(1, spark)})"></span>
		{/if}
	{/each}
	<!-- The scale's labels under the tape, and the pointer's position under its caret. -->
	{#each ticks as tk (tk.x + tk.label)}
		<!-- A scale label steps aside (fades) where the pointer's number would cover it on a short stage. -->
		{@const clash = g.below < BELOW && caret && Math.abs(tk.x - labelX) < (pointerLabel.length * 7.2 + tk.label.length * 6) / 2 + 8}
		{#if tk.label}<span class="label" style:left="{tk.x}px" style:top="{g.top + g.tapeH + g.below - 7}px" style:opacity={tk.edge * tapeDraw * (clash ? 0 : 1)}>{tk.label}</span>{/if}
	{/each}
	{#if caret}
		<span class="where" style:left="{labelX}px" style:top="{g.top + g.tapeH + (g.below < BELOW ? 10 : 14)}px" title={grouped(caret.value)}>{pointerLabel}</span>
	{/if}
</div>

<style>
	.ribbon {
		position: absolute;
		inset: 0;
	}
	.art {
		position: absolute;
		inset: 0;
		overflow: visible;
		shape-rendering: crispEdges;
	}
	.tape {
		fill: color-mix(in srgb, var(--cool-a) 4%, transparent);
		stroke: var(--line);
		stroke-width: 1;
	}
	.hole {
		fill: var(--line);
	}
	.tick {
		stroke: var(--dim);
	}
	.window {
		fill: var(--violet-a);
	}
	.tail {
		fill: var(--cool-b);
	}
	.bracket path {
		fill: none;
		stroke: var(--cool-mid);
		stroke-width: 2;
	}
	.bracket path.flash {
		stroke: var(--cool-b);
	}
	.arc {
		fill: none;
		stroke-width: 1.5;
		shape-rendering: geometricPrecision;
	}
	.caret {
		fill: var(--warm-a);
		shape-rendering: geometricPrecision;
	}
	.stem {
		stroke: var(--warm-a);
		stroke-width: 1;
	}
	.seed {
		position: absolute;
		box-sizing: border-box;
		display: grid;
		place-items: center;
		transform: translate(-50%, -50%);
		border: 1px solid color-mix(in srgb, var(--cool-a) 55%, transparent);
		background: color-mix(in srgb, var(--bg) 70%, transparent);
		color: var(--cool-a);
		font-family: var(--pixel);
		line-height: 1;
		overflow: hidden;
	}
	.spark {
		position: absolute;
		width: 6px;
		height: 6px;
		background: var(--spark);
		box-shadow: 0 0 10px var(--spark);
	}
	.label,
	.where {
		position: absolute;
		transform: translate(-50%, -50%);
		font-family: var(--pixel);
		font-size: 15px;
		line-height: 1;
		white-space: nowrap;
	}
	.label {
		color: var(--dim);
		transition: opacity 200ms var(--ease-out);
	}
	@media (prefers-reduced-motion: reduce) {
		.label {
			transition: none;
		}
	}
	.where {
		color: var(--warm-a);
		font-size: 17px;
	}
</style>

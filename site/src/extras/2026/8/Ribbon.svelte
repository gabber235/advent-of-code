<script lang="ts">
	import { Redact, arc, easeIn, easeInOut, easeOut, flareFilter, glowColor, glowLevel, lerp, within } from '#lib/replay/index.js';
	import { ActorTitle, TITLE, keepIn, wave, type ActorView } from '#lib/replay/stage/index.js';
	import { cardLayout } from './card';
	import { copyMove, grouped, lettersAt, passAt, seedSize, type Hop } from './model';
	import { BELOW, ribbonGeometry, reachAt } from './ribbon';
	import { pointerAt, pointerLegs } from './trail';
	import { carrier } from './carry';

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
	const hopT = $derived(view.prev.index < view.now.index - 1 && view.ms >= 300 ? within(t, 0.2, 0.8) : t);
	/**
	 * Every leg leaves at rest and lands at rest, skimmed or slow: a skimmed leg at an even speed set off
	 * at full speed from a standing pointer and leapt in its first frame (its lift most of all).
	 */
	const legEase = easeInOut;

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
	/** The tallest an arc may rise: its peak stays under the title band, so the title never sits on an arc. */
	const lift = $derived(Math.max(10, g.top - 2 - TITLE - 4));
	/**
	 * Part 1's arcs, once part 2 unspools the tape, lie down low (a third of their height) as they
	 * squeeze toward the seed, so the new letter's arcs and the pointer near the seed stay clear of them.
	 */
	const part = $derived(view.now.part ?? 1);
	const shiftAt = $derived(view.steps.findIndex((s) => s.part === 2 && s.line === 37 && 'shift' in s.data));
	const flatten = $derived(shiftAt < 0 || index < shiftAt ? 1 : index === shiftAt ? lerp(1, 0.3, easeInOut(t)) : 0.3);
	function arcPath(from: number, to: number, scale = 1): string {
		const x1 = g.mid(from);
		const x2 = g.mid(to);
		const h = Math.min(lift, 14 + Math.abs(x1 - x2) * 0.45) * scale;
		const y = g.top - 2;
		return `M ${x1} ${y} Q ${(x1 + x2) / 2} ${y - h * 2} ${x2} ${y}`;
	}
	function arcAt(from: number, to: number, k: number) {
		const x1 = g.mid(from);
		const x2 = g.mid(to);
		const h = Math.min(lift, 14 + Math.abs(x1 - x2) * 0.45);
		const y = g.top - 2;
		// The same quadratic curve the arc is drawn with, so the pointer rides exactly on it.
		const u = legEase(k);
		const cx = (x1 + x2) / 2;
		const cy = y - h * 2;
		return { x: (1 - u) * (1 - u) * x1 + 2 * (1 - u) * u * cx + u * u * x2, y: (1 - u) * (1 - u) * y + 2 * (1 - u) * u * cy + u * u * y, u };
	}

	/**
	 * The pointer's way through this move: every leg from where it stood one step (or one merged beat)
	 * ago, each taking an equal share of the move. A merged beat of several hops rides them all in turn.
	 */
	const moving = $derived(t < 1 && view.prev.index >= 0 && view.prev.index < index);
	const legs = $derived(moving ? pointerLegs(view.steps, view.prev.index, index) : []);
	/**
	 * Where each leg starts and ends in the move, as shares of it: by the leg's length on screen, so the
	 * pointer keeps one speed along a chain (a long put down across the tape takes most of a merged
	 * beat, a short hop near the seed a sliver) instead of leaping one leg and crawling the next.
	 */
	const legLengths = $derived(legs.map((l) => Math.max(24, Math.abs(g.mid(l.to) - (l.from === null ? g.mid(l.to) : g.mid(l.from))) + (l.from === null ? lift : 0))));
	/**
	 * A beat the kit joined from whole letters (a put down across the tape and every hop back) is too
	 * long a way to ride in its time without leaping. There the pointer drops the ride, as a merged beat
	 * may: it takes one arc from where it stood to where the beat leaves it, while the beat's hop arcs
	 * draw in one after another behind it, so their result still lands.
	 */
	const direct = $derived(legs.length > 1 && legLengths.reduce((a, b) => a + b, 0) / Math.max(1, view.ms) > 2.5);
	const legSpans = $derived.by(() => {
		const len = legLengths;
		const total = len.reduce((a, b) => a + b, 0) || 1;
		let at = 0;
		return len.map((v) => {
			const span = { start: at / total, end: (at + v) / total };
			at += v;
			return span;
		});
	});
	/** How far along leg `i` the pointer is, 0 to 1. */
	const legK = (i: number) => {
		const s = legSpans[i];
		return s ? within(hopT, s.start, s.end - s.start) : 1;
	};
	/** The hops finished in this move, in order, each paired with its line 22 leg (one to one). */
	const fresh = $derived.by(() => {
		const out = new Map<string, number>();
		if (!legs.length) return out;
		const before = lettersAt(view.steps, view.prev.index);
		const hopLegs = legs.flatMap((leg, i) => (leg.how === 22 ? [i] : []));
		let j = 0;
		letters.forEach((l, li) =>
			l.hops.forEach((h, hi) => {
				if (h.to !== null && before[li]?.hops[hi]?.to == null && j < hopLegs.length) out.set(`${li}:${hi}`, hopLegs[j++]);
			})
		);
		return out;
	});

	/** The hops drawn: every finished hop of every letter (the current one's in warm), each drawn as the pointer rides it. */
	const trails = $derived.by(() => {
		const out: { d: string; tone: 'warm' | 'dim'; draw: number; key: string; old: boolean }[] = [];
		letters.forEach((l, li) => {
			const mine = l === current && tracing;
			l.hops.forEach((h, hi) => {
				if (h.to === null) return;
				const key = `${li}:${hi}`;
				const leg = fresh.get(key);
				out.push({ d: arcPath(h.from, h.to, l.part < part ? flatten : 1), tone: mine ? 'warm' : 'dim', draw: leg === undefined ? 1 : legEase(legK(leg)), key, old: l.part < part });
			});
		});
		return out;
	});
	/** The spots each letter's pointer stood on before it hopped on (left as the pointer sets off). */
	const spots = $derived.by(() => {
		const out: { x: number; tone: 'warm' | 'dim'; key: string }[] = [];
		letters.forEach((l, li) => {
			const mine = l === current && tracing;
			l.hops.forEach((h, hi) => {
				if (h.to === null) return;
				const leg = fresh.get(`${li}:${hi}`);
				if (leg === undefined || legK(leg) > 0.15) out.push({ x: g.mid(h.from), tone: mine ? 'warm' : 'dim', key: `${li}:${hi}` });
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
	/** A re-aim starts from the bracket on screen, even when the last re-aim had not finished. */
	const carryBracket = carrier();
	const bracket = $derived.by(() => {
		const b = bracketPose();
		if (!b) return null;
		const [l, r, wl, wr, close] = carryBracket(index, view.prev.index, t, [b.l, b.r, b.wl, b.wr, b.close]);
		return { l, r, wl, wr, close };
	});
	function bracketPose() {
		if (!copies.now) return null;
		const to = spanOf(copies.now);
		const aiming = copies.moves && t < 1;
		if (!aiming) return { ...to, close: 1 };
		// The bracket leaves at rest and lands softly, in step with the lens.
		const k = easeInOut(within(t, 0, beat ? 0.75 : 0.85));
		if (!copies.was) return { ...to, close: k };
		const from = spanOf(copies.was);
		return { l: lerp(from.l, to.l, k), r: lerp(from.r, to.r, k), wl: lerp(from.wl, to.wl, k), wr: lerp(from.wr, to.wr, k), close: 1 };
	}
	/** The bracket is lit while the code works in its copy; between letters it rests, quieter. */
	const active = $derived(tracing && [11, 12, 13, 21, 22].includes(line));
	const fence = (which: 12 | 13) => (line === which ? glowLevel(t) : 0);

	/** The pointer: where it stands now, riding the hop's arc or dropping in from above. */
	const pointer = $derived(pointerAt(view.steps, index));
	/** The caret always moves on from where it stands on screen, even when a skimmed hop had not finished. */
	const carryCaret = carrier();
	const caret = $derived.by(() => {
		const c = caretPose();
		if (!c) return null;
		const [x, y] = carryCaret(index, view.prev.index, t, [c.x, c.y]);
		return { x, y, value: c.value };
	});
	function caretPose() {
		if (!pointer) return null;
		const rest = { x: g.mid(pointer.to), y: g.top - 3 };
		if (direct && hopT < 1) {
			const a = legs[0].from;
			const from = a !== null ? { x: g.mid(a), y: g.top - 3 } : { x: rest.x, y: Math.max(30, g.top - lift) };
			// An even arc (x and y on one clock), so a skimmed beat's first frame is no leap.
			const k = legEase(hopT);
			const h = Math.min(lift, 14 + Math.abs(rest.x - from.x) * 0.2);
			const p = { x: lerp(from.x, rest.x, k), y: lerp(from.y, rest.y, k) - h * 4 * k * (1 - k) };
			return { ...p, value: k > 0.5 ? pointer.to : (a ?? pointer.to) };
		}
		// The leg the pointer is on now: the first one it has not finished.
		const i = legs.findIndex((_, j) => legK(j) < 1);
		if (i < 0) return { ...rest, value: pointer.to };
		const leg = legs[i];
		const k = legK(i);
		const end = { x: g.mid(leg.to), y: g.top - 3 };
		if (leg.how === 22 && leg.from !== null) {
			const p = arcAt(leg.from, leg.to, k);
			return { x: p.x, y: p.y - 1, value: p.u > 0.5 ? leg.to : leg.from };
		}
		// Put down: lifted off where the last letter landed (or from the head of the tape), it flies to its position.
		const from = leg.from !== null ? { x: g.mid(leg.from), y: g.top - 3 } : { x: end.x, y: Math.max(30, g.top - lift) };
		const h = Math.min(lift, 30 + Math.abs(end.x - from.x) * 0.2);
		const p = arc(from, end, easeInOut(k), h);
		return { ...p, value: k > 0.5 ? leg.to : (leg.from ?? leg.to) };
	}
	const landing = $derived(line === 19 && pointer?.how === 19 ? glowLevel(t) : line === 24 ? 1 : 0);
	/** The seed cell the current letter landed on lights when the code reads it. */
	const read = $derived(line === 24 && current?.landed ? { cell: current.landed, glow: glowLevel(within(t, 0, 0.6)) } : null);

	/**
	 * The scale's decade marks, labelled on one scale (10 to the power, never 1G beside 1T), with room
	 * between their labels: on a narrow tape every other decade, or every third, keeps a label.
	 */
	const ticks = $derived.by(() => {
		const out: { x: number; label: string; edge: number }[] = [];
		let lastLabel = -Infinity;
		for (let e = 1; 10 ** e <= g.max; e++) {
			const v = 10 ** e;
			if (v <= n) continue;
			const x = g.edge(v);
			const label = String(e);
			const shown = x - lastLabel > 30 + label.length * 6;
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
	const pointerLabel = $derived(caret ? grouped(caret.value) : '');
	const short = $derived(g.below < BELOW);
	const labelX = $derived(caret ? keepIn(caret.x, pointerLabel.length * 7.2 + 8, view.size.w) : 0);
</script>

<div class="ribbon">
	<!-- The title inks in once the seed cells have flown down past it, so no cell crosses it. -->
	<ActorTitle name="the string" type="never written" note="log scale" typeShown={view.size.w > 420} noteShown={view.size.w > 300} opacity={within(enterT, 0.55, 0.2)} />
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
				style:opacity={tr.tone === 'warm' ? 0.95 : tr.old ? lerp(0.4, 0.25, 1 - flatten) : 0.4}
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
	<!-- The pointer's number and the scale's labels keep two rows of their own, on a short stage in
	     smaller type, so the number never passes over a label as the pointer flies. -->
	{#each ticks as tk (tk.x + tk.label)}
		{#if tk.label}<span class="label" class:short style:left="{tk.x}px" style:top="{g.top + g.tapeH + g.below - (short ? 6 : 7)}px" style:opacity={tk.edge * tapeDraw}>10<sup>{tk.label}</sup></span>{/if}
	{/each}
	{#if caret}
		<span class="where" class:short style:left="{labelX}px" style:top="{g.top + g.tapeH + (short ? 8 : 14)}px" title={grouped(caret.value)}>{pointerLabel}</span>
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
	.label sup {
		font-size: 0.7em;
		vertical-align: 0.45em;
		line-height: 0;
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
	.label.short {
		font-size: 13px;
	}
	.where.short {
		font-size: 15px;
	}
</style>

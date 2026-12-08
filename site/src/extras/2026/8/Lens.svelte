<script lang="ts">
	import { compact, easeInOut, easeOut, glowLevel, lerp, flareFilter, within } from '#lib/replay/index.js';
	import { ActorTitle, TITLE, type ActorView } from '#lib/replay/stage/index.js';
	import { carrier } from './carry';
	import { copiesAt, copyMove, grouped, type Hop } from './model';

	/**
	 * The copy lens: the copy `stepThatWrote(p)` found, opened up under the ribbon. Its window (the
	 * letters `step` to `2 * step - 1`, violet) sits over its tail (the letters that copy wrote, ice), the
	 * two rows always the same width, joined by crossed mirror strands: the tail's first letter is the
	 * window's last. On each hop the lens re-aims at the new copy (11): the cells slide and re-divide and
	 * the end positions roll. A counter runs along the tail to `p` (21, `offset`), then the strand from
	 * that cell lights up into the window (22), where the letter came from. Past 24 letters a row is one
	 * bar with its ends and the strand at its true share.
	 */
	let { view }: { view: ActorView } = $props();

	const CELLS = 24;
	const index = $derived(view.now.index);
	const step = $derived(view.steps[index]);
	const line = $derived(step?.line ?? 0);
	const t = $derived(view.entering ? 1 : view.t);

	/** A merged beat (a whole hop at once) re-aims in its first half, then counts and lights the strand. */
	const beat = $derived(view.prev.index < index - 1);
	const move = $derived(copyMove(view.steps, view.prev.index, index));
	const copies = $derived({ ...copiesAt(view.steps, index), was: move.was });
	const aiming = $derived(move.moves && t < 1);
	/**
	 * A re-aim leaves the copy at rest and lands softly (ease in and out). The lens rests between re-aims
	 * (the fences, the count and the strand play between them), so a re-aim that set off at full speed,
	 * skimmed or slow, would leap in its first frame. It lands by 85% of its step, so the step's last
	 * frame (drawn a frame before the step ends) already shows it landed and nothing is left to catch up.
	 */
	const k = $derived(!aiming ? 1 : easeInOut(within(t, 0, beat ? 0.75 : 0.85)));
	/** The first copy draws its rows in like a beam; later copies re-aim from the last one. */
	const draw = $derived(aiming && !copies.was ? k : copies.now ? 1 : 0);

	/** The offset and the strand of the hop playing: from line 21 until the next aim. */
	function hopOf(at: number, aimed: number) {
		let offset: number | null = null;
		let lit: 'count' | 'strand' | 'rest' | null = null;
		for (let i = at; i >= 0 && i > aimed; i--) {
			const s = view.steps[i];
			if (s.line === 21 && typeof s.data.offset === 'number') {
				offset = s.data.offset;
				lit ??= i === index ? 'count' : 'rest';
				break;
			}
			if (s.line === 22) lit = i === index ? 'strand' : 'rest';
			else if (lit === null) lit = 'rest';
		}
		return offset === null ? null : { offset, lit };
	}
	const hop = $derived(hopOf(index, copies.at));
	/** While the lens re-aims, the last hop's lit strand and marker let go (fade) instead of vanishing. */
	const letGo = $derived.by(() => {
		if (!aiming || !copies.was || view.prev.index < 0) return null;
		const h = hopOf(view.prev.index, copiesAt(view.steps, view.prev.index).at);
		if (!h) return null;
		const f = share(h.offset, copies.was.step);
		return { from: left + f * width, to: left + (1 - f) * width, o: 1 - within(t, 0, 0.35) };
	});

	const bodyH = $derived(view.size.h - TITLE);
	/**
	 * A short lens (a phone's band) has no room for end labels above the window and below the tail and a
	 * gap for the strands between: there the end positions stand beside their rows, left and right, and
	 * the rows keep the strands' gap between them. The riding count is left out there (the watch shows
	 * `offset`); the marker still runs along the tail.
	 */
	const side = $derived(bodyH < 60);
	const label = $derived(Math.max(11, Math.min(15, bodyH * 0.14)));
	const pad = $derived(side ? 34 : view.size.w < 420 ? 12 : 64);
	const left = $derived(pad);
	const width = $derived(Math.max(40, view.size.w - 2 * pad));
	const rowH = $derived(Math.max(10, Math.min(18, bodyH * 0.17)));
	const winY = $derived(side ? TITLE + 2 : TITLE + label + 4);
	const tailY = $derived(side ? view.size.h - 6 - rowH : view.size.h - label - 4 - rowH);
	const name = $derived(view.size.w >= 420);

	/** How many cells a row of `n` letters shows (bars past `CELLS`), as a share for each divider. */
	const cellsOf = (h: Hop | null) => (h ? Math.min(h.step, CELLS + 1) : 1);
	const carryDividers = carrier();
	const dividers = $derived.by(() => {
		const now = copies.now;
		if (!now) return [];
		const a = aiming && copies.was ? cellsOf(copies.was) : cellsOf(now);
		const b = cellsOf(now);
		const m = Math.max(a, b);
		const pose: number[] = [];
		// Each divider glides from its place in the old row to its place in the new one. One the new row
		// does not have (fewer cells, or a bar) folds into the row's end as it fades; one only the new
		// row has unfolds from there as it fades in, so crossing the 24 cell line folds the cells into
		// the bar (or out of it) over the slide, never a cut.
		for (let i = 1; i < m; i++) {
			const fa = Math.min(1, i / a);
			const fb = Math.min(1, i / b);
			const oa = a > CELLS || i >= a ? 0 : 1;
			const ob = b > CELLS || i >= b ? 0 : 1;
			pose.push(lerp(fa, fb, k), lerp(oa, ob, k));
		}
		// A re-aim starts from the cells on screen, even when the last re-aim had not finished.
		const shown = carryDividers(index, view.prev.index, t, pose);
		const out: { x: number; o: number }[] = [];
		for (let i = 0; i < shown.length; i += 2) if (shown[i + 1] > 0.02) out.push({ x: left + shown[i] * width, o: shown[i + 1] });
		return out;
	});
	const isBar = (h: Hop | null) => !!h && h.step > CELLS;
	const bar = $derived(isBar(copies.now) || (aiming && isBar(copies.was)));
	/** The bar's `· · ·` fades in or out over the slide when the re-aim crosses the 24 cell line. */
	const dotsO = $derived(aiming && copies.was ? lerp(isBar(copies.was) ? 1 : 0, isBar(copies.now) ? 1 : 0, k) : isBar(copies.now) ? 1 : 0);

	/** A position rolling between the old copy's and the new one's, in log space so big jumps read. */
	const roll = (a: number, b: number) => (k >= 1 || a === b ? b : Math.round(10 ** lerp(Math.log10(Math.max(1, a)), Math.log10(Math.max(1, b)), k)));
	const ends = $derived.by(() => {
		const now = copies.now;
		if (!now) return null;
		const was = aiming && copies.was ? copies.was : now;
		return {
			wl: roll(was.step, now.step),
			wr: roll(2 * was.step - 1, 2 * now.step - 1),
			tl: roll(was.la + 1, now.la + 1),
			tr: roll(was.lb, now.lb)
		};
	});
	const fmt = (v: number) => (grouped(v).length * label * 0.4 <= (side ? pad - 6 : Math.max(48, width / 2 - 30)) ? grouped(v) : compact(v));

	/** Where the strand from tail letter `o` (1 based) lands: the `o`th window letter from the right. */
	const share = (o: number, n: number) => (n > CELLS ? (o - 0.5) / n : (o - 0.5) / n);
	/** A copy's mirror strands, as shares of the row: one per cell, or seven evenly spread on a bar. */
	const strandsOf = (h: Hop) => {
		const n = h.step;
		const count = n > CELLS ? 7 : n;
		return Array.from({ length: count }, (_, i) => (n > CELLS ? (i + 0.5) / count : share(i + 1, n)));
	};
	/**
	 * The strands glide with the rows on a re-aim, like the dividers: each from its place in the old copy
	 * to its place in the new one; one only the old copy has folds into the new copy's last strand as it
	 * fades, one only the new copy unfolds out of the old copy's last strand. The move starts from the
	 * strands on screen, even when the last re-aim had not finished.
	 */
	const carryStrands = carrier();
	const strands = $derived.by(() => {
		const now = copies.now;
		if (!now) return [];
		const b = strandsOf(now);
		const a = aiming && copies.was ? strandsOf(copies.was) : b;
		const pose: number[] = [];
		for (let i = 0; i < Math.max(a.length, b.length); i++) pose.push(lerp(a[i] ?? a.at(-1)!, b[i] ?? b.at(-1)!, k), lerp(i < a.length ? 1 : 0, i < b.length ? 1 : 0, k));
		const shown = carryStrands(index, view.prev.index, t, pose);
		const out: { from: number; to: number; o: number }[] = [];
		for (let i = 0; i < shown.length; i += 2) {
			const [f, o] = [shown[i], shown[i + 1]];
			if (o > 0.02) out.push({ from: left + f * width, to: left + (1 - f) * width, o });
		}
		return out;
	});
	const counter = $derived.by(() => {
		if (!hop || !copies.now) return null;
		const n = copies.now.step;
		const target = left + share(hop.offset, n) * width;
		const start = left + share(1, n) * width;
		// Skimmed (a few frames), the marker runs at an even speed; slow, it eases in and out.
		const run = hop.lit === 'count' ? (view.ms < 300 ? t : easeInOut(within(t, 0, 0.85))) : 1;
		const value = hop.lit === 'count' ? Math.max(1, Math.round(lerp(1, hop.offset, run))) : hop.offset;
		// In a merged hop the marker comes down on its cell once the lens has re-aimed.
		const o = beat && move.moves ? within(t, 0.6, 0.15) : 1;
		return { x: lerp(start, target, run), value, cell: n > CELLS ? 3 : width / n, o };
	});
	const strand = $derived.by(() => {
		if (!hop || !copies.now || hop.lit === 'count') return null;
		const f = share(hop.offset, copies.now.step);
		const grow = hop.lit === 'strand' ? easeInOut(beat ? within(t, 0.5, 0.35) : within(t, 0, 0.7)) : 1;
		const flare = hop.lit === 'strand' ? glowLevel(beat ? within(t, 0.8, 0.2) : within(t, 0.6, 0.4)) : 1;
		return { from: left + f * width, to: left + (1 - f) * width, grow, flare };
	});
	const opening = $derived(view.entering ? easeOut(within(view.t, 0, 0.8)) : 1);
	const fade = $derived(view.leaving ? 1 - within(view.t, 0, 0.6) : 1);
</script>

<div class="lens" style:opacity={fade}>
	<span class="frame" style:transform="scaleY({opening})"></span>
	<ActorTitle name="stepThatWrote(p)" note={copies.now ? `step ${grouped(copies.now.step)}` : undefined} typeShown={false} noteShown={view.size.w > 260} opacity={opening} />
	{#if copies.now && ends}
		<svg class="art" width={view.size.w} height={view.size.h} aria-hidden="true">
			<g style:transform="scaleX({draw})" style:transform-origin="{left}px 0">
				<rect class="row win" x={left} y={winY} {width} height={rowH} />
				<rect class="row tail" x={left} y={tailY} {width} height={rowH} />
				{#each dividers as d, i (i)}
					<line class="div win" x1={d.x} x2={d.x} y1={winY} y2={winY + rowH} style:opacity={d.o} />
					<line class="div tail" x1={d.x} x2={d.x} y1={tailY} y2={tailY + rowH} style:opacity={d.o} />
				{/each}
				{#each strands as s, i (i)}
					<line class="strand" x1={s.from} y1={tailY - 1} x2={s.to} y2={winY + rowH + 1} style:opacity={0.3 * s.o} />
				{/each}
				{#if letGo && letGo.o > 0}
					<line class="lit" x1={letGo.from} y1={tailY - 1} x2={letGo.to} y2={winY + rowH + 1} style:opacity={letGo.o} />
					<rect class="count ghost" x={letGo.from - 3} y={tailY} width="6" height={rowH} style:opacity={letGo.o} />
				{/if}
				{#if strand}
					<line
						class="lit"
						x1={strand.from}
						y1={tailY - 1}
						x2={lerp(strand.from, strand.to, strand.grow)}
						y2={lerp(tailY - 1, winY + rowH + 1, strand.grow)}
						style:filter={flareFilter(strand.flare)}
					/>
					<!-- The window letter the strand lands on: a new mark for each hop, lit as the strand arrives. -->
					{#key strand.to}
						<rect class="hit" x={strand.to - Math.max(3, (counter?.cell ?? 6) / 2)} y={winY} width={Math.max(6, counter?.cell ?? 6)} height={rowH} style:opacity={within(strand.grow, 0.8, 0.2)} style:filter={flareFilter(strand.flare)} />
					{/key}
				{/if}
				{#if counter}
					<rect class="count" x={counter.x - Math.max(3, counter.cell / 2)} y={tailY} width={Math.max(6, counter.cell)} height={rowH} style:opacity={counter.o} />
				{/if}
			</g>
		</svg>
		{#if bar}
			<span class="dots win" style:left="{left + width / 2}px" style:top="{winY + rowH / 2}px" style:font-size="{rowH}px" style:opacity={dotsO * draw}>· · ·</span>
			<span class="dots tail" style:left="{left + width / 2}px" style:top="{tailY + rowH / 2}px" style:font-size="{rowH}px" style:opacity={dotsO * draw}>· · ·</span>
		{/if}
		<div class="labels" style:opacity={draw} style:font-size="{label}px">
			{#if side}
				<span class="end win r" style:left="{left - 4}px" style:top="{winY + rowH / 2}px">{fmt(ends.wl)}</span>
				<span class="end win" style:left="{left + width + 4}px" style:top="{winY + rowH / 2}px">{fmt(ends.wr)}</span>
				<span class="end tail r" style:left="{left - 4}px" style:top="{tailY + rowH / 2}px">{fmt(ends.tl)}</span>
				<span class="end tail" style:left="{left + width + 4}px" style:top="{tailY + rowH / 2}px">{fmt(ends.tr)}</span>
			{:else}
				<span class="end win" style:left="{left}px" style:top="{winY - label / 2 - 2}px">{fmt(ends.wl)}</span>
				<span class="end win r" style:left="{left + width}px" style:top="{winY - label / 2 - 2}px">{fmt(ends.wr)}</span>
				<span class="end tail" style:left="{left}px" style:top="{tailY + rowH + label / 2 + 2}px">{fmt(ends.tl)}</span>
				<span class="end tail r" style:left="{left + width}px" style:top="{tailY + rowH + label / 2 + 2}px">{fmt(ends.tr)}</span>
			{/if}
			{#if name}
				<span class="name win" style:left="{left - 8}px" style:top="{winY + rowH / 2}px">window</span>
				<span class="name tail" style:left="{left - 8}px" style:top="{tailY + rowH / 2}px">tail</span>
			{/if}
			{#if counter && !side}
				<!-- The count rides under the tail with its marker, kept clear of the tail's end positions. -->
				{@const text = grouped(counter.value)}
				{@const half = (text.length * label * 0.4) / 2 + 4}
				{@const lo = left + fmt(ends.tl).length * label * 0.4 + 6 + half}
				{@const hi = left + width - fmt(ends.tr).length * label * 0.4 - 6 - half}
				<span class="offset" style:left="{lo > hi ? left + width / 2 : Math.min(hi, Math.max(lo, counter.x))}px" style:top="{tailY + rowH + label / 2 + 2}px">{text}</span>
			{/if}
		</div>
	{/if}
</div>

<style>
	.lens {
		position: absolute;
		inset: 0;
	}
	.frame {
		position: absolute;
		inset: 0;
		border: 1px solid var(--line);
		background: color-mix(in srgb, var(--bg) 45%, transparent);
		transform-origin: 50% 0;
	}
	.art {
		position: absolute;
		inset: 0;
		overflow: visible;
		shape-rendering: crispEdges;
	}
	.row {
		stroke-width: 1;
	}
	.row.win {
		fill: color-mix(in srgb, var(--violet-a) 18%, transparent);
		stroke: var(--violet-a);
	}
	.row.tail {
		fill: color-mix(in srgb, var(--cool-b) 14%, transparent);
		stroke: var(--cool-b);
	}
	.div.win {
		stroke: color-mix(in srgb, var(--violet-a) 60%, transparent);
	}
	.div.tail {
		stroke: color-mix(in srgb, var(--cool-b) 60%, transparent);
	}
	.strand {
		stroke: var(--violet-a);
		stroke-width: 1;
		opacity: 0.3;
		shape-rendering: geometricPrecision;
	}
	.lit {
		stroke: var(--warm-a);
		stroke-width: 2;
		shape-rendering: geometricPrecision;
	}
	.hit {
		fill: color-mix(in srgb, var(--warm-a) 45%, transparent);
		stroke: var(--warm-a);
	}
	.count {
		fill: color-mix(in srgb, var(--warm-a) 30%, transparent);
		stroke: var(--warm-a);
	}
	.labels {
		position: absolute;
		inset: 0;
		font-family: var(--pixel);
		line-height: 1;
	}
	.end,
	.name,
	.offset,
	.dots {
		position: absolute;
		white-space: nowrap;
		transform: translate(0, -50%);
	}
	.end.r {
		transform: translate(-100%, -50%);
	}
	.end.win,
	.name.win,
	.dots.win {
		color: var(--violet-b);
	}
	.end.tail,
	.name.tail,
	.dots.tail {
		color: var(--cool-b);
	}
	.name {
		transform: translate(-100%, -50%);
		font-family: var(--mono);
		font-size: 11px;
		line-height: 1.3;
	}
	.dots {
		transform: translate(-50%, -50%);
		font-family: var(--pixel);
		line-height: 1;
		padding: 0 6px;
		background: var(--bg);
	}
	.offset {
		transform: translate(-50%, -50%);
		color: var(--warm-a);
		padding: 0 4px;
		background: color-mix(in srgb, var(--bg) 90%, transparent);
	}
</style>

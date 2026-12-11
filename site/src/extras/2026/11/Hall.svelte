<script lang="ts">
	import { Redact, compact, cubicInOut, easeOut, glowLevel, lerp, shutOff, within } from '#lib/replay/index.js';
	import { ActorTitle, Tag, TITLE, type ActorView } from '#lib/replay/stage/index.js';
	import { axisOf, halls, type Block, type Hall, type Piece } from './model';

	/**
	 * `hall`, the warehouse as one endless number line: bay labels along it, linear inside the lamp's
	 * pool and fading into log tails at both ends. The current printout row's fixtures stand on it: a
	 * gate post at its threshold with its working side tinted, and a slide arrow or a mirror at `v / 2`.
	 *
	 * Part 1: the needle (`acc`) starts on pi's item number, meets each gate (an open one swings aside, a
	 * shut one stops it), slides along the arrow or swings over the mirror on an arc, the way a reading
	 * flips in a glass. Part 2: the band rolls out to a hundred quadrillion shelves each way; each segment
	 * lifts off the skyline into the air, the gate cuts it with a flare, the working piece slides or turns
	 * over the mirror (narrowing to nothing at it and opening out reversed); `flatten` drops each piece's
	 * `+count` and `-count` ticks onto the change rail and sweeps along it, raising each new block to its
	 * count's height (`log2`, a storey per doubling; one height on the developer's input, where only the
	 * colour marks a deep stack). At the end a needle drops on 2026 and the stack it hits lights up.
	 *
	 * Every move is timed by `view.t` from the hall before the step (`view.prev`) to the hall after it,
	 * moving in value space and drawn through the axis, which itself glides like a camera between the two.
	 */
	let { view }: { view: ActorView } = $props();

	const all = $derived(halls(view.steps, view.mine));
	const now = $derived(all[view.now.index] ?? all[0]);
	const was = $derived(view.prev.index >= 0 ? (all[view.prev.index] ?? now) : now);
	const t = $derived(view.t);
	const e = $derived(cubicInOut(t));

	const W = $derived(view.size.w);
	const H = $derived(view.size.h);
	const X0 = $derived(view.mine ? 12 : 30);
	const X1 = $derived(W - 12);
	const LABEL_Y = $derived(H - 5);
	const RAIL = $derived(H - 42);
	const AXIS = $derived(H - 58);
	const TOP = TITLE + 18;
	/** Storey height of the skyline; the air's lanes stand over its tallest stack. */
	const STOREYS = 7;
	const sh = $derived(Math.max(3, Math.min(16, ((AXIS - TOP) * 0.42) / STOREYS)));
	/** The height labels every storey where they have room, else every other one. */
	const labelEvery = $derived(Math.ceil(17 / sh));
	const SKY = $derived(AXIS - STOREYS * sh - 8);
	const lanesUsed = $derived(Math.max(1, ...now.air.map((q) => q.lane + 1), ...was.air.map((q) => q.lane + 1)));
	const LH = $derived(Math.max(2, Math.min(6, (SKY - TOP - 30) / lanesUsed - 2)));
	const laneY = (lane: number) => SKY - lane * (LH + 2) - LH / 2;

	const axNow = $derived(axisOf(now, X0, X1));
	const axWas = $derived(axisOf(was, X0, X1));
	/**
	 * The camera between the two steps: its window's edges glide in value space at the pace of the move,
	 * so a thing moving on this step (framed where it starts and where it lands) stays inside the window
	 * instead of falling into a tail of the old axis. Only the step that opens the hall (a new domain)
	 * blends the two axes.
	 */
	const axMid = $derived.by(() => {
		if (was.domain[0] !== now.domain[0] || was.domain[1] !== now.domain[1] || was.share !== now.share) return null;
		const [a0, a1] = was.focus;
		const [b0, b1] = now.focus;
		if (a0 === b0 && a1 === b1) return axNow;
		return axisOf({ ...now, focus: [lerp(a0, b0, e), lerp(a1, b1, e)] }, X0, X1);
	});
	/** A value's x, gliding with the camera from the axis before the step to the one after it. */
	const x = (v: number) => (axMid ? axMid.at(v) : lerp(axWas.at(v), axNow.at(v), e));
	const clampX = (p: number) => Math.max(X0 - 2, Math.min(X1 + 2, p));

	/** The bay labels: round values in the pool, the domain's ends, and decades in the tails, kept apart. */
	const ticksOf = (h: Hall, ax: ReturnType<typeof axisOf>): number[] => {
		const [d0, d1] = h.domain;
		const inner = Math.max(2, Math.floor((X1 - X0) * 0.8 / 80));
		let vals: number[];
		if (h.share > 0.4) {
			vals = [0];
			const top = Math.floor(Math.log10(d1));
			const step = Math.max(1, Math.ceil(top / Math.max(1, Math.floor((X1 - X0) / 2 / 60))));
			for (let k = step; k <= top; k += step) vals.push(10 ** k, -(10 ** k));
		} else vals = ax.ticks(inner);
		vals = [...new Set([d0, ...vals, d1])].sort((a, b) => a - b);
		const out: number[] = [];
		let last = -Infinity;
		for (const v of vals) {
			const p = ax.at(v);
			if (p - last >= 44 || v === d1) {
				if (v === d1 && p - last < 44) out.pop();
				out.push(v);
				last = p;
			}
		}
		return out;
	};
	const label = (v: number) => (Math.abs(v) >= 1e4 ? compact(v) : String(Math.round(v * 10) / 10));
	const ticks = $derived.by(() => {
		const a = ticksOf(now, axNow);
		const b = ticksOf(was, axWas);
		const out = new Map<number, number>();
		for (const v of b) out.set(v, 1 - e);
		for (const v of a) out.set(v, out.has(v) ? 1 : e);
		// While the camera glides, an old label and a new one can pass each other: the fainter fades out
		// as it nears the stronger, so two labels never sit on top of each other.
		const kept: { v: number; o: number; p: number }[] = [];
		for (const [v, o] of [...out].sort((m, n) => n[1] - m[1])) {
			const p = Math.max(X0 + 10, Math.min(X1 - 10, x(v)));
			const gap = Math.min(Infinity, ...kept.filter((k) => k.o > 0).map((k) => Math.abs(k.p - p)));
			kept.push({ v, p, o: o * Math.max(0, Math.min(1, (gap - 30) / 14)) });
		}
		return kept.map(({ v, o }) => ({ v, o }));
	});

	// ---- Fixtures ----
	const row = $derived(now.row);
	/** The fixtures of the row before switch off as the new row's drop in. */
	const leavingRow = $derived(was.row && was.row !== now.row && (now.pass !== was.pass || !now.row) ? was.row : null);
	const drop = $derived(now.ev === 'pointer' && now.pass !== was.pass ? easeOut(within(t, 0.3, 0.7)) : 1);
	const off = $derived(shutOff(leavingRow ? within(t, 0, 0.4) : 0));
	/** The gate: open swings it aside like a boom, shut flashes it rose and it stays shut for the pass. */
	const swing = $derived.by(() => {
		if (now.part !== 1 || now.check === null || !row?.if) return 0;
		const k = now.ev === 'check' && was.check === null ? t : 1;
		return now.check ? -78 * easeOut(k) : 0;
	});
	const shut = $derived(now.part === 1 && now.check === false && !!row?.if);
	const shutFlash = $derived(shut && now.ev === 'check' ? glowLevel(t) : 1);

	// ---- Part 1: the needle ----
	const NEEDLE = $derived(Math.min(170, (AXIS - TOP) * 0.6));
	const needle = $derived.by(() => {
		if (now.part !== 1 && !(was.part === 1)) return null;
		const fromV = now.part === 1 ? now.from : was.acc;
		const toV = now.part === 1 ? now.acc : was.acc;
		let px = x(toV);
		let lift = 0;
		if (now.ev === 'slide') px = x(lerp(fromV, toV, e));
		else if (now.ev === 'flip' && row?.mirror !== undefined) {
			px = turn(fromV, row.mirror, e);
			lift = Math.sin(Math.PI * e) * NEEDLE * 0.3;
		}
		// A shut gate: the needle leans in, bumps the post and comes back.
		if (now.ev === 'check' && shut && row?.gate !== undefined) px += Math.sign(axNow.at(row.gate) - px) * 7 * Math.sin(Math.PI * within(t, 0, 0.6));
		const leaving = now.part === 2;
		return { x: px, lift, off: shutOff(leaving && now.ev === 'parse' ? t : leaving ? 1 : 0), v: toV };
	});

	// ---- Part 2 ----
	/** A stack's storeys: one per doubling of its count; on the developer's input every stack stands four storeys, whatever its count. */
	const storeys = (b: { count: number }) => (view.mine ? 4 : 1 + Math.floor(Math.log2(Math.max(1, b.count))));
	const opened = $derived(now.part === 2 && now.opened);
	/**
	 * The tails' decade marks, 10, 100, 1000 ... out to the hall's ends, once part 2 opens the hall. On the
	 * step that opens it they roll out from the lamp's pool to both ends one after another, like a tape
	 * measure paying out, and stay.
	 */
	const decades = $derived.by(() => {
		if (!opened) return [];
		const [f0, f1] = now.focus;
		const top = Math.floor(Math.log10(now.domain[1]));
		const left: number[] = [];
		const right: number[] = [];
		for (let k = 1; k <= top; k++) {
			const v = 10 ** k;
			if (v > f1) right.push(v);
			if (-v < f0) left.push(-v);
		}
		const n = Math.max(left.length, right.length, 1);
		const rolling = now.ev === 'open';
		const mark = (v: number, i: number) => ({ v, x: x(v), k: rolling ? easeOut(within(t, 0.1 + (0.7 * i) / n, 0.2)) : 1 });
		return [...left.map(mark), ...right.map(mark)];
	});
	/** The band draws in under the beam, left to right. */
	const beam = $derived(now.ev === 'band' ? X0 + (X1 - X0) * easeOut(t) : X1 + 4);
	/** Where a piece starts this step: where it was, or its parent, or the block it lifted from. */
	function startOf(q: Piece): { from: number; to: number; y: number } {
		const old = was.air.find((p) => p.key === q.key);
		if (old) return { from: old.from, to: old.to, y: laneY(old.lane) };
		const parent = was.air.find((p) => q.key.startsWith(p.key + '.'));
		if (parent) return { from: q.src[0], to: q.src[1], y: laneY(parent.lane) };
		const b = was.skyline.find((k) => k.from <= q.src[1] && q.src[0] <= k.to);
		if (b) return { from: q.src[0], to: q.src[1], y: AXIS - storeys(b) * sh - LH / 2 };
		return { from: q.src[0], to: q.src[1], y: laneY(q.lane) };
	}
	const pieces = $derived.by(() => {
		if (now.part !== 2) return [];
		const m = row?.mirror;
		return now.air.map((q) => {
			const s = startOf(q);
			let xa: number;
			let xb: number;
			let arcLift = 0;
			if (q.how === 'flip' && m !== undefined) {
				// It narrows to nothing at the mirror and opens out reversed on the other side. Shelf `v` spans
				// `v..v + 1` and lands on `value - v`, so its edges turn half a shelf past the mirror at `value / 2`.
				const pa = turn(s.from, m + 0.5, e);
				const pb = turn(s.to + 1, m + 0.5, e);
				xa = clampX(Math.min(pa, pb));
				xb = clampX(Math.max(pa, pb));
				arcLift = Math.sin(Math.PI * e) * 10;
			} else {
				xa = clampX(x(lerp(s.from, q.from, e)));
				xb = clampX(x(lerp(s.to, q.to, e) + 1));
			}
			const y = lerp(s.y, laneY(q.lane), easeOut(t)) - arcLift;
			const tone = q.how ? 'ice' : q.role === 'rest' ? 'dim' : q.role === 'work' ? 'ice' : 'cool';
			return { key: q.key, x: xa, w: Math.max(1.5, xb - xa), y, tone, gone: q.gone ? shutOff(t) : null, count: q.count, lifted: q.role === 'lift' };
		});
	});
	/** On a settle (the developer's input) the pieces of the beat before land into the new skyline. */
	const landing = $derived.by(() => {
		if (now.ev !== 'settle' || !was.air.length) return [];
		return was.air.map((q) => {
			const xa = clampX(x(q.from));
			const xb = clampX(x(q.to + 1));
			return { key: q.key, x: xa, w: Math.max(1.5, xb - xa), y: lerp(laneY(q.lane), AXIS - sh, easeOut(within(t, 0, 0.6))), o: 1 - within(t, 0.5, 0.5) };
		});
	});
	/** The least width a stack the filter keeps is drawn at, so a stack a hairline wide still lights where the needle lands. */
	const HIT_W = 12;
	const blocks = $derived.by(() => {
		if (now.part !== 2 || !opened) return [];
		const old = new Map(was.skyline.map((b) => [b.key, b]));
		// The filter: the kept stack lights storey by storey once the needle lands, and every other block steps down.
		const filtering = now.ev === 'filter';
		const down = now.hits ? (filtering ? within(t, 0.45, 0.4) : 1) : 0;
		const out = now.skyline.map((b) => {
			const o = old.get(b.key);
			const from = o ? lerp(o.from, b.from, e) : b.from;
			const to = o ? lerp(o.to, b.to, e) : b.to;
			const n = storeys(b);
			const grow = o ? 1 : now.ev === 'settle' ? easeOut(within(t, 0.45, 0.55)) : now.ev === 'band' ? 1 : easeOut(t);
			let xa = clampX(x(from));
			let xb = Math.min(beam, clampX(x(to + 1)));
			const hit = now.hits?.includes(b.key) ?? false;
			if (hit && xb - xa < HIT_W) {
				// Widen it about the needle (on the developer's input its ends are coarse bins around 2026 anyway).
				const c = x(2026);
				const k = filtering ? easeOut(within(t, 0.3, 0.3)) : 1;
				xa = lerp(xa, c - HIT_W / 2, k);
				xb = lerp(xb, c + HIT_W / 2, k);
			}
			const lit = hit ? (filtering ? Math.ceil(n * within(t, 0.45, 0.5)) : n) : 0;
			const tone = view.mine ? (b.count > 1 ? 'cool' : 'dim') : 'cool';
			return { key: b.key, x: xa, w: Math.max(1, xb - xa), n, grow, lit, tone, dim: hit ? 1 : 1 - 0.65 * down, hit, built: now.built === b.key, count: b.count };
		});
		// The kept stack is drawn last, over its neighbours.
		return [...out.filter((b) => !b.hit), ...out.filter((b) => b.hit)];
	});
	/** Blocks of the skyline before that no piece carried away and no block took over (a beat over several passes). */
	const sinking = $derived.by(() => {
		// A pass traced in one step lifts every block at once: the blocks fold down into the pieces that rise from them.
		// A settle that is a merged beat over whole passes (no pieces in the air before it) sinks the old skyline as the new one rises.
		if (now.part !== 2 || (now.air.length && now.ev !== 'move') || now.ev === 'skyline' || (now.ev === 'settle' && was.air.length)) return [];
		const keys = new Set(now.skyline.map((b) => b.key));
		return was.skyline.filter((b) => !keys.has(b.key) && now.ev !== 'stretch' && now.ev !== 'rise').map((b) => ({ key: b.key, x: clampX(x(b.from)), w: Math.max(1, clampX(x(b.to + 1)) - clampX(x(b.from))), n: storeys(b), off: shutOff(t) }));
	});
	const railOn = $derived(now.part === 2 && ['hang', 'tickL', 'tickR', 'sweep', 'gap', 'stretch', 'rise'].includes(now.ev));
	const railDraw = $derived(now.ev === 'hang' ? easeOut(t) : 1);
	const railOff = $derived(now.ev === 'skyline' && was.ticks.length ? shutOff(t) : null);
	const ticksOnRail = $derived.by(() => {
		const src = railOff ? was.ticks : now.ticks;
		const old = new Map(was.ticks.map((k) => [k.at, k.sum]));
		// A tick's number shows where it has room beside the one before; a crowded tick keeps its mark only.
		let last = -Infinity;
		return src.map((k) => {
			const fresh = !old.has(k.at) && (now.ev === 'tickL' || now.ev === 'tickR');
			const px = x(k.at);
			const named = px - last >= 34;
			if (named) last = px;
			return { at: k.at, x: px, sum: k.sum, fall: fresh ? easeOut(t) : 1, named };
		});
	});
	/**
	 * A turn over the mirror at `m`, drawn on the screen: the point swings in to the mirror from where it
	 * stood and out from it to where it lands, so a tail far out on the log axis sweeps over the pool
	 * instead of leaping across it in a frame.
	 */
	const turn = (v0: number, m: number, k: number) => {
		const xm = x(m);
		const c = Math.cos(Math.PI * k);
		return c >= 0 ? xm + (x(v0) - xm) * c : xm + (x(2 * m - v0) - xm) * -c;
	};
	/** The sweep cursor steps along the rail on the screen, so a step out of a tail (the band's far end) glides instead of waiting there and snapping. */
	const cursor = $derived(now.cursor !== null ? { x: was.cursor !== null && now.ev === 'sweep' ? lerp(x(was.cursor), x(now.cursor), e) : x(now.cursor), count: now.count } : null);
	/** The filter's needle at 2026, dropping from the top of the hall. */
	const pin = $derived(now.hits ? { x: x(2026), y: lerp(TOP - 10, AXIS, now.ev === 'filter' ? easeOut(within(t, 0, 0.45)) : 1) } : null);
	const startMark = $derived(now.part === 1 || !opened ? x(2026) : null);
	/** The axis draws in by the beam as the hall enters. */
	const draw = $derived(view.entering ? easeOut(within(t, 0, 0.7)) : 1);
	const slideV = $derived(row?.op === '+' ? (row.value ?? null) : null);
	const slideDir = $derived.by(() => {
		if (slideV !== null) return Math.sign(slideV) || 1;
		const q = now.air.find((p) => p.how === 'slide');
		return q ? Math.sign(q.from - q.src[0]) || 1 : 1;
	});
	const arrow = $derived.by(() => {
		if (!row || row.op !== '+') return null;
		if (now.part === 1 && slideV !== null) return { a: x(now.ev === 'pointer' ? now.acc : now.from), b: x((now.ev === 'pointer' ? now.acc : now.from) + slideV) };
		const mid = (X0 + X1) / 2;
		if (slideV !== null && !view.mine) {
			// Centred on the camera as it glides, so the arrow follows it instead of snapping when it re-frames.
			const c = lerp((was.focus[0] + was.focus[1]) / 2, (now.focus[0] + now.focus[1]) / 2, e);
			return { a: x(c - slideV / 2), b: x(c + slideV / 2) };
		}
		return { a: mid - 24 * slideDir, b: mid + 24 * slideDir };
	});
	const title = $derived(now.part === 2 ? 'segments' : 'acc');
	const type = $derived(now.part === 2 ? 'List<Segment>' : 'Long');
	const note = $derived(now.part === 2 && opened ? `${now.skyline.length + now.air.filter((q) => !q.gone).length}` : undefined);
	const yStorey = (k: number) => AXIS - (k + 1) * sh;
</script>

<div class="hall">
	<ActorTitle name={title} {type} typeShown={W > 300} {note} />
	<svg width={W} height={H} viewBox="0 0 {W} {H}" aria-hidden="true">
		<defs>
			<linearGradient id="d11-dark" x1="0" x2="1">
				<stop offset="0" stop-color="var(--bg, #000)" stop-opacity="0.85" />
				<stop offset="0.09" stop-color="var(--bg, #000)" stop-opacity="0" />
				<stop offset="0.91" stop-color="var(--bg, #000)" stop-opacity="0" />
				<stop offset="1" stop-color="var(--bg, #000)" stop-opacity="0.85" />
			</linearGradient>
			<radialGradient id="d11-lamp" cx="0.5" cy="0.1" r="0.75">
				<stop offset="0" stop-color="var(--warm-a)" stop-opacity="0.07" />
				<stop offset="1" stop-color="var(--warm-a)" stop-opacity="0" />
			</radialGradient>
			<clipPath id="d11-draw"><rect x="0" y="0" width={X0 + (X1 - X0) * draw + 12} height={H} /></clipPath>
		</defs>
		<!-- The lamp's pool over the linear stretch. -->
		<rect x={axNow.at(now.focus[0])} y={TOP - 14} width={Math.max(0, axNow.at(now.focus[1]) - axNow.at(now.focus[0]))} height={AXIS - TOP + 14} fill="url(#d11-lamp)" />

		<g clip-path="url(#d11-draw)">
			<!-- The axis and its bays. -->
			<line class="axis" x1={X0} x2={X1} y1={AXIS} y2={AXIS} />
			{#each ticks as k (k.v)}
				{@const p = x(k.v)}
				<g opacity={k.o}>
					<line class="bay" x1={p} x2={p} y1={AXIS} y2={AXIS + 4} />
					<text class="bay-label" x={Math.max(X0 + 10, Math.min(X1 - 10, p))} y={LABEL_Y} text-anchor="middle">{label(k.v)}</text>
				</g>
			{/each}

			<!-- Part 2: the tails' decade marks, paying out to the hall's ends as it opens. -->
			{#each decades as m (m.v)}
				{#if m.k > 0}
					<line class="decade" x1={m.x} x2={m.x} y1={AXIS - 5 * m.k} y2={AXIS + 5 * m.k} opacity={m.k} />
				{/if}
			{/each}

			<!-- Height labels for the skyline (examples only): a storey per doubling. -->
			{#if now.part === 2 && opened && !view.mine}
				{#each [0, 1, 2, 3, 4, 5].filter((k) => k % labelEvery === 0) as k (k)}
					<text class="storey-label" opacity={now.ev === 'open' ? within(t, 0.6, 0.4) : 1} x={X0 - 4} y={yStorey(k) + sh * 0.5 + 3} text-anchor="end">×{2 ** k}</text>
				{/each}
			{/if}

			<!-- The fixtures of the row before, switching off. -->
			{#if leavingRow && off.fade > 0}
				<g transform="translate(0 {AXIS}) scale(1 {off.sy}) translate(0 {-AXIS})" opacity={off.fade}>
					{#if leavingRow.gate !== undefined}<line class="post" x1={x(leavingRow.gate)} x2={x(leavingRow.gate)} y1={TOP} y2={AXIS} />{/if}
					{#if leavingRow.mirror !== undefined}<line class="mirror" x1={x(leavingRow.mirror)} x2={x(leavingRow.mirror)} y1={TOP} y2={AXIS} />{/if}
				</g>
			{/if}

			<!-- The row at work: its gate post, its working side, its mirror or slide arrow. -->
			{#if row}
				<!-- Each row's fixtures are their own elements: they drop in from above as the old ones switch off. -->
				{#key `${now.part}.${now.pass}`}
				<g transform="translate(0 {-(1 - drop) * 24})" opacity={Math.min(1, drop * 1.6)}>
					{#if row.gate !== undefined && row.if}
						{@const gx = x(row.gate)}
						<rect class="side" x={row.if === '<' ? X0 : gx} y={TOP} width={Math.max(0, row.if === '<' ? gx - X0 : X1 - gx)} height={AXIS - TOP} />
						<g transform="rotate({swing} {gx} {AXIS})">
							<line class="post" class:shut x1={gx} x2={gx} y1={TOP} y2={AXIS} style:opacity={shut ? Math.min(1, shutFlash) : 1} />
							<path class="post-cap" class:shut d="M{gx - 4} {TOP} h8" />
						</g>
						{#if !view.mine}
							<text class="fix-label" x={gx} y={TOP - 4} text-anchor="middle">{row.if} {row.than}</text>
						{:else}
							<text class="fix-label" x={gx} y={TOP - 4} text-anchor="middle">{row.if}</text>
						{/if}
					{/if}
					{#if row.mirror !== undefined}
						{@const mx = x(row.mirror)}
						<line class="mirror" x1={mx} x2={mx} y1={TOP + 8} y2={AXIS} />
						<path class="glass" d="M{mx - 7} {TOP + 8} l4 -3 v6 Z M{mx + 7} {TOP + 8} l-4 -3 v6 Z" />
						{#if !view.mine}<text class="fix-label ice" x={mx + 10} y={TOP + 12}>{row.value} - acc</text>{/if}
					{/if}
					{#if arrow}
						{@const ay = TOP + 22}
						<path class="arrow" d="M{arrow.a} {ay} H{arrow.b} M{arrow.b - 5 * Math.sign(arrow.b - arrow.a || 1)} {ay - 4} L{arrow.b} {ay} L{arrow.b - 5 * Math.sign(arrow.b - arrow.a || 1)} {ay + 4}" />
						{#if slideV !== null}<text class="fix-label ice" x={(arrow.a + arrow.b) / 2} y={ay - 6} text-anchor="middle">{slideV >= 0 ? '+' : ''}{slideV}</text>{/if}
					{/if}
				</g>
				{/key}
			{/if}

			<!-- Pi's item number, where the needle starts. -->
			{#if startMark !== null}
				<path class="start" d="M{startMark - 4} {AXIS + 1} l4 6 l4 -6 Z" />
			{/if}

			<!-- Part 2: the skyline, the pieces in the air, the change rail. -->
			{#each sinking as b (b.key)}
				<g transform="translate(0 {AXIS}) scale(1 {b.off.sy}) translate(0 {-AXIS})" opacity={b.off.fade}>
					<rect class="block cool" x={b.x} y={AXIS - b.n * sh} width={b.w} height={b.n * sh} />
				</g>
			{/each}
			{#each blocks as b (b.key)}
				<g opacity={b.dim}>
					{#each { length: b.n } as _, k (k)}
						{@const hgt = (sh - 1) * b.grow}
						<rect class="block tone-{k < b.lit ? 'warm' : b.tone}" class:lit={k < b.lit} class:built={b.built} x={b.x} y={AXIS - (k * sh + 1) * b.grow - hgt} width={b.w} height={Math.max(0, hgt)} />
					{/each}
				</g>
			{/each}
			{#each landing as q (q.key)}
				<rect class="piece tone-ice" x={q.x} y={q.y - LH / 2} width={q.w} height={LH} opacity={q.o} />
			{/each}
			{#each pieces as q (q.key)}
				{#if q.gone}
					<g transform="translate({q.x + q.w / 2} {q.y}) scale({q.gone.sx} {q.gone.sy}) translate({-(q.x + q.w / 2)} {-q.y})" opacity={q.gone.fade}>
						<rect class="piece tone-{q.tone}" x={q.x} y={q.y - LH / 2} width={q.w} height={LH} />
					</g>
				{:else}
					<rect class="piece tone-{q.tone}" x={q.x} y={q.y - LH / 2} width={q.w} height={LH} />
				{/if}
			{/each}
			{#if railOn || railOff}
				<g transform={railOff ? `translate(0 ${RAIL}) scale(1 ${railOff.sy}) translate(0 ${-RAIL})` : undefined} opacity={railOff ? railOff.fade : 1}>
					<line class="rail" x1={X0} x2={X0 + (X1 - X0) * railDraw} y1={RAIL} y2={RAIL} />
					{#each ticksOnRail as k (k.at)}
						<line class="tick" x1={k.x} x2={k.x} y1={lerp(SKY, RAIL - 5, k.fall)} y2={lerp(SKY, RAIL - 5, k.fall) + 10} />
					{/each}
				</g>
			{/if}
			{#if cursor && railOn}
				<line class="cursor" x1={cursor.x} x2={cursor.x} y1={AXIS - STOREYS * sh} y2={RAIL + 6} />
			{/if}
			{#if pin}
				<line class="pin" x1={pin.x} x2={pin.x} y1={TOP - 10} y2={pin.y} />
				<path class="pin-head" d="M{pin.x - 5} {pin.y - 8} L{pin.x} {pin.y} L{pin.x + 5} {pin.y - 8} Z" />
			{/if}

			<!-- Part 1: the needle. -->
			{#if needle && needle.off.fade > 0}
				<g transform="translate({needle.x} {AXIS - needle.lift}) scale({needle.off.sx} {needle.off.sy})" opacity={needle.off.fade}>
					<line class="needle" x1="0" x2="0" y1="0" y2={-NEEDLE} />
					<path class="needle-head" d="M-5 {-NEEDLE} L0 {-NEEDLE + 8} L5 {-NEEDLE} Z" />
				</g>
			{/if}
		</g>
		<!-- The tails fade into the dark. -->
		<rect x={X0 - 4} y={TOP - 14} width={X1 - X0 + 8} height={AXIS - TOP + 20} fill="url(#d11-dark)" pointer-events="none" />
	</svg>

	<!-- Labels over the picture, as tags. -->
	{#if needle && needle.off.fade > 0 && now.part === 1}
		<Tag x={needle.x} y={AXIS - needle.lift - NEEDLE - 12} within={view.size} tone="var(--warm-a)">
			{#if view.mine}<Redact hidden width={4} />{:else}{Math.round(needle.v === now.acc && now.ev === 'slide' ? lerp(now.from, now.acc, e) : needle.v)}{/if}
		</Tag>
	{/if}
	{#if railOn}
		{#each ticksOnRail as k (k.at)}
			{#if k.fall >= 1 && k.named && !view.mine}
				<Tag x={k.x} y={RAIL + 12} look="chip" size={12} tone="var(--violet-a)" within={view.size} opacity={1}>{k.sum > 0 ? '+' : ''}{k.sum}</Tag>
			{/if}
		{/each}
	{/if}
	{#if cursor && railOn && cursor.count !== null && !view.mine}
		<Tag x={cursor.x} y={AXIS - STOREYS * sh - 10} within={view.size} size={13} tone="var(--warm-a)">count {cursor.count}</Tag>
	{/if}
	{#each pieces as q (q.key)}
		{#if q.lifted && !view.mine}
			<Tag x={q.x + q.w / 2} y={q.y - LH - 7} look="chip" size={12} tone="var(--cool-a)" within={view.size}>×{q.count}</Tag>
		{/if}
	{/each}
	{#if pin}
		<Tag x={pin.x} y={TOP - 4} within={view.size} size={13} tone="var(--warm-b)">2026</Tag>
	{/if}
</div>

<style>
	.hall {
		position: absolute;
		inset: 0;
	}
	svg {
		position: absolute;
		inset: 0;
		overflow: visible;
	}
	.axis {
		stroke: var(--dim);
		stroke-width: 1.5;
	}
	.bay {
		stroke: var(--dim);
	}
	.decade {
		stroke: var(--cool-mid);
		stroke-width: 1.5;
	}
	.bay-label,
	.storey-label {
		fill: var(--dim);
		font-family: var(--pixel);
		font-size: 13px;
	}
	.fix-label {
		fill: var(--cool-mid);
		font-family: var(--pixel);
		font-size: 14px;
	}
	.fix-label.ice {
		fill: var(--cool-b);
	}
	.side {
		fill: var(--cool-mid);
		opacity: 0.07;
	}
	.post,
	.post-cap {
		stroke: var(--cool-mid);
		stroke-width: 2;
		transition: stroke 220ms var(--ease-out);
	}
	.post.shut,
	.post-cap.shut {
		stroke: var(--red-b);
	}
	.mirror {
		stroke: var(--cool-b);
		stroke-width: 1.5;
		stroke-dasharray: 4 3;
	}
	.glass {
		fill: var(--cool-b);
	}
	.arrow {
		fill: none;
		stroke: var(--cool-b);
		stroke-width: 1.5;
	}
	.start {
		fill: var(--warm-b);
	}
	.needle {
		stroke: var(--warm-a);
		stroke-width: 2;
	}
	.needle-head {
		fill: var(--warm-a);
	}
	.block {
		fill: currentColor;
		opacity: 0.55;
		transition: opacity 220ms var(--ease-out);
	}
	.block.built {
		opacity: 0.9;
	}
	.block.lit {
		opacity: 1;
	}
	.tone-cool {
		color: var(--cool-a);
	}
	.tone-dim {
		color: var(--dim);
	}
	.tone-ice {
		color: var(--cool-b);
	}
	.tone-warm {
		color: var(--warm-a);
	}
	.piece {
		fill: currentColor;
	}
	.rail {
		stroke: var(--line);
		stroke-width: 1.5;
	}
	.tick {
		stroke: var(--violet-a);
		stroke-width: 2;
	}
	.cursor {
		stroke: var(--warm-a);
		stroke-width: 1.5;
		stroke-dasharray: 3 2;
	}
	.pin {
		stroke: var(--warm-b);
		stroke-width: 2;
	}
	.pin-head {
		fill: var(--warm-b);
	}
	@media (prefers-reduced-motion: reduce) {
		.post,
		.block {
			transition: none;
		}
	}
</style>

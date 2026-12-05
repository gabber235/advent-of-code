<script lang="ts">
	import { Redact, easeIn, easeInOut, easeOut, flareFilter, glowLevel, redactWidth } from '#lib/replay/index.js';
	import { wave, type ActorView } from '#lib/replay/stage/index.js';
	import { Transit } from '#lib/replay/space/transit.svelte.js';
	import { inkOf, toneOf, type Bar } from './colors';
	import {
		along,
		barcodeLengths,
		carry,
		containerAt,
		flash,
		containerCount,
		deckAt,
		folds,
		inView,
		LABEL,
		lerp,
		reelAt,
		ribbonCols,
		ribbonLength,
		scrollFor,
		SNIP,
		stampAt,
		textLayout,
		within,
		type Deck,
		type Folds,
		type Point
	} from './deck';

	/**
	 * The port's old printer, learning a barcode. The barcode is fed in as fanfold paper, creased every
	 * `size` bars, so the folds stack into rows and each column of bars sits under one ink cartridge of
	 * `pattern`. The carriage walks the folds bar by bar like a dot matrix head: it steps down a fold
	 * (`chunked`), moves over each bar (`withIndex`), hops a scoured one, lights the column up to its
	 * cartridge, and either fills an empty cartridge with the bar's ink (rising up the column), clicks
	 * on the same ink, or jams on a different one: a crunch, a spark, the paper buckling, the cartridges
	 * draining; the carriage lifts off and the paper refolds one bar wider. `return size` sends the
	 * carriage off the last fold and feeds out blank paper; the blade cuts it, the piece drops, and the
	 * cartridges gather and stamp a tag with the size on it.
	 *
	 * On the developer's input the bars are one neutral tone and filled cartridges hidden; part 2 there
	 * is a reel: the whole strip as one band on a log scale from 0 to 100%, each attempt running the
	 * carriage as far as it got before it jammed and rewinding, until one runs to the end.
	 */
	let { view }: { view: ActorView } = $props();

	const N = $derived(deckAt(view.steps, view.now.index));
	const P = $derived(deckAt(view.steps, view.prev.index));
	const moving = $derived(view.now.index === view.prev.index + 1 && view.t < 1);
	const t = $derived(view.t);
	const w = $derived(view.size.w);
	const h = $derived(view.size.h);
	const reel = $derived(view.mine && N.part === 2);

	/** Part 2's whole ribbon, so its layout keeps its shape while it is mapped. */
	const total = $derived(N.part === 2 ? ribbonLength(view.steps) : N.strip.length);
	const layoutSize = (d: Deck) => (d.size > 0 ? d.size : ribbonCols(total, w, h));
	const F = $derived(folds(total, layoutSize(N), w, h));
	const FP = $derived(folds(N.part === P.part ? (P.part === 2 ? total : P.strip.length) : 0, layoutSize(P), w, h));

	/** The row the carriage keeps in view: its fold, or the last fold once the strip is done. */
	const rowOf = (d: Deck, f: Folds) => (d.snipped ? f.rows - 1 : Math.max(0, d.fold));
	const scrollN = $derived(scrollFor(F, rowOf(N, F)));
	const scrollP = $derived(scrollFor(FP, rowOf(P, FP)));
	const sameFold = $derived(N.size === P.size && N.part === P.part && N.size > 0);
	/**
	 * The line feed that scrolls the stack runs on its own clock, keyed on the scroll itself: a familiar
	 * line feed step can pass in a frame or two, too short for the paper to feed within it, so the paper
	 * feeds across the steps that follow. A refold (a new size) lays the stack out anew and does not feed.
	 */
	const feed = new Transit(
		() => `${N.part}:${N.size}:${scrollN}`,
		// Shorter than the quickest fold at full pace (a scoured bar, about 100 ms), so one feed always
		// ends before the next starts and never snaps to its end.
		() => 90
	);
	const scroll = $derived.by(() => {
		const [fromPart, fromSize, from] = feed.from.split(':');
		const [toPart, toSize, to] = feed.to.split(':');
		// A new layout (another part or size) shows its own scroll at once.
		if (!sameFold || toPart !== `${N.part}` || toSize !== `${N.size}`) return scrollN;
		// Otherwise the paper stands where its feed has taken it, including on the frame before a new
		// feed's clock starts, so a feed never shows its end first.
		return fromPart === toPart && fromSize === toSize ? lerp(Number(from), Number(to), easeInOut(feed.t)) : Number(to);
	});

	const feeding = $derived(moving && (N.ev === 'feed' || N.ev === 'refold'));
	const showStrip = $derived(!N.cleared && (N.size > 0 || (N.part === 2 && !reel && N.strip.length > 0)));
	const snipping = $derived(moving && N.ev === 'snip');
	/** After the snip (and before the printer clears) the strip is done: no carriage, no cartridges. */
	const done = $derived(N.snipped && !snipping);

	/**
	 * `minPatternLength()` names the printer only once part 2 calls it: during the join the ribbon is
	 * still being made, so the title waits and fades in as measuring starts.
	 */
	const measuring = (d: Deck) => d.ev !== 'sum' && (d.part !== 2 || d.size > 0 || d.reach !== null || d.snipped);
	/** As part 1 returns the printer stands idle: its title fades, so the tags fly up past nothing. */
	const titleO = $derived(!measuring(N) ? (moving && N.ev === 'sum' ? 1 - within(t, 0, 0.3) : 0) : moving && !measuring(P) && N.part === P.part ? within(t, 0, 0.3) : 1);

	/** Where the yard's container for this barcode holds bar `i`, in this box. */
	function fromContainer(i: number): { x: number; y: number; w: number; h: number } | null {
		const yard = view.place('yard');
		const self = view.place(view.actor.id);
		if (!yard || !self) return null;
		const c = containerAt(N.current, Math.max(1, containerCount(view.steps)), yard.w, yard.h);
		const b = c.bar(i, barcodeLengths(view.steps)[N.current] ?? total);
		return { x: yard.x + b.x - self.x, y: yard.y + b.y - self.y, w: b.w, h: b.h };
	}

	/** Where part 2's newest character stands in the input text, in this box. */
	function fromInput(j: number): Point | null {
		const src = view.place('input');
		const self = view.place(view.actor.id);
		const a = view.now.actors.find((x) => x.id === 'input');
		if (!src || !self || typeof a?.value !== 'string') return null;
		const lay = textLayout(a.value, a.value.split('\n').length - 1, src.w, src.h);
		const p = lay.at(j);
		return { x: src.x + p.x - self.x, y: src.y + p.y - self.y };
	}

	/**
	 * A bar's place, size and look at this moment. On a refold every bar that stays in the stack's
	 * window glides from its old cell to its new one, all together in a soft wave from the first bar, so
	 * no two cross; a bar whose old or new cell lies outside the window folds out of view where it stood
	 * (or into view where it lands) instead of flying across the others.
	 */
	/**
	 * A refold as shares of its step: the old folds lift (row `r` starts `lift[0] * r / rows` in, each
	 * over `lift[1]`, all flat by `swap`), then the new ones drop open (row `r` at `drop[0] + drop[1] * r / rows`, each over
	 * `drop[2]`).
	 */
	const CREASE = { lift: [0.1, 0.28], swap: 0.32, drop: [0.32, 0.24, 0.3] } as const;

	function pose(i: number) {
		const cw = F.cw;
		const ch = F.ch;
		let p = F.at(i, scroll);
		let bw = cw;
		let bh = ch;
		let lift = 0;
		let fade = 1;
		let travelling = false;
		if (feeding) {
			const k = easeInOut(wave(t, i, total, { flight: 0.75, gap: 0.02 }));
			if (N.ev === 'feed' && N.part === 1) {
				const a = fromContainer(i);
				if (a) {
					travelling = k < 1;
					if (!inView(F, p.y)) fade = 1 - within(k, 0.5, 0.4);
					p = { x: lerp(a.x, p.x, k), y: lerp(a.y, p.y, k) };
					bw = lerp(a.w, cw, k);
					bh = lerp(a.h, ch, k);
					lift = Math.sin(Math.PI * k) * ch * 0.35;
				}
			} else {
				// The paper lifts off its creases and re-creases one bar wider. First every old fold is pulled
				// taut: its bars flatten to a thin line at the top of their row, row after row from the first,
				// and the line fades as it lifts. Then the new folds drop open row by row from the top, each
				// bar unfolding down from the crease. A bar is only ever in one layout at a time, so no two
				// bars cross or cover each other.
				const was = N.ev === 'feed' ? folds(total, ribbonCols(total, w, h), w, h) : FP;
				const from = N.ev === 'feed' ? 0 : scrollP;
				const a = was.at(i, from);
				if (t < CREASE.swap) {
					const r = Math.max(0, Math.floor(i / was.size) - from);
					const u = easeIn(within(t, CREASE.lift[0] * Math.min(1, r / Math.max(1, was.view)), CREASE.lift[1] * 0.7));
					travelling = true;
					p = { x: a.x, y: a.y - u * was.ch * 0.25 };
					bw = was.cw;
					bh = was.ch * (1 - 0.85 * u);
					fade = inView(was, a.y) ? 1 - within(u, 0.55, 0.45) : 0;
				} else {
					const r = Math.max(0, Math.floor(i / F.size) - scroll);
					const d = easeOut(within(t, CREASE.drop[0] + CREASE.drop[1] * Math.min(1, r / Math.max(1, F.view)), CREASE.drop[2]));
					bh = ch * (0.15 + 0.85 * d);
					fade = within(d, 0, 0.3);
				}
			}
		}
		let dx = 0;
		let dy = -lift;
		let rot = 0;
		const row = Math.floor(i / F.size);
		const col = i % F.size;
		const current = N.fold === row && N.index === col;
		if (moving && N.ev === 'jam') {
			// Anticipation: the rows near the jam squeeze toward it; then the paper buckles and settles. Both
			// swell from rest and settle to rest (a squared sine), and the squeeze reaches three rows at most,
			// so no bar far down a tall stack is flung.
			const bump = (f: number) => Math.sin(Math.PI * f) ** 2;
			const squeeze = bump(within(t, 0, 0.34));
			dy += Math.max(-3, Math.min(3, N.fold - row)) * ch * 0.06 * squeeze;
			const buckle = bump(within(t, 0.3, 0.7)) * (1 - within(t, 0.3, 0.7) * 0.5);
			dx += Math.sin(row * 1.9 + col * 0.7) * cw * 0.12 * buckle;
			rot = Math.sin(row * 2.3 + col * 1.1) * 7 * buckle;
		}
		// The blade's pass tugs the stack down a pixel or two as it cuts.
		if (snipping) dy += 2 * Math.sin(Math.PI * within(t, SNIP.blade[0], SNIP.blade[1]));
		if (current && moving && N.ev === 'match') dy += 2.5 * Math.sin(Math.PI * within(t, 0, 0.4));
		let glow = 1;
		if (current && moving && (N.ev === 'bright' || N.ev === 'match')) glow = flash(t);
		else if (moving && N.ev === 'sweep' && row === N.fold && col <= N.index && N.strip[i] != null) {
			// The head passes each coloured bar of the fold in turn and it flashes; the bar it stops on clashes.
			glow = N.jams && col === N.index ? 1 + 0.9 * Math.sin(Math.PI * within(t, reachAt(col), 1 - reachAt(col))) : flash(within(t, reachAt(col), SWEEP.walk[1] / (N.index + 1) + 0.06), 1.35);
		}
		else if (current && moving && N.ev === 'clash') glow = 1 + 0.9 * Math.sin(Math.PI * t);
		else if (current && ['look', 'empty', 'full', 'fill', 'match', 'clash'].includes(N.ev)) glow = 1.25;
		// A bar beyond the stack's window fades out over half a row, as paper folding out of view.
		const top = F.stackY - ch * 0.5;
		const bottom = F.stackY + F.stackH;
		const y = p.y + dy;
		const windowO = Math.min(within(y - top, 0, ch * 0.5), within(bottom - (y + bh), -ch * 0.5, ch * 0.5));
		const o = travelling ? fade : Math.min(fade, windowO);
		return { x: p.x + dx, y, w: bw, h: bh, rot, glow, o };
	}

	/**
	 * Part 2's newest bar: a drop of its ink leaves its character in the input and lands on the ribbon,
	 * where the bar swells into place. The drop is ink, not a letter, so it never reads over the text.
	 */
	function landing(i: number) {
		if (!(moving && N.ev === 'map' && i === N.strip.length - 1)) return null;
		const to = F.at(i, 0);
		const end = { x: to.x + F.cw / 2, y: to.y + F.ch / 2 };
		const start = fromInput(i) ?? { x: end.x, y: -20 };
		const f = within(t, 0, 0.95);
		return { ...carry(start, end, f, 10), f };
	}

	/** The carriage: the fold and the bar it stands over, and how it moves there. */
	const colOf = (d: Deck) => Math.max(0, d.index);
	const carriage = $derived.by(() => {
		if (reel || N.cleared || done) return null;
		// A refold: the carriage lifts off the jammed fold and fades as the paper refolds, then drops back
		// in on the first fold, so it never blinks out.
		if (moving && N.ev === 'refold' && P.fold >= 0 && P.size > 0) {
			const f = easeOut(within(t, 0, 0.35));
			return { x: FP.x0 + colOf(P) * FP.cw, y: FP.stackY + (P.fold - scrollP) * FP.ch - f * FP.ch * 0.8, w: FP.cw, h: FP.ch, o: 1 - f };
		}
		if (N.size === 0 || (N.fold < 0 && !snipping)) return null;
		const cw = F.cw;
		const ch = F.ch;
		let col = colOf(N);
		let row = N.fold;
		let lift = 0;
		let o = 1;
		// The head is a stepper, as on a dot matrix printer: it moves from bar to bar in whole steps, never
		// gliding across the paper.
		const lifts = 1;
		if (moving && N.ev === 'feedline') {
			if (P.fold < 0 || P.size !== N.size) {
				// The first fold of a size: the head drops onto it from just above, fading in.
				lift = (1 - easeOut(t)) * ch * 0.6 * lifts;
				o = within(t, 0, 0.4);
			} else {
				// A carriage return: the head lifts off the end of the fold, fading, and drops back in at the
				// start of the next one. It stays clear through the middle of the step, so even a step a frame
				// or two long never shows it jumping between the folds.
				const up = within(t, 0, 0.3);
				const down = within(t, 0.7, 0.3);
				if (t < 0.5) {
					col = colOf(P);
					row = P.fold;
					lift = easeOut(up) * ch * 0.5 * lifts;
					o = (1 - up) ** 2;
				} else {
					col = 0;
					row = N.fold;
					lift = (1 - easeOut(down)) * ch * 0.5 * lifts;
					// Squared, so the head is nearly clear while it drops onto its new place and never seems to snap.
					o = down ** 2;
				}
			}
		} else if (moving && N.ev === 'carriage' && P.fold === N.fold && P.size === N.size && colOf(P) !== N.index) {
			// One step to the next bar, landing with a tap: it rises a little and settles.
			lift = Math.sin(Math.PI * within(t, 0, 0.6)) * ch * 0.14 * lifts;
		} else if (moving && N.ev === 'sweep') {
			// A fold of a size already seen, in one step: a carriage return from the fold before (as a line
			// feed does), then the head steps along the fold bar by bar to where it stops.
			const fromFold = P.fold >= 0 && P.size === N.size && P.fold !== N.fold;
			if (fromFold && t < SWEEP.ret / 2) {
				const up = within(t, 0, SWEEP.ret / 2);
				col = colOf(P);
				row = P.fold;
				lift = easeOut(up) * ch * 0.5;
				o = (1 - up) ** 2;
			} else if (t < SWEEP.ret) {
				const down = within(t, SWEEP.ret / 2, SWEEP.ret / 2);
				col = 0;
				lift = (1 - easeOut(down)) * ch * 0.5;
				o = down ** 2;
			} else col = sweepCol;
		} else if (moving && N.ev === 'skip') {
			lift = Math.sin(Math.PI * t) * ch * 0.5 * lifts;
		} else if (snipping) {
			// The strip is done: the head lifts off the last fold and fades, out of the blade's way.
			row = P.fold;
			col = colOf(P);
			lift = easeOut(within(t, 0, SNIP.off)) * ch * 0.6;
			o = 1 - within(t, 0, SNIP.off);
		}
		if (o <= 0) return null;
		return { x: F.x0 + col * cw, y: F.stackY + (row - scroll) * ch - lift, w: cw, h: ch, o };
	});

	/** A sweep's carriage return, then its walk along the fold, as shares of the step. */
	const SWEEP = { ret: 0.28, walk: [0.3, 0.6] } as const;
	/** When the sweeping head reaches column `c`. */
	const reachAt = (c: number) => SWEEP.walk[0] + (SWEEP.walk[1] * c) / Math.max(1, N.index + 1);
	/** The column the sweeping head stands over now: a stepper, whole bars only. */
	const sweepCol = $derived(N.ev === 'sweep' ? (moving ? Math.min(N.index, Math.floor(within(t, SWEEP.walk[0], SWEEP.walk[1]) * (N.index + 1))) : N.index) : -1);

	/** The column lit from the cartridge down to the bar under the carriage, and the ink rising up it. */
	const lookEvents = ['look', 'empty', 'full', 'fill', 'match', 'clash', 'jam'];
	const column = $derived.by(() => {
		const of = (d: Deck, f: Folds, s: number) => ({ x: f.x0 + d.index * f.cw + f.cw * 0.3, top: f.cartY + f.ch * 1.1, bottom: f.stackY + (d.fold - s) * f.ch + 1, w: f.cw * 0.4 });
		if (!reel && lookEvents.includes(N.ev) && N.index >= 0) {
			const o = moving && N.ev === 'look' ? within(t, 0, 0.5) : 1;
			const ink = N.ev === 'fill' ? (moving ? easeInOut(within(t, 0, 0.5)) : 1) : 0;
			const inkO = N.ev === 'fill' && moving ? 1 - 0.6 * within(t, 0.5, 0.5) : 0.4;
			return { ...of(N, F, scroll), o, ink, inkO, color: N.color };
		}
		if (!reel && moving && lookEvents.includes(P.ev) && P.index >= 0 && P.size === N.size) {
			return { ...of(P, FP, scrollP), o: 1 - within(t, 0, 0.4), ink: P.ev === 'fill' ? 1 : 0, inkO: 0.4 * (1 - within(t, 0, 0.4)), color: P.color };
		}
		return null;
	});

	/**
	 * The row of cartridges: this size's, clicking in; the last size's, lifting out as the paper refolds.
	 * At the snip they slide together under the middle of the row, inks and all, and become the tag.
	 */
	/** How far the cartridges have slid together at the snip. */
	const gather = $derived(snipping ? easeInOut(within(t, SNIP.gather[0], SNIP.gather[1])) : 0);
	const cartridges = $derived.by(() => {
		if (reel) return [];
		const out: { x: number; y: number; w: number; h: number; ink: Bar; fill: number; o: number; lit: boolean; glow: number; key: string }[] = [];
		if (feeding && P.pattern && !P.snipped) {
			const up = easeIn(within(t, 0, 0.4));
			P.pattern.forEach((ink, k) =>
				out.push({ x: FP.x0 + k * FP.cw, y: FP.cartY - up * 5, w: FP.cw, h: FP.ch * 1.1, ink, fill: P.drained ? 0 : ink ? 1 : 0, o: 1 - up, lit: false, glow: 1, key: `p${k}` })
			);
		}
		if (!N.pattern || N.cleared || done || (N.ev === 'snip' && !moving)) return out;
		const cw = F.cw;
		const ch = F.ch;
		const gone = snipping ? within(t, SNIP.stamp - 0.02, 0.06) : 0;
		const mid = F.x0 + (N.size * cw) / 2 - cw / 2;
		N.pattern.forEach((ink, k) => {
			let y = F.cartY;
			let o = 1;
			if (moving && N.ev === 'cartridges') {
				// Each clicks down onto the rail from just above it, one after another.
				const f = wave(t, k, N.size, { flight: 0.5, gap: 0.06 });
				y -= (1 - easeOut(f)) * 6;
				o = within(f, 0, 0.4);
			}
			let fill = ink ? 1 : 0;
			let glow = 1;
			const here = N.ev === 'sweep' && moving ? k === sweepCol : k === N.index;
			if (here && N.ev === 'fill' && moving) {
				fill = easeOut(within(t, 0.42, 0.45));
				glow = flash(within(t, 0.42, 0.58));
			}
			if (moving && N.ev === 'sweep' && ink && P.size === N.size && !P.pattern?.[k]) {
				// A cartridge this fold fills: the ink rises in as the head passes its column.
				fill = easeOut(within(t, reachAt(k) + 0.02, 0.14));
				glow = flash(within(t, reachAt(k) + 0.02, 0.2));
			}
			if (N.drained) fill = N.ev === 'jam' && moving ? (ink ? 1 - within(t, 0.45, 0.5) : 0) : 0;
			if (here && moving && (N.ev === 'clash' || N.ev === 'jam')) glow = 1 + 0.9 * Math.sin(Math.PI * within(t, 0, 0.6));
			if (here && moving && N.ev === 'empty') glow = 1 + 0.5 * Math.sin(Math.PI * t);
			const x = lerp(F.x0 + k * cw, mid, gather);
			out.push({ x, y: y - gather * 3, w: cw, h: ch * 1.1, ink, fill, o: o * (1 - gone), lit: here && (lookEvents.includes(N.ev) || (N.ev === 'sweep' && moving)), glow, key: `n${k}` });
		});
		return out;
	});

	/**
	 * The stamped tag. It is pressed out of the gathered cartridges (a short squash and a flare), then in
	 * part 1 travels down the side of the folds, never across them, to its container's roof. Part 2's
	 * tag is the result's to fly: it enters on this step and takes the tag from the stamp.
	 */
	const tag = $derived.by(() => {
		if (N.ev !== 'snip') return null;
		const start = stampAt(view.steps, N, view.mine, w, h);
		const f = moving ? within(t, SNIP.flight, 1 - SNIP.flight) : 1;
		const s = moving ? within(t, SNIP.stamp, SNIP.flight - SNIP.stamp) : 1;
		if (moving && t < SNIP.stamp) return null;
		const press = { scale: 1 + 0.3 * (1 - easeOut(s)), glow: glowLevel(s) };
		const value = view.mine && N.part === 2 ? null : N.size;
		const tone = N.part === 1 ? toneOf(N.current) : 'var(--warm-a)';
		// The result may enter after the stage made room for it, so the hand over follows the result's own clock.
		if (N.part === 2) return moving && view.timeOf('result') >= SNIP.flight ? null : { ...start, o: 1, ...press, value, tone };
		const self = view.place(view.actor.id);
		const yard = view.place('yard');
		if (!yard || !self) return null;
		const cont = containerAt(N.current, Math.max(1, containerCount(view.steps)), yard.w, yard.h);
		const end = { x: yard.x + cont.tag.x - self.x, y: yard.y + cont.tag.y - self.y };
		// Out along the cartridge row to the side nearer the container, down past the folds, across above the roofs.
		// Once on the roof the tag is the yard's to hold (it stands outside this box), so it never rests here.
		if (f >= 1) return null;
		const right = end.x >= start.x;
		// Clear of the folds and of the cut line's end (6 px past them) by a tag's half width and a margin.
		const edge = right ? F.x0 + F.size * F.cw + 32 : F.x0 - 32;
		const gutter = Math.max(14, Math.min(w - 14, edge));
		const above = end.y - 20;
		const p = along([start, { x: gutter, y: start.y }, { x: gutter, y: above }, { x: end.x, y: above }, end], easeInOut(f));
		return { ...p, o: 1, ...press, value, tone };
	});

	/**
	 * The snip under the last fold: blank paper feeds out past the blade while the carriage runs off, the
	 * blade cuts across it, and the cut piece drops away.
	 */
	const cutY = $derived(F.stackY + (F.rows - scroll) * F.ch + 2);
	const tail = $derived.by(() => {
		if (reel || !snipping) return null;
		const feed = easeOut(within(t, 0, SNIP.off));
		const fall = easeIn(within(t, SNIP.drop[0], SNIP.drop[1]));
		const hh = F.ch * 0.7 * feed;
		if (hh < 0.5) return null;
		// It drops as far as the box allows, and fades on the way, so it never falls past the box's edge.
		const room = Math.max(0, Math.min(F.ch * 1.6, h - (cutY + 1) - hh - 2));
		return fall >= 1 ? null : { y: cutY + 1 + fall * room, h: hh, rot: fall * 4, o: 1 - fall };
	});
	const blade = $derived.by(() => {
		if (reel || !snipping) return null;
		// A gentle sine ease: the blade crosses a wide sheet without a sprint in the middle.
		const f = 0.5 - 0.5 * Math.cos(Math.PI * within(t, SNIP.blade[0], SNIP.blade[1]));
		const from = F.x0 - 10;
		const to = F.x0 + F.size * F.cw + 10;
		const o = within(t, SNIP.blade[0] - 0.04, 0.04) * (1 - within(t, SNIP.blade[0] + SNIP.blade[1], 0.08));
		return o > 0 ? { y: cutY, from, x: lerp(from, to, f), o } : null;
	});

	/** The jam's spark: a jagged flash at the bar where the inks clashed. */
	const spark = $derived.by(() => {
		if (!moving || reel || N.ev !== 'jam') return null;
		const p = F.at(N.fold * F.size + N.index, scroll);
		const f = within(t, 0.18, 0.45);
		if (f <= 0 || f >= 1) return null;
		return { x: p.x + F.cw / 2, y: p.y + F.ch / 2, s: Math.min(34, F.ch * (0.6 + 0.9 * easeOut(f))), o: 1 - easeIn(f), core: 1 - within(f, 0, 0.5) };
	});

	/** The strip after its tag clicked on: torn off, it drops away under its weight. */
	const falling = $derived(moving && N.cleared && !P.cleared && P.size > 0 && N.part === P.part && !reel);

	// The reel on the developer's part 2.
	const track = $derived({ x: 28, y: Math.max(LABEL + 64, h * 0.58), w: Math.max(40, w - 56), h: 16 });
	const loaded = $derived(reelAt(N.ev === 'join' && moving ? lerp(P.joined, N.joined, easeInOut(t)) : N.joined || (N.reach !== null || N.snipped ? 100 : 0)));
	const head = $derived.by(() => {
		if (!reel) return null;
		if (N.ev === 'reach' && moving) {
			const r = reelAt(N.reach ?? 0);
			if (t < 0.55) return { at: r * easeInOut(within(t, 0, 0.55)), spark: 0 };
			if (t < 0.75) return { at: r, spark: within(t, 0.55, 0.2) };
			return { at: r * (1 - easeInOut(within(t, 0.75, 0.25))), spark: 0 };
		}
		// The last attempt runs the whole strip and stays at the end: measured.
		if (N.ev === 'snip' && moving) return { at: easeInOut(within(t, 0, 0.3)), spark: 0 };
		if (N.snipped) return { at: 1, spark: 0 };
		return { at: 0, spark: 0 };
	});
	/** The furthest any attempt got: it moves out with the spark of an attempt that went further. */
	const best = $derived.by(() => {
		if (!reel || N.best < 0) return null;
		if (moving && N.ev === 'reach' && N.best !== P.best) {
			const f = easeOut(within(t, 0.55, 0.25));
			return P.best < 0 ? { at: reelAt(N.best), o: f } : { at: lerp(reelAt(P.best), reelAt(N.best), f), o: 1 };
		}
		if (moving && N.ev === 'snip' && P.best !== N.best) return { at: lerp(reelAt(P.best), 1, easeInOut(within(t, 0, 0.3))), o: 1 };
		return { at: reelAt(N.best), o: 1 };
	});
	const reelBlade = $derived(reel && snipping ? within(t, 0.3, 0.12) : 0);
	const marks = [1, 10] as const;
</script>

<div class="printer">
	<span class="label" style:opacity={titleO}>minPatternLength()</span>
	{#if !reel}
		<span class="rail" style:top="{F.railY}px" style:left="12px" style:right="12px" style:opacity={titleO}></span>
		{#if column}
			<span class="column" style:left="{column.x}px" style:top="{column.top}px" style:width="{column.w}px" style:height="{Math.max(0, column.bottom - column.top)}px" style:opacity={column.o}>
				{#if column.ink > 0}
					<span class="ink" style:height="{column.ink * 100}%" style:--ink={inkOf(column.color)} style:opacity={column.inkO}></span>
				{/if}
			</span>
		{/if}
		{#each cartridges as k (k.key)}
			<span
				class="cart"
				class:lit={k.lit}
				class:hollow={!k.ink || k.fill === 0}
				style:left="{k.x + 2}px"
				style:top="{k.y}px"
				style:width="{k.w - 4}px"
				style:height="{k.h}px"
				style:opacity={k.o}
				style:filter={k.glow !== 1 ? `brightness(${k.glow})` : null}
			>
				{#if k.fill > 0 && k.ink}
					<span class="fill" style:height="{k.fill * 100}%" style:--ink={inkOf(k.ink)}>
						<!-- A hidden ink's glyph fades as the cartridges slide together, so two never overlap. -->
						{#if k.ink === 'hidden'}<span class="secret" style:font-size="{Math.max(7, Math.min(14, k.w * 0.6, k.h * 0.6))}px" style:opacity={1 - within(gather, 0, 0.4)}><Redact hidden width={1} /></span>{/if}
					</span>
				{/if}
			</span>
		{/each}
		{#if showStrip}
			{#each N.strip as bar, i (i)}
				{@const fly = landing(i)}
				{#if fly && fly.f < 0.85}
					<span class="drop" style:left="{fly.x}px" style:top="{fly.y}px" style:--ink={inkOf(bar)}></span>
				{:else}
					{@const p = pose(i)}
					{#if p.o > 0}
						<span
							class="bar"
							class:gap={bar === null}
							style:left="{p.x + 1}px"
							style:top="{p.y + 1}px"
							style:width="{p.w - 2}px"
							style:height="{p.h - 2}px"
							style:--ink={inkOf(bar)}
							style:opacity={p.o}
							style:transform="rotate({p.rot}deg) scale({fly ? 0.4 + 0.6 * easeOut(within(fly.f, 0.85, 0.15)) : 1})"
							style:filter={p.glow !== 1 ? `brightness(${p.glow})` : null}
						></span>
					{/if}
				{/if}
			{/each}
		{/if}
		{#if falling}
			{#each P.strip as bar, i (i)}
				{@const a = FP.at(i, scrollP)}
				{@const drop = easeIn(t) * FP.ch * 2.5}
				<span
					class="bar"
					class:gap={bar === null}
					style:left="{a.x + 1}px"
					style:top="{a.y + 1 + drop}px"
					style:width="{FP.cw - 2}px"
					style:height="{FP.ch - 2}px"
					style:--ink={inkOf(bar)}
					style:opacity={(1 - t) * within(FP.stackY + FP.stackH - a.y - drop, 0, FP.ch)}
				></span>
			{/each}
		{/if}
		{#if carriage}
			<span class="carriage" style:left="{carriage.x - 2}px" style:top="{carriage.y - 2}px" style:width="{carriage.w + 4}px" style:height="{carriage.h + 4}px" style:opacity={carriage.o}></span>
		{/if}
		{#if tail}
			<span class="tail" style:left="{F.x0}px" style:width="{F.size * F.cw}px" style:top="{tail.y}px" style:height="{tail.h}px" style:opacity={tail.o} style:transform="rotate({tail.rot}deg)"></span>
		{/if}
		{#if N.snipped && !N.cleared && (!snipping || t > SNIP.blade[0] + SNIP.blade[1])}
			<span class="cut" style:left="{F.x0 - 6}px" style:width="{F.size * F.cw + 12}px" style:top="{cutY}px"></span>
		{/if}
		{#if blade}
			<span class="blade" style:left="{blade.from}px" style:width="{blade.x - blade.from}px" style:top="{blade.y - 1}px" style:opacity={blade.o}></span>
			<span class="knife" style:left="{blade.x}px" style:top="{blade.y}px" style:opacity={blade.o}></span>
		{/if}
		{#if spark}
			<svg class="spark" style:left="{spark.x}px" style:top="{spark.y}px" width={spark.s * 2} height={spark.s * 2} viewBox="-10 -10 20 20" style:opacity={spark.o} aria-hidden="true">
				<polyline points="0,0 3,-2 5,-7 7,-6 9,-9" />
				<polyline points="0,0 -2,-3 -1,-6 -4,-7 -5,-9" />
				<polyline points="0,0 4,2 6,1 8,4 9,3" />
				<polyline points="0,0 -3,2 -6,1 -7,4 -9,5" />
				<polyline points="0,0 1,4 -1,6 1,8 0,9" />
			</svg>
			<!-- The hottest point of the clash: a few pixels of the one true white, gone first. -->
			<span class="core" style:left="{spark.x}px" style:top="{spark.y}px" style:opacity={spark.core}></span>
		{/if}
	{:else}
		<span class="band" style:left="{w * 0.3}px" style:width="{w * 0.4}px" style:top="{LABEL + 10}px" style:opacity={titleO}>
			<span class="what">pattern</span>
			<Redact hidden width={redactWidth(w * 0.4, { per: 10, min: 3, max: 8, reserve: 70 })} />
		</span>
		<span class="track" style:left="{track.x}px" style:top="{track.y}px" style:width="{track.w}px" style:height="{track.h}px">
			<span class="paper" style:width="{loaded * 100}%"></span>
			{#if best}<span class="best" style:left="{best.at * 100}%" style:opacity={0.7 * best.o}></span>{/if}
			{#if head}
				<span class="head" style:left="{head.at * 100}%"></span>
				{#if head.spark > 0}
					<svg class="spark" style:left="{head.at * 100}%" style:top="50%" width="40" height="40" viewBox="-10 -10 20 20" style:opacity={1 - head.spark} aria-hidden="true">
						<polyline points="0,0 3,-2 5,-7 7,-6 9,-9" />
						<polyline points="0,0 -2,-3 -1,-6 -4,-7 -5,-9" />
						<polyline points="0,0 4,2 6,1 8,4 9,3" />
						<polyline points="0,0 -3,2 -6,1 -7,4 -9,5" />
					</svg>
				{/if}
			{/if}
			{#if reelBlade > 0 && reelBlade < 1}<span class="snip" style:opacity={1 - reelBlade} style:transform="scaleY({0.4 + reelBlade})"></span>{/if}
		</span>
		<span class="tick" style:left="{track.x}px" style:top="{track.y + track.h + 6}px">0%</span>
		{#each marks as m (m)}
			<span class="tick mid" style:left="{track.x + track.w * reelAt(m)}px" style:top="{track.y + track.h + 6}px">{m}%</span>
		{/each}
		<span class="tick end" style:left="{track.x + track.w}px" style:top="{track.y + track.h + 6}px">100%</span>
	{/if}
	{#if tag}
		<span class="tag" style:--tone={tag.tone} style:left="{tag.x}px" style:top="{tag.y}px" style:opacity={tag.o} style:transform="translate(-50%, -50%) scale({tag.scale})" style:filter={flareFilter(tag.glow)}>
			{#if tag.value === null}<Redact hidden width={2} />{:else}{tag.value}{/if}
		</span>
	{/if}
</div>

<style>
	.printer {
		position: absolute;
		inset: 0;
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
	/* The track the cartridges hang from. */
	.rail {
		position: absolute;
		height: 1px;
		background: var(--line);
	}
	.cart {
		position: absolute;
		box-sizing: border-box;
		border: 1px solid var(--cool-mid);
		background: rgba(4, 17, 10, 0.9);
		/* No halo: the cartridges hang a few px apart, so a neighbour would cut a halo off at its straight
		   edge, and the shell clips one drawn inside. A filling cartridge flares by brightness instead. */
		overflow: hidden;
		transition: border-color 200ms var(--ease-out);
	}
	/* An empty cartridge: a hollow dashed shell. */
	.cart.hollow {
		border-style: dashed;
		border-color: var(--dim);
	}
	.cart.lit {
		border-color: var(--warm-a);
		border-style: solid;
	}
	.fill {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		background: var(--ink);
	}
	.secret {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		line-height: 1;
		color: var(--bg);
	}
	.column {
		position: absolute;
		background: linear-gradient(180deg, rgba(255, 226, 122, 0.16), rgba(255, 226, 122, 0.05));
	}
	.ink {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		background: var(--ink);
	}
	/* Bars stand packed in the folds, so they carry no halo: a neighbour would cut it off at its straight
	   edge. The bar the carriage reads brightens instead. */
	.bar {
		position: absolute;
		background: var(--ink);
	}
	.bar.gap {
		background: repeating-linear-gradient(0deg, rgba(122, 156, 140, 0.5) 0 1px, transparent 1px 3px);
		box-shadow: inset 0 0 0 1px rgba(47, 122, 99, 0.45);
		animation: static 420ms steps(3) infinite;
	}
	@keyframes static {
		to {
			background-position: 0 3px;
		}
	}
	/* A drop of ink on its way from a character to the ribbon. */
	.drop {
		position: absolute;
		z-index: 2;
		width: 5px;
		height: 9px;
		transform: translate(-50%, -50%);
		background: var(--ink);
		box-shadow: 0 0 6px color-mix(in srgb, var(--ink) 70%, transparent);
	}
	/* The carriage: a print head framing its bar, with a nub on top where it rides the paper. A sharp
	   frame with no halo: lifted over a fold, a halo would spill across the bars around it. */
	.carriage {
		position: absolute;
		box-sizing: border-box;
		z-index: 3;
		box-shadow: inset 0 0 0 2px var(--warm-a);
	}
	.carriage::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -5px;
		width: 8px;
		height: 4px;
		transform: translateX(-50%);
		background: var(--warm-a);
	}
	/* Blank fanfold paper fed out past the blade, its sprocket holes down both edges. */
	.tail {
		position: absolute;
		box-sizing: border-box;
		transform-origin: 0 0;
		border: 1px solid rgba(122, 156, 140, 0.45);
		background:
			radial-gradient(circle, rgba(122, 156, 140, 0.55) 1.2px, transparent 1.6px) 1px 2px / 100% 6px no-repeat,
			repeating-linear-gradient(0deg, rgba(122, 156, 140, 0.12) 0 1px, transparent 1px 4px);
	}
	.cut {
		position: absolute;
		height: 0;
		border-top: 1px dashed var(--dim);
	}
	/* The blade: a bright edge sweeping across under the last fold, its knife head hot. */
	.blade {
		position: absolute;
		z-index: 4;
		height: 2px;
		background: linear-gradient(90deg, transparent, var(--cool-b) 30%, #fff);
		box-shadow: 0 0 8px var(--cool-b);
	}
	.knife {
		position: absolute;
		z-index: 4;
		width: 8px;
		height: 12px;
		transform: translate(-50%, -50%);
		background: linear-gradient(90deg, var(--cool-b), #fff);
		clip-path: polygon(0 0, 100% 50%, 0 100%);
		filter: drop-shadow(0 0 4px var(--cool-b));
	}
	.spark {
		position: absolute;
		z-index: 4;
		transform: translate(-50%, -50%);
		overflow: visible;
		pointer-events: none;
	}
	.core {
		position: absolute;
		z-index: 5;
		width: 3px;
		height: 3px;
		transform: translate(-50%, -50%);
		background: var(--spark);
		box-shadow: 0 0 4px var(--warm-a);
	}
	.spark polyline {
		fill: none;
		stroke: var(--warm-a);
		stroke-width: 1.4;
		stroke-linejoin: miter;
		filter: drop-shadow(0 0 2px var(--warm-b));
	}
	.tag {
		position: absolute;
		z-index: 5;
		min-width: 14px;
		padding: 0 3px;
		box-sizing: border-box;
		font-family: var(--pixel);
		/* The same tag the yard and the result draw, so the hand over to either never changes it. The
		   stamp's flare is a brightness, not a halo, for the same reason. */
		font-size: 15px;
		line-height: 14px;
		text-align: center;
		color: var(--tone, var(--warm-a));
		border: 1px solid var(--tone, var(--warm-a));
		background: rgba(4, 17, 10, 0.95);
	}
	.band {
		position: absolute;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
		height: 26px;
		border: 1px solid var(--cool-mid);
		font-size: 18px;
	}
	.what {
		font-family: var(--mono);
		font-size: 12px;
		color: var(--dim);
	}
	.track {
		position: absolute;
		box-sizing: border-box;
		border: 1px solid var(--line);
	}
	.paper {
		position: absolute;
		left: 0;
		top: 0;
		bottom: 0;
		background: repeating-linear-gradient(90deg, rgba(79, 227, 208, 0.45) 0 2px, transparent 2px 4px);
	}
	.best {
		position: absolute;
		top: -5px;
		bottom: -5px;
		width: 1px;
		background: var(--warm-b);
	}
	.head {
		position: absolute;
		top: -4px;
		bottom: -4px;
		width: 6px;
		transform: translateX(-50%);
		background: var(--warm-a);
		box-shadow: 0 0 8px rgba(255, 226, 122, 0.6);
	}
	.snip {
		position: absolute;
		right: -3px;
		top: -8px;
		bottom: -8px;
		width: 2px;
		background: var(--cool-b);
		box-shadow: 0 0 8px var(--cool-b);
	}
	.tick {
		position: absolute;
		font-family: var(--mono);
		font-size: 11px;
		color: var(--dim);
	}
	.tick.mid {
		transform: translateX(-50%);
	}
	.tick.end {
		transform: translateX(-100%);
	}
	@media (prefers-reduced-motion: reduce) {
		.cart {
			transition: none;
		}
		.bar.gap {
			animation: none;
		}
	}
</style>

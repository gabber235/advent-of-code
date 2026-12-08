<script lang="ts">
	import { untrack } from 'svelte';
	import type { UnwrapProps } from '#lib/extras.js';
	import { clipInsets, NO_INSETS, type Insets } from '#lib/unwrap/clip.js';
	import { easeIn, easeInOut, easeOut, flareFilter, glowColor, glowFilter } from '#lib/replay/index.js';

	/**
	 * Day 8, Word Pass: at the station in the mountain pass the code sits behind the warden's steel
	 * gate, tied shut with a gold ribbon that is really a paper tape with a three letter seed at its left
	 * end. A bracket drops onto the seed and the word grows: on each step the letters in the bracket lift
	 * out, cross in the air and land mirrored on the next blank tiles, and the bracket slides one tile on
	 * and stretches one tile wider, faster and faster until the tape is full. The lock slot on the gate
	 * swallows the whole word, its lamp steps up to bright, and the heavy gate rolls aside on its rail
	 * while the code powers on behind it.
	 *
	 * The tape holds exactly as many tiles as some step of the growth ends on (9, 13, 18, 24, 31 or 39),
	 * the count whose tiles come closest to the size the panel's short side asks for, so the last copy
	 * fills the tape to the slot and every letter on it follows the day's rule. Everything rests on whole
	 * art pixels sized from the panel's short side.
	 *
	 * Every move is a Web Animation, sampled from the poses below where it flies, so the year page's
	 * faster playback and the capture freeze hook reach it; `onreveal` and `onopened` come from finish
	 * events, never a timer.
	 *
	 * Beats (ms): the lamp wakes 0 to 200 and the bow hops off 80 to 480 (quiet); the bracket drops off
	 * its peg rail at the top of the panel onto the first tile 100 to 560. Copy steps of 360, 320 and 260 (two in a comic panel),
	 * then fast ones from 200 down to 90, each step's letters rising clear of the tape before they cross
	 * and the bracket's bars hopping one seam on after. As the tape is full the bracket lifts off
	 * (360 ms) and the tape is yanked into the slot (280 ms) while the lamp steps up to bright and
	 * flares; the gate jolts right 120 ms, shaking the grit in its rack, and rolls out of the frame to
	 * the left in 840 ms (`onreveal` 40 ms in, `onopened` as it is gone).
	 */
	let { opening, onopened, onreveal, compact = false }: UnwrapProps = $props();

	let w = $state(0);
	let h = $state(0);
	let root: HTMLElement | undefined = $state();

	/** In a comic panel the slanted frame cuts into the box: the tape and the lock keep inside it. */
	let clip: Insets = $state(NO_INSETS);
	$effect(() => {
		if (!compact || !root || !w || !h) return;
		clip = clipInsets(root);
	});

	const SEED = ['e', 'l', 'f'];
	/** The string's length after each step of the growth, from the seed's three letters on. */
	const LENGTHS = [9, 13, 18, 24, 31, 39];

	// The beats, in ms.
	const LAMP_WAKE = 100;
	const BOW = [80, 480];
	const DROP = [100, 560];
	const COPY = 560;
	/** The slow steps, shown one by one; a comic panel shows two. */
	const SLOW = [360, 320, 260];
	const SLOW_COMPACT = [360, 320];
	/** The fast steps run from this length down to the last. */
	const FAST = [200, 90];
	/** The share of a step its letters fly (slow steps, fast ones); the bracket slides in the rest. */
	const FLY = 0.75;
	const FLY_FAST = 0.85;
	/** A bar starts rising this far into its step's flight, once every letter has crossed; its hop lasts up to HOP_MS. */
	const RISE = 0.8;
	const HOP_MS = 150;
	/** In a slow step each letter lifts up to this long after the one outside it (a third of it in a fast step). */
	const STAGGER = 45;
	/** The share of a letter's flight it spends rising out of its tile before it moves sideways (and landing after). */
	const LIFTED = 0.2;
	const LIFT = 360;
	const YANK = 280;
	const JOLT = 120;
	/** How far the gate jolts right as it unlatches, in art px: pushed past real so it reads. */
	const JOLT_PX = 3;
	const ROLL = 840;
	/** `onreveal` this long into the roll, as the gate's right edge clears the panel's. */
	const REVEAL = 40;
	const DUST = 420;
	/** Sampled moves take a keyframe this often, or ten per move when it is shorter. */
	const STEP = 10;

	/** The bow: `a` gold, `b` its darker folds. */
	const BOW_ART = ['.aa...aa.', 'abba.abba', '.aabbbaa.', '..abbba..', '.aa.b.aa.', 'aa..b..aa'];
	/** The gate's wheel: `a` rim and teeth, `b` the spokes' dark gaps, `c` the hub. */
	const COG = [
		'....a.a....',
		'..aaaaaaa..',
		'.aaabbbaaa.',
		'.aab.a.baa.',
		'aab..a..baa',
		'.abaaaaaba.',
		'aab..a..baa',
		'.aab.a.baa.',
		'.aaabbbaaa.',
		'..aaaaaaa..',
		'....a.a....'
	];
	const COG_N = COG.length;

	const cell = (x: number, y: number, cw = 1, ch = 1) => `M${x} ${y}h${cw}v${ch}h${-cw}z`;
	/** One path per key of a picture at (x, y). */
	function sprite(rows: string[], x = 0, y = 0): Record<string, string> {
		const paths: Record<string, string> = {};
		rows.forEach((row, j) =>
			[...row].forEach((key, i) => {
				if (key === '.') return;
				paths[key] = (paths[key] ?? '') + cell(x + i, y + j);
			})
		);
		return paths;
	}

	type Step = { s: number; n: number; d: number; t0: number; dur: number };

	/** The growth to `L` letters: each step's window (start, length), where its copy lands, and when. */
	function grow(L: number, slow: number[]) {
		const text = [...SEED];
		const steps: Step[] = [];
		for (let i = 1; text.length < L; i++) {
			const s = i - 1;
			steps.push({ s, n: i, d: text.length, t0: 0, dur: 0 });
			text.push(...text.slice(s, s + i).reverse());
		}
		const fast = Math.max(0, steps.length - slow.length);
		let t = COPY;
		steps.forEach((step, i) => {
			const j = i - slow.length;
			step.dur = j < 0 ? slow[i] : fast === 1 ? FAST[0] : Math.round(FAST[0] + ((FAST[1] - FAST[0]) * j) / (fast - 1));
			step.t0 = t;
			t += step.dur;
		});
		return { text, steps, full: t };
	}

	const geo = $derived.by(() => {
		const ins = compact ? clip : NO_INSETS;
		/** One art pixel in screen pixels, whole steps of the panel's short side. */
		const u = compact
			? Math.max(1, Math.floor(Math.min(w - ins.l - ins.r, 1.4 * (h - ins.t - ins.b)) / 110))
			: Math.max(2, Math.floor(Math.min(w, 1.4 * h) / 110));
		const W = Math.ceil(w / u);
		const H = Math.ceil(h / u);
		// The part of the box nobody's frame cuts, in whole art pixels.
		const left = Math.ceil(ins.l / u);
		const right = Math.floor((w - ins.r) / u);
		const top = Math.ceil(ins.t / u);
		const bottom = Math.floor((h - ins.b) / u);

		/** The lock: a slot two art pixels wide near the right edge, where the tape ends. */
		const slot = right - 7;
		const target = Math.min(36, Math.max(compact ? 12 : 18, 0.065 * Math.min(w, h)));
		let L = LENGTHS[0];
		let T = Math.max(3, Math.floor((slot - left - 2) / L));
		for (const n of LENGTHS) {
			const t = Math.floor((slot - left - 2) / n);
			if (t < (compact ? 4 : 5)) break;
			if (Math.abs(t * u - target) < Math.abs(T * u - target)) {
				L = n;
				T = t;
			}
		}
		const x0 = slot - L * T;
		/** The tape band: tiles T art px tall, a shaded row under them. */
		const bandTop = Math.round((top + bottom) / 2 - (T + 1) / 2);
		const growth = grow(L, compact ? SLOW_COMPACT : SLOW);

		// The steel: plates laid like bricks, a dark seam and a lit edge under it, rivets in each corner.
		const PH = Math.max(10, Math.round((bottom - top) / 4));
		const PW = Math.max(16, Math.round(W / 5));
		let seam = '';
		let edge = '';
		let rivet = '';
		for (let row = 0, y = 0; y < H; row++, y += PH) {
			if (y > 0) {
				seam += cell(0, y, W, 1);
				edge += cell(0, y + 1, W, 1);
			}
			const shift = row % 2 ? Math.round(PW / 2) : 0;
			for (let x = shift - PW; x < W; x += PW) {
				if (x > 0) {
					seam += cell(x, y + 1, 1, PH - 1);
					edge += cell(x + 1, y + 2, 1, PH - 2);
				}
				for (const [rx, ry] of [
					[x + 3, y + 3],
					[x + PW - 3, y + 3],
					[x + 3, y + PH - 2],
					[x + PW - 3, y + PH - 2]
				])
					if (rx > 1 && rx < slot - 5 && ry < bottom - 4) rivet += cell(rx, ry);
			}
		}
		// The rack along the bottom: a dark rail with teeth every other art pixel.
		const rail = cell(0, bottom - 2, W, H - bottom + 2);
		let teeth = '';
		for (let x = 0; x < W; x += 2) teeth += cell(x, bottom - 3);

		const cogX = left + 2;
		const cogY = bottom - COG_N + 1;
		/** The bow sits on a tile a little right of the middle (its left edge, in art px). */
		const bs = T >= 7 ? 2 : 1;
		const bowX = Math.round(x0 + Math.round(L * 0.62) * T + (T - 1) / 2 - 4.5 * bs);
		const bowY = Math.round(bandTop + (T + 1) / 2 - 3 * bs);
		/** Where the bracket hangs before it drops (art px from its place on the first tile), a little right so it lands on an arc. */
		const parkX = Math.round(0.5 * T);
		/** It hangs at the top of the panel, above every letter's arc, its top caps three art px down. */
		const parkY = top + 3 - (bandTop - 2);
		/** The peg rail it hangs from: a bar along its top caps, wider than the bracket. */
		const rack = { x: x0 - 2 + parkX, y: top + 2, w: T + 4 };
		return { u, W, H, left, right, top, bottom, slot, L, T, x0, bandTop, ...growth, seam, edge, rivet, rail, teeth, cogX, cogY, bs, bowX, bowY, parkX, parkY, rack };
	});

	let gateEl: HTMLElement | undefined = $state();
	let cogEl: HTMLElement | undefined = $state();
	let lampEl: HTMLElement | undefined = $state();
	let bandEl: HTMLElement | undefined = $state();
	let lettersEl: HTMLElement | undefined = $state();
	let chipEls: HTMLElement[] = $state([]);
	let bracketEl: HTMLElement | undefined = $state();
	let leftBarEl: HTMLElement | undefined = $state();
	let rightBarEl: HTMLElement | undefined = $state();
	let bowEl: HTMLElement | undefined = $state();
	let bowArtEl: SVGSVGElement | undefined = $state();
	let tagEl: HTMLElement | undefined = $state();
	let grainEls: HTMLElement[] = $state([]);

	/** The dust kicked up from the rail as the gate rolls past: where along the panel, how high, how far. */
	const GRAINS = [
		{ at: 0.88, up: 6, dx: 5, s: 3 },
		{ at: 0.74, up: 4, dx: 3, s: 2 },
		{ at: 0.6, up: 7, dx: 6, s: 3 },
		{ at: 0.45, up: 5, dx: 3, s: 2 },
		{ at: 0.31, up: 6, dx: 5, s: 3 },
		{ at: 0.17, up: 4, dx: 3, s: 2 }
	];

	/** One Web Animation from `from` to `to` ms, a keyframe every STEP ms from `pose`. */
	function sampled(el: Element | undefined, from: number, to: number, pose: (t: number) => Keyframe, fill: FillMode = 'both') {
		if (!el) return;
		const frames: Keyframe[] = [];
		const step = Math.min(STEP, (to - from) / 10);
		for (let t = from; t < to - 1e-6; t += step) frames.push({ ...pose(t), offset: (t - from) / (to - from) });
		frames.push({ ...pose(to), offset: 1 });
		return el.animate(frames, { delay: from, duration: to - from, fill });
	}

	/** The moments after the tape is full. */
	function after(full: number) {
		const jolt = full + YANK;
		const roll = jolt + JOLT;
		return { lift: full, yank: full, jolt, roll, gone: roll + ROLL, reveal: roll + REVEAL };
	}

	/** Where the gate stands at `t` ms (px from its rest): a jolt right, then a roll left out of the frame. */
	function gateX(g: typeof geo, t: number) {
		const m = after(g.full);
		const away = w + 4 * g.u + 16;
		if (t <= m.jolt) return 0;
		const kick = JOLT_PX * g.u;
		if (t <= m.roll) return kick * easeOut((t - m.jolt) / JOLT);
		return kick - (kick + away) * easeIn(Math.min(1, (t - m.roll) / ROLL));
	}

	/** Starts every motion at once, on the moment the unwrap starts. */
	function play(g: typeof geo) {
		const { u, T, x0, bandTop } = g;
		const m = after(g.full);
		const fall = 'cubic-bezier(0.55, 0, 1, 0.45)';

		// The lamp wakes, waits faint while the word grows, then steps up as the tape goes in.
		// It starts from the step its idle breath shows, so it never drops back before it wakes.
		const lampNow = lampEl ? getComputedStyle(lampEl).backgroundColor : 'var(--dim)';
		const lampAt = [
			[0, lampNow, 'none'],
			[LAMP_WAKE, glowColor('cool', 0.5), 'none'],
			[m.yank + 160, 'var(--cool-a)', 'none'],
			[m.yank + 220, 'var(--cool-a)', glowFilter('cool', 1)],
			[m.yank + 290, 'var(--cool-a)', `${glowFilter('cool', 1)} ${flareFilter(1.35)}`],
			[m.yank + 360, 'var(--cool-a)', glowFilter('cool', 1)]
		] as const;
		const lampEnd = m.yank + 360;
		lampEl?.animate(
			lampAt.map(([t, background, filter]) => ({ offset: t / lampEnd, background, filter, easing: 'step-end' })),
			{ duration: lampEnd, fill: 'both' }
		);

		// The bow is soft: it squashes, hops up and off to the left, stretching, and falls out of the frame
		// with the tag hanging from it.
		const [b0, b1] = BOW;
		const bowY = (bandTop + T / 2) * u;
		sampled(bowEl, b0, b1, (t) => {
			const k = (t - b0) / (b1 - b0);
			const hop = Math.min(1, k / 0.35);
			const drop = Math.max(0, (k - 0.35) / 0.65);
			const y = k < 0.12 ? 0 : k < 0.35 ? -2 * T * u * easeOut((k - 0.12) / 0.23) : -2 * T * u + (h - bowY + 2 * T * u + 60) * easeIn(drop);
			return { transform: `translate(${(-1.2 * T * u * easeOut(hop) - T * u * drop).toFixed(2)}px, ${y.toFixed(2)}px)` };
		});
		bowArtEl?.animate(
			[
				{ offset: 0, transform: 'scale(1, 1)', easing: 'ease-in' },
				{ offset: 0.12, transform: 'scale(1.25, 0.7)', easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
				{ offset: 0.3, transform: 'scale(0.85, 1.2)', easing: 'ease-in-out' },
				{ offset: 0.5, transform: 'scale(1, 1)' },
				{ offset: 1, transform: 'scale(1, 1)' }
			],
			{ delay: b0, duration: b1 - b0, fill: 'both' }
		);
		tagEl?.animate(
			[
				{ offset: 0, rotate: '0deg' },
				{ offset: 0.35, rotate: '5deg', easing: fall },
				{ offset: 1, rotate: '-7deg' }
			],
			{ delay: b0, duration: b1 - b0, fill: 'both' }
		);

		// The bracket drops from where it hangs onto the first tile on a short arc, a pixel past and back.
		const [d0, d1] = DROP;
		const park = { x: g.parkX * u, y: g.parkY * u };
		sampled(bracketEl, d0, d1, (t) => {
			const k = (t - d0) / (d1 - d0);
			const x = park.x * (1 - easeOut(k));
			const y = k < 0.75 ? park.y + (u - park.y) * easeIn(k / 0.75) : u * (1 - easeOut((k - 0.75) / 0.25));
			return { transform: `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)` };
		});

		// Each step: the window's letters lift, cross in the air and land mirrored on the next blank tiles
		// (the leftmost flies farthest, highest), then the bracket slides one on and grows one wider.
		/** The highest a letter's top may rise: two art px under the bracket's peg rail. */
		const cap = (bandTop - g.rack.y - 3) * u;
		/** A letter in the air clears the tiles and the bracket's caps by this much before it moves sideways. */
		const clear = (T + 3) * u;
		/** The lowest arc: one that is `clear` high when its letter starts across (LIFTED of the way in). */
		const base = clear / (4 * LIFTED * (1 - LIFTED));
		g.steps.forEach((step, si) => {
			const slowStep = si < (compact ? SLOW_COMPACT : SLOW).length;
			const fly = step.dur * (slowStep ? FLY : FLY_FAST);
			const span = (step.d + step.n - 1 - step.s) * T * u;
			/** Arc height per px of span: high enough to stack the letters, low enough to stay in the frame. */
			const lift = Math.max(0, Math.min(slowStep ? 0.65 : 0.35, (cap - base) / Math.max(1, span)));
			for (let j = 0; j < step.n; j++) {
				const dest = step.d + step.n - 1 - j;
				const src = step.s + j;
				const dx = (src - dest) * T * u;
				const peak = base + Math.abs(dx) * lift;
				// The outer letters leave first and all land together, so each is up before the next lifts.
				const launch = step.t0 + j * Math.min(slowStep ? STAGGER : STAGGER / 3, (0.3 * fly) / Math.max(1, step.n - 1));
				const air = step.t0 + fly - launch;
				sampled(
					chipEls[dest],
					launch,
					step.t0 + fly,
					(t) => {
						const k = (t - launch) / air;
						const f = Math.min(1, k / 0.85);
						const settle = k > 0.85 ? u * Math.sin((Math.PI * (k - 0.85)) / 0.15) : 0;
						// Straight up out of its tile, across only while it is clear of the row, straight down.
						const x = dx * (1 - easeInOut(Math.min(1, Math.max(0, (f - LIFTED) / (1 - 2 * LIFTED)))));
						const y = -peak * 4 * f * (1 - f) + settle;
						return { transform: `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)`, opacity: 1 };
					},
					'forwards'
				);
			}
			if (si === g.steps.length - 1) return;
			// Each bar hops over the letters it passes: straight up off its seam once the letters are past
			// their crossing (they only drop straight down after it), across once they have landed, and
			// down on its new seam as the next step's letters start to rise out of the window.
			const hop = (T + 4) * u;
			const next = g.steps[si + 1];
			const r0 = step.t0 + RISE * fly;
			const e = Math.min(r0 + HOP_MS, step.t0 + step.dur + 0.4 * next.dur);
			const ra = Math.max(step.t0 + fly, r0 + 0.3 * (e - r0));
			const ca = ra + 0.55 * (e - ra);
			const bar = (el: HTMLElement | undefined, from: number, to: number) =>
				sampled(
					el,
					r0,
					e,
					(t) => {
						const x = from + (to - from) * easeInOut((t - ra) / (ca - ra));
						const y = -hop * (t < ra ? easeInOut((t - r0) / (ra - r0)) : t > ca ? easeInOut((e - t) / (e - ca)) : 1);
						return { transform: `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)` };
					},
					'forwards'
				);
			bar(leftBarEl, si * T * u, (si + 1) * T * u);
			bar(rightBarEl, 2 * si * T * u, 2 * (si + 1) * T * u);
		});

		// The bracket lifts off the full tape, and the tape is yanked into the slot, its end running in.
		const lastY = -(bandTop + T + 8) * u;
		bracketEl?.animate(
			[
				{ transform: 'translate(0px, 0px)', easing: 'cubic-bezier(0.45, 0, 0.55, 1)' },
				{ transform: `translate(0px, ${lastY}px)` }
			],
			{ delay: m.lift, duration: LIFT, fill: 'forwards' }
		);
		const pull = (g.slot + 2) * u;
		for (const el of [bandEl, lettersEl])
			el?.animate(
				[
					{ transform: 'translateX(0px)', easing: fall },
					{ transform: `translateX(${pull}px)` }
				],
				{ delay: m.yank, duration: YANK, fill: 'forwards' }
			);

		// The gate unlatches with a jolt right, then rolls out to the left on its rail, slow at first, its
		// wheel turning with the travel.
		sampled(gateEl, m.jolt, m.gone, (t) => ({ transform: `translateX(${gateX(g, t).toFixed(2)}px)` }), 'forwards');
		const r = (COG_N / 2) * u;
		sampled(cogEl, m.jolt, m.gone, (t) => ({ rotate: `${((gateX(g, t) / r) * (180 / Math.PI)).toFixed(2)}deg` }), 'forwards');

		// The grit in the rack rides with the gate: the jolt shakes it up off the teeth and, as the gate
		// pulls away left, each grain lags behind on its arc and lands back on the rack, which carries it
		// out of the frame. It never leaves the steel, so nothing falls over the code.
		const end = m.gone;
		GRAINS.forEach((grain, i) => {
			const t0 = m.jolt + grain.at * 0.5 * JOLT + i * 25;
			sampled(
				grainEls[i],
				t0,
				t0 + DUST,
				(t) => {
					const k = (t - t0) / DUST;
					const y = -grain.up * u * 4 * k * (1 - k);
					return { transform: `translate(${(grain.dx * u * easeOut(k)).toFixed(2)}px, ${y.toFixed(2)}px)` };
				},
				'forwards'
			);
		});

		// The two hand overs, from finish events on the same clock as everything above.
		if (root) {
			const revealAt = root.animate([{ opacity: 1 }, { opacity: 1 }], { duration: m.reveal });
			revealAt.onfinish = reveal;
			const doneAt = root.animate([{ opacity: 1 }, { opacity: 1 }], { duration: end });
			doneAt.onfinish = finish;
		}
	}

	let started = false;
	let revealed = false;
	let done = false;
	function reveal() {
		if (revealed) return;
		revealed = true;
		onreveal?.();
	}
	function finish() {
		if (done) return;
		done = true;
		onopened();
	}
	$effect(() => {
		if (!opening || started || !w || !h) return;
		started = true;
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
			finish();
			return;
		}
		untrack(() => play(geo));
	});

	const bowArt = sprite(BOW_ART);
	const cogArt = sprite(COG);
</script>

<div bind:this={root} class="unwrap" class:opening bind:clientWidth={w} bind:clientHeight={h} style:--u="{geo.u}px" style:--faint={glowColor('cool', 0.5)} aria-hidden="true">
	{#if w && h}
		{@const g = geo}
		{@const px = (n: number) => `${n * g.u}px`}
		<div class="gate" bind:this={gateEl}>
			<svg class="steel" width={g.W * g.u} height={g.H * g.u} viewBox="0 0 {g.W} {g.H}">
				<rect class="plate" width={g.W} height={g.H} />
				<path class="seam" d={g.seam} />
				<path class="edge" d={g.edge} />
				<path class="rivet" d={g.rivet} />
				<!-- The lock's stile, its slot where the tape goes in, and the lamp's housing. -->
				<rect class="stile" x={g.slot - 4} y="0" width={g.W - g.slot + 4} height={g.H} />
				<rect class="seam" x={g.slot - 4} y="0" width="1" height={g.H} />
				<rect class="edge" x={g.slot - 3} y="0" width="1" height={g.H} />
				<rect class="rim" x={g.slot} y={g.bandTop - 2} width="3" height={g.T + 5} />
				<rect class="mouth" x={g.slot} y={g.bandTop - 1} width="2" height={g.T + 3} />
				<rect class="housing" x={g.slot - 1} y={g.bandTop - 7} width="4" height="4" />
				<rect class="rail" x="0" y={g.bottom - 2} width={g.W} height={g.H - g.bottom + 2} />
				<path class="teeth" d={g.teeth} />
				<rect class="side" x={g.W - 1} y="0" width="1" height={g.H} />
				<!-- The peg rail the bracket hangs from until it drops. -->
				<rect class="rim" x={g.rack.x} y={g.rack.y} width={g.rack.w} height="1" />
				<rect class="rivet" x={g.rack.x} y={g.rack.y - 1} width="1" height="1" />
				<rect class="rivet" x={g.rack.x + g.rack.w - 1} y={g.rack.y - 1} width="1" height="1" />
			</svg>
			<!-- Grit in the rack's teeth, which the jolt shakes up. -->
			{#each GRAINS as grain, i (i)}
				<span
					class="grain"
					bind:this={grainEls[i]}
					style:left="{Math.round((grain.at * w) / g.u) * g.u}px"
					style:top={px(g.bottom - 3 - grain.s)}
					style:width={px(grain.s)}
					style:height={px(grain.s)}
				></span>
			{/each}
			<span class="lamp" bind:this={lampEl} style:left={px(g.slot)} style:top={px(g.bandTop - 6)} style:width={px(2)} style:height={px(2)}></span>
			<div class="cog" bind:this={cogEl} style:left={px(g.cogX)} style:top={px(g.cogY)} style:width={px(COG_N)} style:height={px(COG_N)}>
				<svg width={COG_N * g.u} height={COG_N * g.u} viewBox="0 0 {COG_N} {COG_N}">
					<path class="cog-a" d={cogArt.a} />
					<path class="cog-b" d={cogArt.b} />
				</svg>
			</div>

			<!-- The tape, cut off where it goes into the slot. -->
			<div class="reel" style:width={px(g.slot)}>
				<div class="band" bind:this={bandEl} style:top={px(g.bandTop)} style:width={px(g.slot)} style:height={px(g.T + 1)}>
					<span class="stub" style:width={px(g.x0)} style:height={px(g.T)}></span>
					{#each { length: g.L }, i (i)}
						<span class="tile" style:left={px(g.x0 + i * g.T)} style:width={px(g.T - 1)} style:height={px(g.T)} style:font-size={px(g.T * 1.08)} style:line-height={px(g.T)}>
							{#if i < SEED.length}{SEED[i]}{/if}
						</span>
					{/each}
				</div>
				<div class="bracket" bind:this={bracketEl} style:transform="translate({g.parkX * g.u}px, {g.parkY * g.u}px)">
					<div class="peek">
						<span class="bar l" bind:this={leftBarEl} style:left={px(g.x0 - 1)} style:top={px(g.bandTop - 2)} style:height={px(g.T + 5)}></span>
						<span class="bar r" bind:this={rightBarEl} style:left={px(g.x0 + g.T - 3)} style:top={px(g.bandTop - 2)} style:height={px(g.T + 5)}></span>
					</div>
				</div>
				<div class="letters" bind:this={lettersEl}>
					{#each g.text as letter, p (p)}
						{#if p >= SEED.length}
							<span
								class="tile chip"
								bind:this={chipEls[p]}
								style:left={px(g.x0 + p * g.T)}
								style:top={px(g.bandTop)}
								style:width={px(g.T - 1)}
								style:height={px(g.T)}
								style:font-size={px(g.T * 1.08)} style:line-height={px(g.T)}>{letter}</span
							>
						{/if}
					{/each}
				</div>
			</div>

			<!-- The bow on the tape, and the tag hanging from it. -->
			<div class="bow" bind:this={bowEl} style:left={px(g.bowX)} style:top={px(g.bowY)}>
				<svg bind:this={bowArtEl} width={9 * g.bs * g.u} height={6 * g.bs * g.u} viewBox="0 0 9 6">
					<path class="bow-a" d={bowArt.a} />
					<path class="bow-b" d={bowArt.b} />
				</svg>
				{#if !compact}
					<div class="tag" bind:this={tagEl} style:left={px(4.5 * g.bs)} style:top={px(5 * g.bs)}>
						<div class="sway">
							<span class="string"></span>
							<span class="card" style:font-size="{Math.min(21.6, Math.max(15, 0.052 * Math.min(w, h)))}px">
								<span class="gt-warm">unwrap the code</span><span class="dim">spoilers inside</span>
							</span>
						</div>
					</div>
				{/if}
			</div>
		</div>
	{/if}
</div>

<style>
	.unwrap {
		position: absolute;
		inset: 0;
		overflow: hidden;
	}
	svg {
		display: block;
		shape-rendering: crispEdges;
	}

	.gate {
		position: absolute;
		inset: 0;
	}
	.steel {
		position: absolute;
		left: 0;
		top: 0;
	}
	/* Steel, dark enough for the replay's line to glow through. */
	.plate {
		fill: color-mix(in srgb, var(--line) 34%, var(--bg));
	}
	.stile {
		fill: color-mix(in srgb, var(--line) 46%, var(--bg));
	}
	.seam,
	.mouth {
		fill: var(--bg);
	}
	.edge {
		fill: color-mix(in srgb, var(--line) 70%, var(--bg));
	}
	.rivet,
	.rim,
	.teeth,
	.side {
		fill: var(--dim);
	}
	.housing,
	.rail {
		fill: var(--line);
	}

	.lamp {
		position: absolute;
		background: var(--dim);
	}

	.cog {
		position: absolute;
		transform-origin: 50% 50%;
	}
	.cog-a {
		fill: var(--dim);
	}
	.cog-b {
		fill: var(--bg);
	}

	.reel {
		position: absolute;
		left: 0;
		top: 0;
		bottom: 0;
		overflow: hidden;
	}
	.band {
		position: absolute;
		left: 0;
		background: var(--warm-b);
	}
	.letters {
		position: absolute;
		inset: 0;
	}
	.stub {
		position: absolute;
		left: 0;
		top: 0;
		background: var(--warm-a);
	}
	/* A tile of the tape: gold, a letter printed in dark ink. */
	.tile {
		position: absolute;
		top: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		background: var(--warm-a);
		color: var(--bg);
		font-family: var(--pixel);
		box-sizing: border-box;
	}
	.chip {
		opacity: 0;
	}

	.bracket,
	.peek {
		position: absolute;
		inset: 0;
	}
	/* The window: an ice bracket on the seams either side of the letters it copies. */
	.bar {
		position: absolute;
		width: calc(var(--u) * 3);
		box-sizing: border-box;
		border: var(--u) solid var(--cool-b);
	}
	.bar.l {
		border-right: 0;
	}
	.bar.r {
		border-left: 0;
	}

	.bow {
		position: absolute;
	}
	/* A dark outline an art pixel wide, so the gold bow reads on the gold tape. */
	.bow svg {
		transform-origin: 50% 100%;
		filter: drop-shadow(var(--u) 0 0 var(--bg)) drop-shadow(calc(var(--u) * -1) 0 0 var(--bg)) drop-shadow(0 var(--u) 0 var(--bg))
			drop-shadow(0 calc(var(--u) * -1) 0 var(--bg));
	}
	.bow-a {
		fill: var(--warm-a);
	}
	.bow-b {
		fill: var(--warm-b);
	}
	.tag {
		position: absolute;
		transform-origin: 0 0;
	}
	.sway {
		display: flex;
		flex-direction: column;
		align-items: center;
		translate: -50% 0;
	}
	.string {
		display: block;
		width: var(--u);
		height: calc(var(--u) * 4);
		background: var(--warm-b);
	}
	.card {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 1px;
		padding: var(--u) calc(var(--u) * 2.5);
		font-family: var(--pixel);
		line-height: 1;
		white-space: nowrap;
		background: var(--bg);
		border: 1px solid var(--warm-b);
		box-shadow: 0 0 calc(var(--u) * 2) color-mix(in srgb, var(--warm-b) 25%, transparent);
	}
	.card .dim {
		font-size: 0.8em;
	}

	.grain {
		position: absolute;
		background: color-mix(in srgb, var(--text) 55%, var(--dim));
	}

	@media (prefers-reduced-motion: no-preference) {
		/* Idle: the lamp breathes off, faint, off; the tag sways an art pixel in the mountain wind. Both
		   keep running on the click, so nothing snaps back: the scripted lamp takes over from the step it
		   shows, and the tag sways on as it falls. */
		.unwrap .lamp {
			animation: breathe 3200ms step-end infinite;
		}
		@keyframes breathe {
			0%,
			100% {
				background: var(--dim);
			}
			62%,
			80% {
				background: var(--faint);
			}
		}
		.unwrap .sway {
			animation: sway 2800ms step-end infinite;
		}
		@keyframes sway {
			0%,
			100% {
				translate: -50% 0;
			}
			40% {
				translate: calc(-50% + var(--u)) 0;
			}
			70% {
				translate: -50% 0;
			}
		}

		/* Hover: the bracket peeks down over the first tile and back, "start here". */
		:global(.present:hover) .unwrap:not(.opening) .peek,
		:global(.present:focus-visible) .unwrap:not(.opening) .peek {
			animation: peek 200ms ease-in-out;
		}
		@keyframes peek {
			0%,
			100% {
				translate: 0 0;
			}
			50% {
				translate: 0 calc(var(--u) * 2);
			}
		}
	}
</style>

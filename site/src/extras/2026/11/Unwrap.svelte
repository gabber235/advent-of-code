<script lang="ts">
	import { untrack } from 'svelte';
	import type { UnwrapProps } from '#lib/extras.js';
	import { clipInsets, NO_INSETS, type Insets } from '#lib/unwrap/clip.js';
	import { easeIn, easeInOut, easeOut, flareFilter, glowColor, glowFilter, textGlow } from '#lib/replay/index.js';

	/**
	 * Day 11, Sprawling Warehouse: the code sits in a dusty carton on a pallet, tied with the gold
	 * ribbon, its shipping label asking for bay 314. The bow hops off and the bands slip away; then the
	 * program runs by hand on the label. `+94` slides the register's needle up the scale; `>200: flip
	 * 264` swings the 200 gate's bar up (the needle is above it) and the needle leaps over the mirror
	 * line to its reflection; `<300: +50` brings the 300 gate's bar down on the needle (it is not below
	 * 300), the needle strains against it and the line greys. The needle sits on the bay's notch, the
	 * notch lights, a forklift's forks slide into the pallet, lift it with a shudder of dust, and drive
	 * the carton off to the left while the code powers on where it stood; the dust drifts down after it.
	 *
	 * The three lines and their numbers are fixed data (never the input); the needle's stops come from
	 * them. Everything rests on whole art pixels, sized from the panel.
	 *
	 * Every move is a Web Animation, so the year page's faster playback and the capture freeze hook
	 * reach it; `onreveal` and `onopened` come from finish events, never a timer.
	 *
	 * Beats (ms): the lamp's wash steps up 0 to 160, the bow hops off 80 to 480 while the bands slip
	 * (anticipation). Line 1 types 480 to 600, the needle glides 600 to 860. Line 2 types 900 to 1000,
	 * the 200 gate swings up 1000 to 1100, the needle leaps 1110 to 1350. Line 3 types 1380 to 1460, the
	 * 300 gate swings over 1460 to 1600, the needle strains 1620 to 1700 and the line greys at 1710. The
	 * notch lights 1760 to 2000. The forks slide in 2000 to 2300, the load lifts 2300 to 2420 and drives
	 * off 2420 to 3050 (`onreveal` at 2440). The dust shaken loose leaves the bottom by 3300 (`onopened`).
	 */
	let { opening, onopened, onreveal, compact = false }: UnwrapProps = $props();

	let w = $state(0);
	let h = $state(0);
	let root: HTMLElement | undefined = $state();

	/** In a comic panel the slanted frame cuts into the box: the label and the forklift keep inside it. */
	let clip: Insets = $state(NO_INSETS);
	$effect(() => {
		if (!compact || !root || !w || !h) return;
		clip = clipInsets(root);
	});

	/** The program, run by hand on the label: each line's text, its gate (if any), and what it does. */
	type Line = { text: string; gate: number | null; pass: boolean; op: (n: number) => number };
	const START = 120;
	const BAY = 314;
	const MIRROR = 264;
	const LINES: Line[] = [
		{ text: '+94', gate: null, pass: true, op: (n) => n + 94 },
		{ text: '>200: flip 264', gate: 200, pass: true, op: (n) => 2 * MIRROR - n },
		{ text: '<300: +50', gate: 300, pass: false, op: (n) => n + 50 }
	];
	/** Where the needle stands before each line and after the last: 120, 214, 314, 314. */
	const STOPS = LINES.reduce((at, line) => [...at, line.pass ? line.op(at[at.length - 1]) : at[at.length - 1]], [START]);
	const GATES = LINES.flatMap((line) => (line.gate === null ? [] : [line.gate]));
	/** The scale runs from LO to HI. */
	const LO = 100;
	const HI = 340;

	// The beats, in ms.
	const WASH = [0, 80, 160];
	const BOW = [80, 480];
	const BANDS = [120, 480];
	/** Each line: typing starts, typing ends (its move starts), its move ends. */
	const TYPE = [
		[480, 600],
		[900, 1000],
		[1380, 1460]
	];
	const GLIDE = [600, 860];
	const GATE_UP = [1000, 1100];
	const LEAP = [1110, 1350];
	/** The 300 gate swings up over its post, then falls onto the needle with a hard stop. */
	const GATE_OVER = [1460, 1560, 1600];
	const STRAIN = [1620, 1660, 1690];
	const GREY = 1710;
	const MATCH = [1760, 1800, 1850, 1900, 1960];
	const FORKS = [2000, 2300];
	const LIFT = [2300, 2420];
	const CARRY = [2420, 3050];
	const REVEAL = 2440;
	const END = 3300;
	/** Sampled moves take a keyframe this often, or ten per move when it is shorter. */
	const STEP = 10;

	/** The bow: `a` gold, `b` its darker folds. */
	const BOW_ART = ['.aa...aa.', 'abba.abba', '.aabbbaa.', '..abbba..', '.aa.b.aa.', 'aa..b..aa'];
	/** The needle, 5 by 7 art px, its tip on the scale. */
	const NEEDLE_ART = ['aaaaa', 'aaaaa', '.aaa.', '.aaa.', '..a..', '..a..', '..a..'];
	const cell = (x: number, y: number, cw = 1, ch = 1) => `M${x} ${y}h${cw}v${ch}h${-cw}z`;
	function sprite(rows: string[]): Record<string, string> {
		const paths: Record<string, string> = {};
		rows.forEach((row, j) =>
			[...row].forEach((key, i) => {
				if (key !== '.') paths[key] = (paths[key] ?? '') + cell(i, j);
			})
		);
		return paths;
	}
	/**
	 * The forklift from the side, facing right, wheels on the floor: `o` its yellow body, `s` the
	 * body's shade and the overhead guard, `t` tyres, `b` hubs, `k` the dark under the arches, an elf
	 * at the wheel (`r` hat, `f` face, `e` coat). Its mast (`m`) stands at the nose, taller than the
	 * guard; the beacon sits on the guard's roof.
	 */
	const TRUCK_ART = [
		'......................m.m',
		'......................mmm',
		'......................m.m',
		'......................m.m',
		'......................m.m',
		'......................m.m',
		'......................m.m',
		'......................m.m',
		'.ssssssssssssssssss...m.m',
		'..s..............s....m.m',
		'..s......r.......s....m.m',
		'..s.....rr.......s....m.m',
		'..s....rrrr......s....m.m',
		'..s....ffff......s....m.m',
		'..s....ffff..k...s....m.m',
		'..s....eeee.kkk..s....m.m',
		'..s...eeeeeee.k..s....m.m',
		'..s...seeee...k..s....m.m',
		'..s...seeee...k..s....m.m',
		'..s...ssssss..k..s....m.m',
		'..s...........k..s....m.m',
		'sooooooooooooooooooooommm',
		'ssoooooooooooooooooooom.m',
		'sssooooooooooooooooooom.m',
		'sssooooooooooooooooooom.m',
		'sssooooooooooooooooooommm',
		'ssssssssssoooosssssssso..',
		'sssktttttkssssktttttks...',
		'ssstttttttsssstttttttss..',
		'ssstttbtttsssstttbttts...',
		'...ttbbbtt....ttbbbtt....',
		'...tttbttt....tttbttt....',
		'...ttttttt....ttttttt....',
		'....ttttt......ttttt.....'
	];
	const TRUCK_W = TRUCK_ART[0].length;
	const TRUCK_H = TRUCK_ART.length;
	const bowArt = sprite(BOW_ART);
	const needleArt = sprite(NEEDLE_ART).a;
	const truckArt = sprite(TRUCK_ART);

	/** How high the needle leaps over the mirror line, how tall the line is, and how long a gate's bar is, in art px. */
	const RISE = 8;
	const MIRROR_H = 6;
	const ARM = 9;

	const geo = $derived.by(() => {
		const ins = compact ? clip : NO_INSETS;
		const aw = w - ins.l - ins.r;
		const ah = h - ins.t - ins.b;
		/** One art pixel in screen pixels. */
		const u = Math.max(2, Math.round(Math.min(w, h) / 120));
		const snap = (n: number) => Math.round(n / u) * u;
		const clamp = (lo: number, n: number, hi: number) => Math.max(lo, Math.min(hi, Math.round(n)));
		const floor = h - ins.b;
		/** The pallet's height, its top deck, the fork slot under it. */
		const P = 10 * u;
		const deck = 3 * u;
		const slot = 5 * u;

		// The shipping label.
		const LW = snap(Math.min(0.84 * aw, 420));
		const border = u;
		const IW = LW - 2 * border;
		const pad = (compact ? 2 : 3) * u;
		const hdrFs = compact ? 14 : clamp(15, 4.6 * u, 24);
		const listFs = clamp(14, 4 * u, 20);
		const tickFs = clamp(13, 3.4 * u, 17);
		const hdrH = hdrFs + 2 * u;
		const listY = pad + hdrH + 2 * u;
		const listH = compact ? 0 : LINES.length * listFs + 2 * u;
		/** The scale's baseline, from the label's inside top. */
		const baseY = listY + listH + (NEEDLE_ART.length + RISE + 1) * u;
		const tickY = baseY + u + ARM * u + u;
		const LH = tickY + tickFs + pad + 2 * border;
		const scaleL = pad + 2 * u;
		const scaleW = snap(IW - 2 * scaleL);
		/** A value's place on the scale, on whole art pixels, from the label's inside left. */
		const sx = (v: number) => scaleL + snap(((v - LO) / (HI - LO)) * scaleW);
		const lx = snap(ins.l + (aw - LW) / 2);
		// The label sits high in the panel, where the reader is looking; a panel far taller than wide
		// keeps it in its upper part.
		const eh = compact ? ah : Math.min(ah, Math.max(340, 1.5 * aw));
		const ly = ins.t + snap(Math.max(3 * u, eh * (compact ? 0.05 : 0.07)));

		// The ribbon crosses below the label, the bow where the bands cross.
		const cx = snap(lx + LW / 2);
		const bandY = ly + LH + 4 * u;

		// The pallet: the forks slide into the first slot from the left, up to the middle block. The
		// truck stands on the floor in front of the pallet's left end, its mast at its nose.
		const mid = snap(ins.l + 0.46 * aw);
		const tineY = floor - P + deck + 2 * u;
		const truckX = ins.l + u;
		/** The truck's own art pixel: bigger than the label's in a big panel, so it reads at its size. */
		/** Its mast stays below the label, so it never crosses it. */
		const tu = Math.max(u, Math.min(Math.round(w / 72), Math.round(h / (TRUCK_H * 2.6)), Math.floor((floor - ly - LH - 2 * u) / TRUCK_H)));
		const truckTop = floor - TRUCK_H * tu;
		const carriageX = truckX + TRUCK_W * tu + u;
		const tineX = carriageX + 2 * u;
		const tineEnd = Math.max(mid - u, tineX + 6 * u);
		/** Where the forklift waits, wholly out of frame to the left, until it drives its forks in. */
		const inFrom = -(tineEnd + u);

		// The dust on the carton's top edge and on the label's top edge.
		const dust: { x: number; y: number; s: number }[] = [];
		for (let i = 0; i < 9; i++) dust.push({ x: snap(ins.l + aw * (0.06 + 0.11 * i + (i % 3) * 0.013)), y: ins.t + ((i * 5) % 4) * u + u, s: i % 4 === 1 ? 2 : 1 });
		for (const f of [0.16, 0.41, 0.63, 0.86]) dust.push({ x: snap(lx + LW * f), y: ly - u, s: f === 0.41 ? 2 : 1 });

		return { u, P, deck, slot, floor, LW, LH, IW, border, pad, hdrFs, listFs, tickFs, hdrH, listY, baseY, tickY, scaleL, scaleW, sx, lx, ly, cx, bandY, mid, tineY, truckX, tu, truckTop, carriageX, tineX, tineEnd, inFrom, dust };
	});

	let rigEl: HTMLElement | undefined = $state();
	let liftEl: HTMLElement | undefined = $state();
	let loadEl: HTMLElement | undefined = $state();
	let carriageEl: HTMLElement | undefined = $state();
	let mastEl: HTMLElement | undefined = $state();
	let beaconEl: SVGRectElement | undefined = $state();
	let washEl: HTMLElement | undefined = $state();
	let bayEl: HTMLElement | undefined = $state();
	let drumEls: HTMLElement[] = $state([]);
	let rowEls: HTMLElement[] = $state([]);
	/** Each line's character cells (and one past the end, for the cursor), and the glyphs in them. */
	let cellEls: HTMLElement[][] = $state(LINES.map(() => []));
	let glyphEls: HTMLElement[][] = $state(LINES.map(() => []));
	let needleEl: HTMLElement | undefined = $state();
	let mirrorEl: SVGSVGElement | undefined = $state();
	let notchEl: SVGSVGElement | undefined = $state();
	let armEls: HTMLElement[] = $state([]);
	let dustEls: HTMLElement[] = $state([]);
	let bowEl: HTMLElement | undefined = $state();
	let bowArtEl: SVGSVGElement | undefined = $state();
	let tagEl: HTMLElement | undefined = $state();
	let hBandEl: HTMLElement | undefined = $state();
	let vBandEl: HTMLElement | undefined = $state();

	/** One Web Animation from `from` to `to` ms, a keyframe every STEP ms from `pose`. */
	function sampled(el: Element | undefined, from: number, to: number, pose: (t: number) => Keyframe, fill: FillMode = 'both') {
		if (!el) return;
		const frames: Keyframe[] = [];
		const step = Math.min(STEP, (to - from) / 10);
		for (let t = from; t < to - 1e-6; t += step) frames.push({ ...pose(t), offset: (t - from) / (to - from) });
		frames.push({ ...pose(to), offset: 1 });
		return el.animate(frames, { delay: from, duration: to - from, fill });
	}

	/** A run of held values from 0 to END: each holds from its time until the next one's. */
	function held(el: Element | undefined, at: [number, Keyframe][]) {
		if (!el) return;
		const frames = at.map(([t, k]) => ({ ...k, offset: t / END, easing: 'step-end' }));
		return el.animate(frames, { duration: END, fill: 'both' });
	}

	const share = (t: number, [a, b]: number[]) => Math.max(0, Math.min(1, (t - a) / (b - a)));
	const deg = (r: number) => (r * 180) / Math.PI;

	/** Starts every motion at once, on the moment the unwrap starts. */
	function play(g: typeof geo) {
		const { u } = g;
		const fall = 'cubic-bezier(0.55, 0, 1, 0.45)';

		// The lamp's wash steps from faint up to lit and stays.
		held(washEl, [
			[WASH[0], { opacity: 0.5 }],
			[WASH[1], { opacity: 0.75 }],
			[WASH[2], { opacity: 1 }],
			[END, { opacity: 1 }]
		]);

		// The bow is soft: it squashes, hops up and off to the left, stretching, and falls out of the
		// frame with the tag hanging from it.
		const [b0, b1] = BOW;
		const hop = 10 * u;
		sampled(bowEl, b0, b1, (t) => {
			const k = (t - b0) / (b1 - b0);
			const up = Math.min(1, k / 0.35);
			const drop = Math.max(0, (k - 0.35) / 0.65);
			const y = k < 0.12 ? 0 : k < 0.35 ? -hop * easeOut((k - 0.12) / 0.23) : -hop + (h - g.bandY + hop + 220) * easeIn(drop);
			return { transform: `translate(${(-6 * u * easeOut(up) - 5 * u * drop).toFixed(2)}px, ${y.toFixed(2)}px)` };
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
		// The bands slip off their edges: the across band to the right, the down band down. Freed of the
		// bow each first springs back an art pixel (its slack), then slides off under its own weight.
		const slack = (axis: 'X' | 'Y', far: number): Keyframe[] => [
			{ offset: 0, transform: `translate${axis}(0px)`, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
			{ offset: 0.18, transform: `translate${axis}(${-u}px)`, easing: fall },
			{ offset: 1, transform: `translate${axis}(${far}px)` }
		];
		hBandEl?.animate(slack('X', w + 8), {
			delay: BANDS[0],
			duration: BANDS[1] - BANDS[0],
			fill: 'both'
		});
		vBandEl?.animate(slack('Y', h + 8), {
			delay: BANDS[0] + 40,
			duration: BANDS[1] - BANDS[0] - 40,
			fill: 'both'
		});
		// Once off the edge the bands are gone: the carry later drives the load left, and the across
		// band, which slipped off to the right inside it, would come back into the frame.
		for (const el of [hBandEl, vBandEl])
			held(el, [
				[0, { visibility: 'visible' }],
				[BANDS[1], { visibility: 'hidden' }],
				[END, { visibility: 'hidden' }]
			]);

		// Each line types in a whole character a step. The cursor is the cell of the next character,
		// lit, so it always sits right after the typed text on the glyphs' own advances; a cell after
		// the last character holds it until the line's move starts. The line that does nothing greys.
		LINES.forEach((line, i) => {
			const [t0, t1] = TYPE[i];
			const n = line.text.length;
			const step = (t1 - t0) / n;
			const cells = cellEls[i] ?? [];
			const glyphs = glyphEls[i] ?? [];
			for (let k = 0; k <= n; k++) {
				const on = t0 + k * step;
				const off = k < n ? on + step : t1 + 40;
				held(cells[k], [
					[0, { background: 'transparent' }],
					[on, { background: 'var(--cool-a)' }],
					[off, { background: 'transparent' }],
					[END, { background: 'transparent' }]
				]);
				if (k < n)
					held(glyphs[k], [
						[0, { visibility: 'hidden' }],
						[off, { visibility: 'visible' }],
						[END, { visibility: 'visible' }]
					]);
			}
			if (!line.pass)
				held(rowEls[i], [
					[0, { color: 'var(--text)' }],
					[GREY, { color: 'color-mix(in srgb, var(--text) 50%, var(--dim))' }],
					[GREY + 50, { color: 'var(--dim)' }],
					[END, { color: 'var(--dim)' }]
				]);
		});

		// The needle: a glide with slow in and out, a leap over the mirror line on an arc, then it strains
		// up against the 300 gate's bar and is pushed back down.
		/** How far the needle strains against the 300 bar, 0 to 1 and back. */
		const strain = (t: number) => (t < STRAIN[1] ? easeIn(share(t, [STRAIN[0], STRAIN[1]])) : 1 - share(t, [STRAIN[1], STRAIN[2]]));
		const x0 = g.sx(START);
		const xAt = (v: number) => g.sx(v) - x0;
		sampled(needleEl, GLIDE[0], STRAIN[2], (t) => {
			let x = xAt(STOPS[0]);
			let y = 0;
			if (t <= GLIDE[1]) x = xAt(STOPS[0]) + (xAt(STOPS[1]) - xAt(STOPS[0])) * easeInOut(share(t, GLIDE));
			else if (t <= LEAP[1]) {
				const p = share(t, LEAP);
				x = xAt(STOPS[1]) + (xAt(STOPS[2]) - xAt(STOPS[1])) * easeInOut(p);
				y = -RISE * u * 4 * p * (1 - p);
			} else {
				// `+50` pushes it on to the right: it shoves forward and up against the bar and is held.
				const s = strain(t);
				x = xAt(STOPS[3]) + s * u;
				y = -2 * s * u;
			}
			return { transform: `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)` };
		});

		// The register's drums roll with the needle, each the short way forward.
		const digits = (n: number) => [Math.floor(n / 100) % 10, Math.floor(n / 10) % 10, n % 10];
		const rolled = STOPS.slice(0, 3).reduce<number[][]>((acc, n, k) => {
			const d = digits(n);
			if (k === 0) return [d];
			const prev = acc[acc.length - 1];
			return [...acc, d.map((v, j) => prev[j] + ((v - (prev[j] % 10) + 10) % 10))];
		}, []);
		drumEls.forEach((el, j) =>
			sampled(el, GLIDE[0], LEAP[1], (t) => {
				const k = t <= GLIDE[1] ? rolled[0][j] + (rolled[1][j] - rolled[0][j]) * easeInOut(share(t, GLIDE)) : t < LEAP[0] ? rolled[1][j] : rolled[1][j] + (rolled[2][j] - rolled[1][j]) * easeInOut(share(t, LEAP));
				return { transform: `translateY(${(-k * g.hdrFs).toFixed(2)}px)` };
			})
		);

		// The mirror line steps lit as the needle passes over it, then back to faint.
		const over = LEAP[0] + (LEAP[1] - LEAP[0]) / 2;
		held(mirrorEl, [
			[0, { opacity: 0.5, filter: 'none' }],
			[over - 60, { opacity: 1, filter: 'none' }],
			[over - 20, { opacity: 1, filter: glowFilter('violet', 0.6) }],
			[over + 40, { opacity: 1, filter: 'none' }],
			[over + 90, { opacity: 0.5, filter: 'none' }],
			[END, { opacity: 0.5, filter: 'none' }]
		]);

		// The gates: each bar hangs down at rest and steps up from dim as its line runs. The 200 bar
		// swings round to point up (the needle is above 200); the 300 bar swings up over its post and
		// falls onto the needle's head with a hard stop, then rides the needle's strain.
		const hinge = (v: number) => ({ x: g.sx(v) + u / 2, y: g.baseY + u / 2 });
		const lean = (s: number) => {
			const hg = hinge(300);
			const dx = g.sx(BAY) - 2 * u + s * u - hg.x;
			const dy = hg.y - (g.baseY - NEEDLE_ART.length * u - 2 * s * u);
			return 360 - deg(Math.atan2(dy, dx) + Math.asin(Math.min(1, u / 2 / Math.hypot(dx, dy))));
		};
		GATES.forEach((v, i) => {
			const el = armEls[i];
			const t0 = v === 200 ? GATE_UP[0] : GATE_OVER[0];
			held(el, [
				[0, { background: 'var(--dim)' }],
				[t0 - 40, { background: 'color-mix(in srgb, var(--dim) 50%, var(--text))' }],
				[t0, { background: 'var(--text)' }],
				[END, { background: 'var(--text)' }]
			]);
		});
		const arm200 = armEls[GATES.indexOf(200)];
		const arm300 = armEls[GATES.indexOf(300)];
		// It swings a little past upright and settles back (follow through).
		arm200?.animate(
			[
				{ offset: 0, transform: 'rotate(90deg)', easing: 'cubic-bezier(0.45, 0, 0.55, 1)' },
				{ offset: 0.75, transform: 'rotate(282deg)', easing: 'ease-in-out' },
				{ offset: 1, transform: 'rotate(270deg)' }
			],
			{ delay: GATE_UP[0], duration: GATE_UP[1] - GATE_UP[0] + 40, fill: 'both' }
		);
		const shut = lean(0);
		sampled(arm300, GATE_OVER[0], STRAIN[2], (t) => {
			let a = 90;
			if (t <= GATE_OVER[1]) a = 90 + 180 * easeInOut(share(t, [GATE_OVER[0], GATE_OVER[1]]));
			else if (t <= GATE_OVER[2]) a = 270 + (shut - 270) * easeIn(share(t, [GATE_OVER[1], GATE_OVER[2]]));
			else a = lean(strain(t));
			return { transform: `rotate(${a.toFixed(2)}deg)` };
		});

		// The bay's notch: off, then a step at a time up to a flare and back to bright; the bay number
		// on the label glows warm with it.
		const bright = glowFilter('warm', 1);
		held(notchEl, [
			[0, { color: 'var(--dim)', filter: 'none' }],
			[MATCH[0], { color: glowColor('warm', 0.5), filter: 'none' }],
			[MATCH[1], { color: 'var(--warm-a)', filter: 'none' }],
			[MATCH[2], { color: 'var(--warm-a)', filter: bright }],
			[MATCH[3], { color: 'var(--warm-a)', filter: `${bright} ${flareFilter(1.35)}` }],
			[MATCH[4], { color: 'var(--warm-a)', filter: bright }],
			[END, { color: 'var(--warm-a)', filter: bright }]
		]);
		held(bayEl, [
			[0, { color: 'var(--text)', textShadow: 'none' }],
			[MATCH[1], { color: 'color-mix(in srgb, var(--text) 50%, var(--warm-a))', textShadow: 'none' }],
			[MATCH[2], { color: 'var(--warm-a)', textShadow: textGlow('warm', { level: 0.5 }) }],
			[MATCH[3], { color: 'var(--warm-a)', textShadow: textGlow('warm') }],
			[END, { color: 'var(--warm-a)', textShadow: textGlow('warm') }]
		]);

		// The forklift: mast and carriage come in from the left edge, easing out, and the forks stop in
		// the slot with a bump of an art pixel; its beacon blinks in steps.
		const forks: Keyframe[] = [
			{ offset: 0, transform: `translateX(${g.inFrom}px)`, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
			{ offset: 0.85, transform: `translateX(${u}px)`, easing: 'ease-out' },
			{ offset: 1, transform: 'translateX(0px)' }
		];
		for (const el of [carriageEl, mastEl]) el?.animate(forks, { delay: FORKS[0], duration: FORKS[1] - FORKS[0], fill: 'both' });
		const blink: [number, Keyframe][] = [[0, { fill: 'var(--dim)', opacity: 0 }]];
		for (let t = FORKS[0]; t < CARRY[1]; t += 240)
			blink.push(
				[t, { fill: 'var(--dim)', opacity: 1 }],
				[t + 40, { fill: glowColor('hot', 0.5), opacity: 1 }],
				[t + 80, { fill: 'var(--warm-b)', opacity: 1 }],
				[t + 160, { fill: glowColor('hot', 0.5), opacity: 1 }]
			);
		blink.push([END, { fill: 'var(--dim)', opacity: 1 }]);
		held(beaconEl, blink);

		// The lift: the load and the forks rise two art pixels, slowly, as if heavy.
		liftEl?.animate([{ transform: 'translateY(0px)' }, { transform: `translateY(${-2 * u}px)` }], {
			delay: LIFT[0],
			duration: LIFT[1] - LIFT[0],
			easing: 'cubic-bezier(0.45, 0, 0.55, 1)',
			fill: 'both'
		});
		// The carry: everything drives off to the left, slow to start, then gone; the carton lags an art
		// pixel back on the forks as it starts and settles home, in whole art pixel steps so it stays
		// crisp.
		rigEl?.animate([{ transform: 'translateX(0px)', easing: fall }, { transform: `translateX(${-(w + 4 * u)}px)` }], {
			delay: CARRY[0],
			duration: CARRY[1] - CARRY[0],
			fill: 'both'
		});
		loadEl?.animate(
			[
				{ offset: 0, transform: 'translateX(0px)', easing: 'step-end' },
				{ offset: 0.1, transform: `translateX(${u}px)`, easing: 'step-end' },
				{ offset: 0.45, transform: 'translateX(0px)' },
				{ offset: 1, transform: 'translateX(0px)' }
			],
			{ delay: CARRY[0], duration: CARRY[1] - CARRY[0], fill: 'both' }
		);

		// The dust rises with the load and shudders loose, then drifts down a little sideways over the
		// code and leaves by the bottom edge; the last speck goes at END.
		g.dust.forEach((d, i) => {
			const n = g.dust.length;
			const start = CARRY[0] + (i % 5) * 30;
			const stop = END - ((n - 1 - i) * 47) % 180;
			const side = (i % 2 ? 1 : -1) * (2 + (i % 3)) * u;
			const dist = h + 2 * u - d.y;
			sampled(dustEls[i], LIFT[0], stop, (t) => {
				if (t < LIFT[1]) {
					const p = share(t, LIFT);
					const shake = Math.floor(p * 6) % 2 ? u : 0;
					return { transform: `translate(${(i % 2 ? shake : -shake).toFixed(2)}px, ${(-2 * u * easeInOut(p)).toFixed(2)}px)` };
				}
				if (t < start) return { transform: `translate(0px, ${-2 * u}px)` };
				const p = share(t, [start, stop]);
				return { transform: `translate(${(side * easeOut(p)).toFixed(2)}px, ${(-2 * u + (dist + 2 * u) * (0.3 * p + 0.7 * p * p)).toFixed(2)}px)` };
			});
		});

		// The two hand overs, from finish events on the same clock as everything above.
		if (root) {
			const revealAt = root.animate([{ opacity: 1 }, { opacity: 1 }], { duration: REVEAL });
			revealAt.onfinish = reveal;
			const doneAt = root.animate([{ opacity: 1 }, { opacity: 1 }], { duration: END });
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

	/** The scale's small ticks, every 20; the gates stand at their own values. */
	const TICKS = Array.from({ length: (HI - LO) / 20 + 1 }, (_, i) => LO + 20 * i).filter((v) => !GATES.includes(v));
</script>

<div bind:this={root} class="unwrap" class:opening bind:clientWidth={w} bind:clientHeight={h} style:--u="{geo.u}px" aria-hidden="true">
	{#if w && h}
		{@const g = geo}
		{@const px = (n: number) => `${n * g.u}px`}
		<div class="rig" bind:this={rigEl}>
			<div class="lift" bind:this={liftEl}>
				<div class="load" bind:this={loadEl} style:transform-origin="{g.tineX}px {g.floor - g.P}px">
					<!-- The carton: dark board with its flutes, packing tape on the top seam, the lamp's wash from above. -->
					<div class="carton" style:bottom="{h - g.floor + g.P}px"></div>
					<span class="tape" style:height={px(5)}></span>
					<span class="wash" bind:this={washEl}></span>
					<span class="shade" style:width={px(2)} style:bottom="{h - g.floor + g.P}px"></span>

					<!-- The ribbon: the down band under the label, the across band below it. -->
					<span class="band v" bind:this={vBandEl} style:left="{g.cx - 2 * g.u}px" style:width={px(4)} style:bottom="{h - g.floor + g.P}px"></span>
					<span class="band h" bind:this={hBandEl} style:top="{g.bandY - 2 * g.u}px" style:height={px(4)}></span>

					<!-- The shipping label: the bay, the register, the program, the scale. -->
					<div
						class="label"
						style:left="{g.lx}px"
						style:top="{g.ly}px"
						style:width="{g.LW}px"
						style:height="{g.LH}px"
						style:border-width="{g.border}px"
					>
						<span class="bay" bind:this={bayEl} style:left="{g.pad}px" style:top="{g.pad + g.u}px" style:font-size="{g.hdrFs}px">{compact ? BAY : `BAY ${BAY}`}</span>
						<span class="register" style:right="{g.pad}px" style:top="{g.pad}px" style:font-size="{g.hdrFs}px" style:padding="{g.u - 1}px {g.u}px">
							{#each [0, 1, 2] as j (j)}
								<span class="drum" style:height="{g.hdrFs}px">
									<span class="strip" bind:this={drumEls[j]} style:transform="translateY({-Number(String(START).padStart(3, '0')[j]) * g.hdrFs}px)">
										{#each Array.from({ length: 20 }, (_, k) => k % 10) as d, k (k)}
											<span style:height="{g.hdrFs}px">{d}</span>
										{/each}
									</span>
								</span>
							{/each}
						</span>

						{#if !compact}
							{#each LINES as line, i (i)}
								<span class="row" bind:this={rowEls[i]} style:left="{g.pad}px" style:top="{g.listY + i * g.listFs}px" style:font-size="{g.listFs}px" style:line-height="{g.listFs}px">
									{#each [...line.text, ' '] as c, k (k)}<span class="cell" bind:this={cellEls[i][k]}><span class="glyph" bind:this={glyphEls[i][k]}>{c}</span></span>{/each}
								</span>
							{/each}
						{/if}

						<!-- The scale. -->
						<span class="baseline" style:left="{g.scaleL}px" style:width="{g.scaleW + g.u}px" style:top="{g.baseY}px" style:height={px(1)}></span>
						{#each TICKS as v (v)}
							<span class="tick" style:left="{g.sx(v)}px" style:top="{g.baseY + g.u}px" style:width={px(1)} style:height={px(v === LO ? 2 : 1)}></span>
						{/each}
						{#each [LO, ...GATES] as v (v)}
							<span class="num" style:left="{g.sx(v) + g.u / 2}px" style:top="{g.tickY}px" style:font-size="{g.tickFs}px">{v}</span>
						{/each}
						<svg class="mirror" bind:this={mirrorEl} style:left="{g.sx(MIRROR)}px" style:top="{g.baseY - MIRROR_H * g.u}px" width={px(1)} height={px(MIRROR_H)} viewBox="0 0 1 {MIRROR_H}">
							<path d={Array.from({ length: MIRROR_H / 2 }, (_, k) => cell(0, 2 * k)).join('')} />
						</svg>
						<svg class="notch" bind:this={notchEl} style:left="{g.sx(BAY) - g.u}px" style:top="{g.baseY + g.u}px" width={px(3)} height={px(2)} viewBox="0 0 3 2">
							<path d="M0 0h3v1h-3zM1 1h1v1h-1z" />
						</svg>
						{#each GATES as v, i (v)}
							<span class="arm" bind:this={armEls[i]} style:left="{g.sx(v) + g.u / 2}px" style:top="{g.baseY}px" style:width={px(ARM)} style:height={px(1)}></span>
							<span class="pin" style:left="{g.sx(v) - g.u / 2}px" style:top="{g.baseY - g.u / 2}px" style:width={px(2)} style:height={px(2)}></span>
						{/each}
						<span class="needle" bind:this={needleEl} style:left="{g.sx(START) - 2 * g.u}px" style:top="{g.baseY - NEEDLE_ART.length * g.u}px">
							<svg class="needle-art" width={px(5)} height={px(NEEDLE_ART.length)} viewBox="0 0 5 {NEEDLE_ART.length}"><path d={needleArt} /></svg>
						</span>
					</div>

					<!-- The pallet: a top deck, the fork slots under it, a middle and an end block. -->
					<svg class="pallet" style:top="{g.floor - g.P}px" width={w} height={g.P} viewBox="0 0 {w} {g.P}">
						<rect class="slot" x="0" y={g.deck} width={w} height={g.slot} />
						<rect class="deck" x="0" y="0" width={w} height={g.deck} />
						{#each Array.from({ length: Math.ceil(w / (12 * g.u)) }, (_, k) => k) as k (k)}
							<rect class="seam" x={k * 12 * g.u} y="0" width={g.u} height={g.deck} />
						{/each}
						<rect class="block" x={g.mid} y={g.deck} width={5 * g.u} height={g.slot} />
						<rect class="block" x={w - 5 * g.u} y={g.deck} width={5 * g.u} height={g.slot} />
						<rect class="board" x="0" y={g.deck + g.slot} width={w} height={g.P - g.deck - g.slot} />
					</svg>

					<!-- The bow where the bands cross, and the tag hanging from it; drawn after the pallet, so
					     the falling bow and tag pass in front of it on their way out of the bottom. -->
					<div class="bow" bind:this={bowEl} style:left="{g.cx - 4.5 * g.u}px" style:top="{g.bandY - 3 * g.u}px">
						<svg bind:this={bowArtEl} width={px(9)} height={px(6)} viewBox="0 0 9 6">
							<path class="bow-a" d={bowArt.a} />
							<path class="bow-b" d={bowArt.b} />
						</svg>
						{#if !compact}
							<div class="tag" bind:this={tagEl} style:left={px(4.5)} style:top={px(5)}>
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

				<!-- The forklift's carriage and its fork, lifted with the load. -->
				<div class="carriage" bind:this={carriageEl} style:transform="translateX({g.inFrom}px)">
					<span class="plate" style:left="{g.carriageX}px" style:top="{g.truckTop + 10 * g.tu}px" style:width={px(2)} style:height="{g.tineY + 2 * g.u - g.truckTop - 10 * g.tu}px"></span>
					<span class="tine" style:left="{g.tineX}px" style:top="{g.tineY}px" style:width="{g.tineEnd - g.tineX}px" style:height={px(2)}></span>
				</div>
			</div>

			<!-- The forklift: its body, cab, driver, wheels and mast, with the beacon on the guard's roof;
			     it stays on the floor while the forks lift. -->
			<div class="mast" bind:this={mastEl} style:transform="translateX({g.inFrom}px)">
				<svg style:left="{g.truckX}px" style:top="{g.truckTop}px" width={TRUCK_W * g.tu} height={TRUCK_H * g.tu} viewBox="0 0 {TRUCK_W} {TRUCK_H}">
					{#each Object.entries(truckArt) as [key, d] (key)}
						<path class="truck-{key}" {d} />
					{/each}
					<rect class="beacon" bind:this={beaconEl} x="8" y="6" width="3" height="2" />
				</svg>
			</div>
		</div>

		<!-- The dust on the carton's top edge and the label's; it is shaken loose as the load lifts. -->
		{#each g.dust as d, i (i)}
			<span class="dust" bind:this={dustEls[i]} style:left="{d.x}px" style:top="{d.y}px" style:width={px(d.s)} style:height={px(1)}></span>
		{/each}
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
	.rig,
	.lift,
	.load,
	.carriage,
	.mast {
		position: absolute;
		inset: 0;
	}
	.mast > svg,
	.pallet {
		position: absolute;
		left: 0;
		overflow: visible;
	}

	/* Dark board with faint vertical flutes, dark enough for the replay's line to glow through. */
	.carton {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		background-color: color-mix(in srgb, var(--line) 28%, var(--bg));
		background-image: repeating-linear-gradient(
			90deg,
			color-mix(in srgb, var(--line) 55%, var(--bg)) 0 var(--u),
			transparent var(--u) calc(var(--u) * 7)
		);
	}
	.tape {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		background: color-mix(in srgb, var(--dim) 38%, var(--bg));
		border-bottom: var(--u) solid color-mix(in srgb, var(--dim) 22%, var(--bg));
		box-sizing: border-box;
	}
	/* The hanging lamp's light on the upper third, out of frame above. */
	.wash {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 36%;
		opacity: 0.5;
		background: linear-gradient(to bottom, color-mix(in srgb, var(--warm-a) 13%, transparent), transparent);
		pointer-events: none;
	}
	/* The carton's right side, away from the light. */
	.shade {
		position: absolute;
		right: 0;
		top: 0;
		background: color-mix(in srgb, var(--bg) 70%, transparent);
	}

	.band {
		position: absolute;
		background: var(--warm-a);
	}
	.band.h {
		left: 0;
		right: 0;
		border-bottom: var(--u) solid var(--warm-b);
		box-sizing: border-box;
	}
	.band.v {
		top: 0;
		border-right: var(--u) solid var(--warm-b);
		box-sizing: border-box;
	}

	.label {
		position: absolute;
		box-sizing: border-box;
		background: var(--bg);
		border: solid var(--text);
		font-family: var(--pixel);
		line-height: 1;
		color: var(--text);
	}
	.label > * {
		position: absolute;
	}
	.bay {
		white-space: nowrap;
	}
	.register {
		display: flex;
		border: 1px solid var(--dim);
	}
	.drum {
		display: block;
		width: 1ch;
		overflow: hidden;
	}
	.strip {
		display: flex;
		flex-direction: column;
	}
	.strip > span {
		display: block;
		text-align: center;
	}
	.row {
		white-space: pre;
		color: var(--text);
	}
	/* A character cell: its glyph shows once typed; the cell itself lights as the cursor. */
	.glyph {
		visibility: hidden;
	}
	.baseline,
	.tick {
		background: var(--dim);
	}
	.num {
		color: var(--dim);
		translate: -50% 0;
		white-space: nowrap;
	}
	.mirror path {
		fill: var(--violet-a);
	}
	.mirror {
		opacity: 0.5;
	}
	.notch {
		color: var(--dim);
	}
	.notch path {
		fill: currentColor;
	}
	.arm {
		background: var(--dim);
		transform-origin: 0 50%;
		transform: rotate(90deg);
	}
	.pin {
		background: var(--dim);
	}
	.needle path {
		fill: var(--cool-b);
	}

	.bow {
		position: absolute;
	}
	/* A dark outline an art pixel wide, so the gold bow reads on the gold bands. */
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

	.slot {
		fill: var(--bg);
	}
	.deck,
	.block {
		fill: var(--dim);
	}
	.seam,
	.board {
		fill: var(--line);
	}

	.plate,
	.tine {
		position: absolute;
		background: var(--text);
	}
	/* The truck: warehouse yellow from the warm ramp, shade and guard in hot, rubber dark, mast dim. */
	.truck-o {
		fill: var(--warm-a);
	}
	.truck-s {
		fill: var(--warm-b);
	}
	.truck-t,
	.truck-k {
		fill: var(--line);
	}
	.truck-b,
	.truck-m {
		fill: var(--dim);
	}
	.truck-r {
		fill: var(--red-a);
	}
	.truck-f {
		fill: var(--text);
	}
	.truck-e {
		fill: var(--cool-mid);
	}
	.beacon {
		fill: var(--dim);
		opacity: 0;
	}

	.dust {
		position: absolute;
		background: var(--dim);
	}

	@media (prefers-reduced-motion: no-preference) {
		/* Idle: the lamp's wash buzzes up a step and back now and then, like lights warming after the
		   blackout; the tag sways an art pixel. Both stop once it opens. */
		.unwrap:not(.opening) .wash {
			animation: buzz 3400ms step-end infinite;
		}
		@keyframes buzz {
			0%,
			100% {
				opacity: 0.5;
			}
			60% {
				opacity: 0.75;
			}
			62% {
				opacity: 1;
			}
			66% {
				opacity: 0.75;
			}
			68% {
				opacity: 0.5;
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

		/* Hover: the bay's notch steps faint and back and the needle twitches toward it, "find me". */
		:global(.present:hover) .unwrap:not(.opening) .notch,
		:global(.present:focus-visible) .unwrap:not(.opening) .notch {
			animation: find 200ms step-end;
		}
		@keyframes find {
			0%,
			100% {
				color: var(--dim);
			}
			20%,
			80% {
				color: color-mix(in srgb, var(--warm-a) 50%, transparent);
			}
		}
		:global(.present:hover) .unwrap:not(.opening) .needle-art,
		:global(.present:focus-visible) .unwrap:not(.opening) .needle-art {
			animation: twitch 200ms step-end;
		}
		@keyframes twitch {
			0%,
			100% {
				transform: translateX(0);
			}
			25%,
			70% {
				transform: translateX(var(--u));
			}
		}
	}
</style>

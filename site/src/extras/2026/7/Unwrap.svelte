<script lang="ts">
	import { untrack } from 'svelte';
	import type { UnwrapProps } from '#lib/extras.js';
	import { clipInsets, NO_INSETS, type Insets } from '#lib/unwrap/clip.js';
	import { easeIn, easeInOut, easeOut, flareFilter, glowColor, glowFilter } from '#lib/replay/index.js';

	/**
	 * Day 7, Lava Flows: at the foot of the volcano the code lies under a crust of ash marked with a
	 * giant X (the present's gold ribbon, crossed corner to corner). The backup shovel is pulled out of
	 * the heap of banded rocks, swung up over the crossing and driven in; it levers once, the ribbon
	 * snaps, lava cracks race out along the X's arms to the corners, and the four ash slabs between them
	 * tip down into the pit and slide away while the code powers on in the lava light.
	 *
	 * The crust is drawn four times, once per slab, each copy clipped to its triangle (centre to two
	 * corners) and grown a pixel past it so no seam shows while they lie together. Every copy carries the
	 * same ribbon and crack, so the cracks' lava light stays on each slab's inner edges as it tips.
	 * Everything rests on whole art pixels sized from the panel's short side.
	 *
	 * Every move of the unwrap is a Web Animation, sampled from the poses below where it flies, so the
	 * year page's faster playback and the capture freeze hook reach it; `onreveal` and `onopened` come
	 * from finish events, never a timer.
	 *
	 * Beats (ms): the shovel tugs twice and comes free 0 to 300 (two rocks roll aside), arcs to the
	 * crossing 300 to 520 and rears back to 600; the bow hops off 120 to 440 (quiet). The blade bites
	 * 600 to 720 (an ash puff flies out to 1000), levers 720 to 960, the ribbon snaps at 840 and its ends
	 * spring back. The cracks race to the corners 900 to 1300, stepping faint, lit, bright, and flare as
	 * they reach them (`onreveal`); the shovel withdraws 1000 to 1400. The slabs tip in 1300 to 2300,
	 * 60 ms apart clockwise from the top, rock back to 2480 and slide out by 3000 (`onopened`).
	 */
	let { opening, onopened, onreveal, compact = false }: UnwrapProps = $props();

	const uid = $props.id();

	let w = $state(0);
	let h = $state(0);
	let root: HTMLElement | undefined = $state();

	/** In a comic panel the slanted frame cuts into the box: the heap and the shovel keep inside it. */
	let clip: Insets = $state(NO_INSETS);
	$effect(() => {
		if (!compact || !root || !w || !h) return;
		clip = clipInsets(root);
	});

	// The beats, in ms.
	const TUGS = 200;
	const FREE = 300;
	const ARC = 520;
	const REAR = 600;
	const BITE = 720;
	const LEVER = 840;
	const LEVERED = 960;
	const PULL = 1000;
	const PULLED = 1100;
	const GONE = 1400;
	const BOW = [120, 440];
	const ROLL = [200, 340];
	const PUFF = [600, 1000];
	const SNAP = [LEVER, LEVERED];
	const CRACK = [900, 1300];
	const SLABS = 1300;
	const STAGGER = 60;
	const TIP = 820;
	const ROCK = 180;
	const SLIDE = 520;
	/** Sampled flights take a keyframe this often. */
	const STEP = 10;

	/** The shovel, blade down: `g` grip, `t` shaft, `c` collar, `b` blade, `d` the blade's shaded side. */
	const SHOVEL = [
		'gggggggg',
		'gggggggg',
		...Array.from({ length: 24 }, () => '...tt...'),
		'..cccc..',
		'.bbbbbd.',
		...Array.from({ length: 8 }, () => 'bbbbbbbd'),
		'.bbbbbd.',
		'..bbbd..',
		'...bd...'
	];
	const SHOVEL_W = 8;
	const SHOVEL_H = SHOVEL.length;
	/** The gold bow: `a` gold, `b` its darker folds. */
	const BOW_ART = ['.aa...aa.', 'abba.abba', '.aabbbaa.', '..abbba..', '.aa.b.aa.', 'aa..b..aa'];
	const BS = 2;
	/** Banded rocks: `r` stone, `m` its bands. */
	const ROCKS = {
		big: ['..rrrrr...', '.rrmmrrrr.', 'rrrrrmmrrr', 'rmmrrrrmmr', 'rrrmmrrrrr', '.rrrrrrrr.'],
		mid: ['.rrrrr..', 'rrmmrrr.', 'rrrrmmrr', 'rmmrrrrr', '.rrrrrr.'],
		small: ['..rrr..', '.rrmmr.', 'rrrrmmr', 'rmmrrrr', '.rrrrr.']
	};
	/**
	 * The heap, back to front, as offsets from the heap's middle in art pixels; `roll` is where the two
	 * rocks over the blade roll to as it comes free, and how far they turn.
	 */
	const HEAP: { art: keyof typeof ROCKS; x: number; y: number; roll?: { x: number; y: number; turn: number } }[] = [
		{ art: 'mid', x: -10, y: -8 },
		{ art: 'small', x: 1, y: -9, roll: { x: 5, y: 3, turn: 24 } },
		{ art: 'big', x: -13, y: -4 },
		{ art: 'mid', x: -4, y: -3, roll: { x: -4, y: 5, turn: -20 } },
		{ art: 'small', x: 4, y: -2 }
	];
	/** The rock that clinks aside when the shovel is nudged. */
	const CLINK = 4;
	/** The ribbon's width across its line, in art pixels: three gold and one shaded. */
	const RIBBON = 4;
	/** How far each snapped ribbon end springs back along its arm (art px), and where it settles. */
	const SPRING = 11;
	const SPRUNG = 8;

	const cell = (x: number, y: number, cw = 1, ch = 1) => `M${x} ${y}h${cw}v${ch}h${-cw}z`;
	/** One path per key of a picture at (x, y), each pixel `s` art pixels square. */
	function sprite(rows: string[], x: number, y: number, s = 1): Record<string, string> {
		const paths: Record<string, string> = {};
		rows.forEach((row, j) =>
			[...row].forEach((key, i) => {
				if (key === '.') return;
				paths[key] = (paths[key] ?? '') + cell(x + i * s, y + j * s, s, s);
			})
		);
		return paths;
	}

	/** A small fixed hash, so the ash and the cracks look the same on every load. */
	const hash = (n: number) => {
		const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
		return x - Math.floor(x);
	};
	/** A tile of ash: dark grains and a few lighter cinders. */
	const ASH = (() => {
		const size = 16;
		let dark = '';
		let light = '';
		for (let y = 0; y < size; y++)
			for (let x = 0; x < size; x++) {
				const r = hash(x * 31 + y * 17 + 3);
				if (r < 0.22) dark += cell(x, y, r < 0.08 ? 2 : 1, 1);
				else if (r > 0.95) light += cell(x, y);
			}
		return { size, dark, light };
	})();

	type Pt = { x: number; y: number };
	type Side = 'top' | 'right' | 'bottom' | 'left';
	const SIDES: Side[] = ['top', 'right', 'bottom', 'left'];
	type Arm = 'tl' | 'tr' | 'br' | 'bl';
	const ARMS: Arm[] = ['tl', 'tr', 'br', 'bl'];

	/**
	 * The cells along a diagonal of a W by H art pixel box, `thick` across its line, split into its two
	 * arms at the middle: corner to corner, top left to bottom right (or top right to bottom left when
	 * `anti`). Runs go along the shorter side, so the line stays one solid band. `nudge` moves a run
	 * across the line, for a jagged crack.
	 */
	function diagonal(W: number, H: number, anti: boolean, thick: number, nudge: (i: number) => number = () => 0) {
		const out = { first: [] as [number, number, number][], second: [] as [number, number, number][] };
		const wide = W >= H;
		const n = Math.ceil(wide ? W : H);
		for (let i = 0; i < n; i++) {
			const along = i + 0.5;
			const across = wide ? (anti ? H - (along * H) / W : (along * H) / W) : anti ? W - (along * W) / H : (along * W) / H;
			const from = Math.round(across - thick / 2 + nudge(i));
			// The first arm is the upper one: top left on the diagonal, top right on the anti diagonal.
			const upper = wide ? (anti ? along >= W / 2 : along < W / 2) : along < H / 2;
			(upper ? out.first : out.second).push([i, from, thick]);
		}
		return { ...out, wide };
	}
	/** Runs from `diagonal` as a path, keeping only `rows` of each run (from its start, or its end when negative). */
	function runs(list: [number, number, number][], wide: boolean, keep?: number) {
		let d = '';
		for (const [i, from, thick] of list) {
			const n = keep === undefined ? thick : Math.abs(keep);
			const start = keep !== undefined && keep < 0 ? from + thick - n : from;
			d += wide ? cell(i, start, 1, n) : cell(start, i, n, 1);
		}
		return d;
	}

	/** A triangle grown `e` px past each of its edges, so neighbouring slabs overlap and leave no seam. */
	function grow(pts: Pt[], e: number): Pt[] {
		const g = { x: (pts[0].x + pts[1].x + pts[2].x) / 3, y: (pts[0].y + pts[1].y + pts[2].y) / 3 };
		const lines = pts.map((a, i) => {
			const b = pts[(i + 1) % 3];
			const len = Math.hypot(b.x - a.x, b.y - a.y);
			let n = { x: (b.y - a.y) / len, y: -(b.x - a.x) / len };
			if (n.x * ((a.x + b.x) / 2 - g.x) + n.y * ((a.y + b.y) / 2 - g.y) < 0) n = { x: -n.x, y: -n.y };
			return { n, c: n.x * a.x + n.y * a.y + e };
		});
		return pts.map((_, i) => {
			const l1 = lines[(i + 2) % 3];
			const l2 = lines[i];
			const det = l1.n.x * l2.n.y - l1.n.y * l2.n.x;
			return { x: (l1.c * l2.n.y - l2.c * l1.n.y) / det, y: (l1.n.x * l2.c - l2.n.x * l1.c) / det };
		});
	}

	const geo = $derived.by(() => {
		const ins = compact ? clip : NO_INSETS;
		/** One art pixel in screen pixels, whole steps of the panel's short side. */
		const u = compact
			? Math.max(1, Math.floor(Math.min(w - ins.l - ins.r, 1.4 * (h - ins.t - ins.b)) / 110))
			: Math.max(2, Math.floor(Math.min(w, 1.4 * h) / 110));
		const W = w / u;
		const H = h / u;
		const cx = W / 2;
		const cy = H / 2;

		// The heap sits in the lower right, wholly inside the bottom slab: under both diagonals, with the
		// ribbon's width to spare, so it tips in with that slab and is never cut by a seam.
		const hy = Math.floor(H - ins.b / u - 7);
		const hx = Math.max(Math.ceil(cx + 15), Math.min(Math.floor(W - ins.r / u - 17), Math.floor(((hy - 12) * W) / H - 16)));
		/** Where the blade stands in the heap (its tip), and the line it is sunk to. */
		const tip0 = { x: hx, y: hy + 4 };
		const heapGround = hy - 8;

		const main = diagonal(W, H, false, RIBBON);
		const anti = diagonal(W, H, true, RIBBON);
		const arm = (list: [number, number, number][], wide: boolean) => ({ gold: runs(list, wide, RIBBON - 1), shade: runs(list, wide, -1) });
		const arms: Record<Arm, { gold: string; shade: string; dir: Pt }> = {
			tl: { ...arm(main.first, main.wide), dir: { x: -W, y: -H } },
			br: { ...arm(main.second, main.wide), dir: { x: W, y: H } },
			tr: { ...arm(anti.first, anti.wide), dir: { x: W, y: -H } },
			bl: { ...arm(anti.second, anti.wide), dir: { x: -W, y: H } }
		};
		const L = Math.hypot(W, H);
		for (const a of ARMS) arms[a].dir = { x: arms[a].dir.x / L, y: arms[a].dir.y / L };

		// The crack: a charred band a pixel wider than the ribbon each side, and a jagged core of lava.
		const jag = (seed: number) => (i: number) => Math.round((hash(seed + Math.floor(i / 3) * 7) - 0.5) * 2.2);
		const charA = diagonal(W, H, false, RIBBON + 2);
		const charB = diagonal(W, H, true, RIBBON + 2);
		const coreA = diagonal(W, H, false, 2, jag(11));
		const coreB = diagonal(W, H, true, 2, jag(29));
		const crack = {
			char: runs([...charA.first, ...charA.second], charA.wide) + runs([...charB.first, ...charB.second], charB.wide),
			core: runs([...coreA.first, ...coreA.second], coreA.wide) + runs([...coreB.first, ...coreB.second], coreB.wide)
		};
		/** The crack draws out in steps of two art pixels along its longer reach. */
		const crackSteps = Math.max(8, Math.ceil(Math.max(W, H) / 4));

		// The idle crack near the left edge: a short jag, well inside the left slab.
		const ix = Math.max(4, Math.round(ins.l / u) + 4);
		let idleChar = '';
		let idleCore = '';
		const iy0 = Math.round(cy - 7);
		for (let j = 0; j < 14; j++) {
			const x = ix + Math.round((hash(j * 5 + 2) - 0.5) * 2) + (j > 6 ? 1 : 0);
			idleChar += cell(x - 1, iy0 + j, 3, 1);
			idleCore += cell(x, iy0 + j);
		}

		// The slabs, each a triangle from the middle to two corners, in screen pixels.
		const C = { x: w / 2, y: h / 2 };
		const corners = { tl: { x: 0, y: 0 }, tr: { x: w, y: 0 }, br: { x: w, y: h }, bl: { x: 0, y: h } };
		const tri: Record<Side, Pt[]> = {
			top: [corners.tl, corners.tr, C],
			right: [corners.tr, corners.br, C],
			bottom: [corners.br, corners.bl, C],
			left: [corners.bl, corners.tl, C]
		};
		const slabs = SIDES.map((side) => ({
			side,
			clip: `polygon(${grow(tri[side], 1)
				.map((p) => `${p.x.toFixed(2)}px ${p.y.toFixed(2)}px`)
				.join(', ')})`
		}));

		return { u, W, H, cx, cy, hx, hy, tip0, heapGround, arms, crack, crackSteps, idleChar, idleCore, slabs };
	});

	/** The shovel's pose at `t` ms: its blade tip in panel pixels, its tilt, and how much blade is sunk out of sight (px). */
	function shovelAt(g: typeof geo, t: number) {
		const { u } = g;
		const c = { x: g.cx * u, y: g.cy * u };
		const heap = { x: g.tip0.x * u, y: g.tip0.y * u };
		const free = { x: heap.x, y: heap.y - 18 * u };
		const over = { x: c.x, y: c.y - 8 * u };
		const reared = { x: c.x, y: c.y - 14 * u };
		const bitten = { x: c.x, y: c.y + 8 * u };
		const lifted = { x: c.x, y: c.y - 2 * u };
		const away = { x: (g.W + 14) * u, y: (g.cy + 26) * u };
		let p: Pt;
		let rot = 0;
		let ground = g.heapGround * u;
		if (t <= TUGS) {
			// Two tugs: up two art pixels and back, each half the time.
			const k = (t % (TUGS / 2)) / (TUGS / 2);
			p = { x: heap.x, y: heap.y - 2 * u * Math.sin(Math.PI * k) };
			rot = -3 * Math.sin(Math.PI * k);
		} else if (t <= FREE) {
			const k = easeOut((t - TUGS) / (FREE - TUGS));
			p = { x: heap.x, y: heap.y + (free.y - heap.y) * k };
		} else if (t <= ARC) {
			const k = (t - FREE) / (ARC - FREE);
			const lift = 0.35 * Math.hypot(over.x - free.x, over.y - free.y) + 8 * u;
			p = { x: free.x + (over.x - free.x) * easeOut(k), y: free.y + (over.y - free.y) * k - lift * 4 * k * (1 - k) };
			rot = -14 * Math.sin(Math.PI * k);
		} else if (t <= REAR) {
			const k = easeOut((t - ARC) / (REAR - ARC));
			p = { x: c.x, y: over.y + (reared.y - over.y) * k };
		} else {
			ground = c.y;
			if (t <= BITE) {
				// Driven in: easing in, it stops dead on the crust.
				const k = easeIn((t - REAR) / (BITE - REAR));
				p = { x: c.x, y: reared.y + (bitten.y - reared.y) * k };
			} else if (t <= PULL) {
				p = bitten;
				if (t <= LEVER) rot = -20 * easeInOut((t - BITE) / (LEVER - BITE));
				else if (t <= LEVERED) rot = -20 * (1 - easeOut((t - LEVER) / (LEVERED - LEVER)));
			} else if (t <= PULLED) {
				const k = easeOut((t - PULL) / (PULLED - PULL));
				p = { x: c.x, y: bitten.y + (lifted.y - bitten.y) * k };
			} else {
				// A quiet arc up and out of the frame at the lower right.
				const k = Math.min(1, (t - PULLED) / (GONE - PULLED));
				p = { x: lifted.x + (away.x - lifted.x) * easeIn(k), y: lifted.y + (away.y - lifted.y) * easeIn(k) - 10 * u * 4 * k * (1 - k) };
				rot = 30 * easeIn(k);
			}
		}
		return { ...p, rot, sunk: Math.max(0, p.y - ground) };
	}

	let shovelEl: HTMLElement | undefined = $state();
	let bladeEl: SVGSVGElement | undefined = $state();
	let tagEl: HTMLElement | undefined = $state();
	let bowEl: HTMLElement | undefined = $state();
	let bowArtEl: SVGSVGElement | undefined = $state();
	let flakeEls: HTMLElement[] = $state([]);
	let puffEls: HTMLElement[] = $state([]);
	let slabEls: HTMLElement[] = $state([]);
	let armEls: SVGGElement[] = $state([]);
	let crackEls: SVGSVGElement[] = $state([]);
	let lavaEls: HTMLElement[] = $state([]);
	let coreEls: SVGPathElement[] = $state([]);
	let rockEls: SVGGElement[] = $state([]);

	/**
	 * The ash puff: grains thrown out on arcs from the bite (art pixels), which land on the crust and
	 * flatten there. `light` grains are the pale ash, the rest a mix toward the crust's own tone.
	 */
	const GRAINS = [
		{ dx: -21, up: 12, fall: 5, s: 2, light: true },
		{ dx: -15, up: 17, fall: 2, s: 4, light: false },
		{ dx: -9, up: 13, fall: 7, s: 2, light: true },
		{ dx: -5, up: 20, fall: 3, s: 2, light: false },
		{ dx: 6, up: 19, fall: 5, s: 2, light: true },
		{ dx: 11, up: 14, fall: 1, s: 4, light: true },
		{ dx: 16, up: 16, fall: 7, s: 2, light: false },
		{ dx: 22, up: 11, fall: 3, s: 2, light: true }
	];
	/** The share of the puff the grains fly; they flatten on landing for the rest. */
	const LAND = 0.85;
	/** Ash flakes drifting down now and then: one art px wide, two tall while falling. */
	const FLAKES = [
		{ left: '22%', delay: '0s', run: '7.4s' },
		{ left: '64%', delay: '-3.1s', run: '9.2s' }
	];
	/** How long a falling flake takes to finish its drop and flatten on the crust once the work starts. */
	const SETTLE = 240;

	/** One Web Animation from `from` to `to` ms, a keyframe every STEP ms from `pose`. */
	function sampled(el: Element | undefined, from: number, to: number, pose: (t: number) => Keyframe, fill: FillMode = 'both') {
		if (!el) return;
		const frames: Keyframe[] = [];
		for (let t = from; t < to; t += STEP) frames.push({ ...pose(t), offset: (t - from) / (to - from) });
		frames.push({ ...pose(to), offset: 1 });
		return el.animate(frames, { delay: from, duration: to - from, fill });
	}

	/** Starts every motion at once, on the moment the unwrap starts. */
	function play(g: typeof geo) {
		const { u } = g;
		const fall = 'cubic-bezier(0.55, 0, 1, 0.45)';

		// The shovel: tugs, comes free, arcs over, bites, levers, withdraws.
		sampled(shovelEl, 0, GONE, (t) => {
			const s = shovelAt(g, t);
			return { transform: `translate(${s.x.toFixed(2)}px, ${s.y.toFixed(2)}px) rotate(${s.rot.toFixed(2)}deg)` };
		});
		sampled(bladeEl, 0, GONE, (t) => ({ clipPath: `inset(0 0 ${shovelAt(g, t).sunk.toFixed(2)}px 0)` }));

		// The tag is knocked off by the first tug and drops out of the frame.
		tagEl?.animate(
			[
				{ translate: '-100% 0', rotate: '0deg', easing: fall },
				{ translate: `calc(-100% - ${3 * u}px) ${h}px`, rotate: '-16deg' }
			],
			{ duration: 380, fill: 'both' }
		);

		// The bow is soft: it squashes, hops up and off to the side, stretching, and falls out of the frame.
		const [b0, b1] = BOW;
		sampled(bowEl, b0, b1, (t) => {
			const k = (t - b0) / (b1 - b0);
			const hop = Math.min(1, k / 0.35);
			const drop = Math.max(0, (k - 0.35) / 0.65);
			const y = k < 0.12 ? 0 : k < 0.35 ? -9 * u * easeOut((k - 0.12) / 0.23) : -9 * u + (h / 2 + 20 * u) * easeIn(drop);
			return { transform: `translate(${(-12 * u * easeOut(hop) - 6 * u * drop).toFixed(2)}px, ${y.toFixed(2)}px)` };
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

		// Two rocks roll aside as the blade comes free (in art pixels: they are drawn in the crust).
		const [r0, r1] = ROLL;
		HEAP.forEach((rock, i) => {
			const roll = rock.roll;
			if (!roll) return;
			sampled(rockEls[i], r0, r1, (t) => {
				const k = (t - r0) / (r1 - r0);
				const x = roll.x * easeOut(k);
				const y = roll.y * k - 3 * 4 * k * (1 - k);
				return { transform: `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${(roll.turn * easeOut(k)).toFixed(1)}deg)` };
			});
		});

		// The ash puff, thrown straight ahead from the bite: each grain flies its arc, lands on the crust and
		// flattens (it is soft), then lies on its slab.
		const [p0, p1] = PUFF;
		SIDES.forEach((_, si) =>
			GRAINS.forEach((grain, i) =>
				sampled(puffEls[si * GRAINS.length + i], p0, p1, (t) => {
					const k = Math.min(1, (t - p0) / ((p1 - p0) * LAND));
					const x = grain.dx * u * easeOut(k) - (grain.s * u) / 2;
					const y = -grain.up * u * 4 * k * (1 - k) + grain.fall * u * k - grain.s * u;
					const flat = Math.max(0, (t - p0) / (p1 - p0) - LAND) / (1 - LAND);
					const sx = 1 + 0.5 * easeOut(flat);
					const sy = 1 - 0.5 * easeOut(flat);
					return { transform: `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`, opacity: 1 };
				}, 'forwards')
			)
		);

		// A flake still falling as the work starts finishes its drop and flattens on the crust where it
		// lands, then lies on its slab and tips in with it.
		for (const el of flakeEls) {
			if (!el) continue;
			const style = getComputedStyle(el);
			const from = style.transform === 'none' ? '' : style.transform;
			const opacity = style.opacity;
			for (const a of el.getAnimations()) a.cancel();
			el.style.opacity = opacity;
			el.animate(
				[
					{ offset: 0, transform: `${from} translate(0px, 0px) scale(1, 1)`, easing: fall },
					{ offset: 0.6, transform: `${from} translate(0px, ${2 * u}px) scale(1, 1)`, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
					{ offset: 1, transform: `${from} translate(0px, ${2 * u}px) scale(2, 0.5)` }
				],
				{ duration: SETTLE, fill: 'both' }
			);
		}

		// The ribbon snaps at the crossing: each of its four ends springs back along its arm, past and back.
		const [s0, s1] = SNAP;
		SIDES.forEach((_, si) =>
			ARMS.forEach((a, ai) => {
				const dir = g.arms[a].dir;
				sampled(armEls[si * 4 + ai], s0, s1, (t) => {
					const k = (t - s0) / (s1 - s0);
					const d = k < 0.5 ? SPRING * easeOut(k / 0.5) : SPRING - (SPRING - SPRUNG) * easeInOut((k - 0.5) / 0.5);
					return { transform: `translate(${(dir.x * d).toFixed(2)}px, ${(dir.y * d).toFixed(2)}px)` };
				});
			})
		);

		// The cracks draw out from the crossing to the corners in whole steps, the lava stepping up behind
		// them: faint, lit, bright, a flare as they reach the corners, then bright and lit.
		const [c0, c1] = CRACK;
		const total = SLABS + TIP + ROCK + SLIDE + 3 * STAGGER;
		const at = (t: number) => (t - c0) / (total - c0);
		const faint = glowColor('hot', 0.5);
		const lit = 'var(--warm-b)';
		SIDES.forEach((_, si) => {
			const reveal = crackEls[si]?.animate(
				[
					{ clipPath: 'inset(50% 50% 50% 50%)', easing: `steps(${g.crackSteps}, end)` },
					{ clipPath: 'inset(0% 0% 0% 0%)' }
				],
				{ delay: c0, duration: c1 - c0, fill: 'both' }
			);
			if (si === 0 && reveal) reveal.onfinish = reveal_;
			lavaEls[si]?.animate(
				[
					{ offset: 0, filter: 'none', easing: 'step-end' },
					{ offset: at(1150), filter: glowFilter('hot', 1), easing: 'step-end' },
					// A short flare: brighter than this and the orange lava climbs toward yellow.
					{ offset: at(1300), filter: `${glowFilter('hot', 1)} ${flareFilter(1.15)}`, easing: 'step-end' },
					{ offset: at(1400), filter: glowFilter('hot', 1), easing: 'step-end' },
					{ offset: at(1500), filter: glowFilter('hot', 0.5), easing: 'step-end' },
					{ offset: 1, filter: glowFilter('hot', 0.5) }
				],
				{ delay: c0, duration: total - c0, fill: 'both' }
			);
			coreEls[si]?.animate(
				[
					{ offset: 0, fill: faint, easing: 'step-end' },
					{ offset: 0.25, fill: lit, easing: 'step-end' },
					{ offset: 1, fill: lit }
				],
				{ delay: c0, duration: c1 - c0, fill: 'both' }
			);
		});

		// The slabs tip into the pit on their outer edges, easing out toward edge on but never past it,
		// rock back, then slide off outward under their weight.
		const tilt: Record<Side, (a: number) => string> = {
			top: (a) => `rotateX(${-a}deg)`,
			right: (a) => `rotateY(${-a}deg)`,
			bottom: (a) => `rotateX(${a}deg)`,
			left: (a) => `rotateY(${a}deg)`
		};
		const out: Record<Side, string> = {
			top: `0px, ${(-0.62 * h).toFixed(1)}px`,
			right: `${(0.62 * w).toFixed(1)}px, 0px`,
			bottom: `0px, ${(0.62 * h).toFixed(1)}px`,
			left: `${(-0.62 * w).toFixed(1)}px, 0px`
		};
		const span = TIP + ROCK + SLIDE;
		SIDES.forEach((side, si) => {
			const anim = slabEls[si]?.animate(
				[
					{ offset: 0, transform: `translate(0px, 0px) ${tilt[side](0)}`, easing: 'cubic-bezier(0.3, 0.5, 0.55, 1)' },
					{ offset: TIP / span, transform: `translate(0px, 0px) ${tilt[side](84)}`, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
					{ offset: (TIP + ROCK) / span, transform: `translate(0px, 0px) ${tilt[side](74)}`, easing: fall },
					{ offset: 1, transform: `translate(${out[side]}) ${tilt[side](74)}` }
				],
				{ delay: SLABS + si * STAGGER, duration: span, fill: 'both' }
			);
			if (si === SIDES.length - 1 && anim) anim.onfinish = finish;
		});
	}

	let started = false;
	let revealed = false;
	let done = false;
	function reveal_() {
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

	const shovelArt = sprite(SHOVEL, 0, 0);
	const bowArt = sprite(BOW_ART, 0, 0, BS);
	const rockArt = HEAP.map((rock) => sprite(ROCKS[rock.art], 0, 0));
</script>

{#snippet slab(side: Side, si: number)}
	{@const g = geo}
	<svg class="crust" width={w} height={h} viewBox="0 0 {g.W} {g.H}" preserveAspectRatio="none">
		<rect class="ash-base" width={g.W} height={g.H} />
		<rect width={g.W} height={g.H} fill="url(#{uid}-ash)" />
		{#if side === 'left'}
			<g class="idle">
				<path class="char" d={g.idleChar} />
				<path class="core" d={g.idleCore} />
			</g>
		{/if}
		{#if side === 'bottom'}
			{#each HEAP as rock, i (i)}
				{@const art = ROCKS[rock.art]}
				<g transform="translate({g.hx + rock.x} {g.hy + rock.y})">
					<g class="rock" class:clink={i === CLINK} bind:this={rockEls[i]} style:--w="{art[0].length}px" style:--h="{art.length}px">
						<path class="stone" d={rockArt[i].r} />
						<path class="band" d={rockArt[i].m} />
					</g>
				</g>
			{/each}
		{/if}
		{#each ARMS as a, ai (a)}
			<g bind:this={armEls[si * 4 + ai]}>
				<path class="gold" d={g.arms[a].gold} />
				<path class="gold-shade" d={g.arms[a].shade} />
			</g>
		{/each}
	</svg>
	<!-- The glow is outside the crack's clip, so it shines past the crack's tip instead of stopping at a box. -->
	<div class="lava" bind:this={lavaEls[si]}>
		<svg class="crack" bind:this={crackEls[si]} width={w} height={h} viewBox="0 0 {g.W} {g.H}" preserveAspectRatio="none">
			<path class="char" d={g.crack.char} />
			<path class="core" bind:this={coreEls[si]} d={g.crack.core} />
		</svg>
	</div>
	<!--
		The puff of ash the blade throws up, and the ash drifting down now and then. Each slab carries its
		own copy, clipped with it, so a grain or flake that lands lies on its slab and tips in with it.
	-->
	<div class="puff" style:transform="translate({g.cx * g.u}px, {g.cy * g.u}px)">
		{#each GRAINS as grain, i (i)}
			<span
				class="grain"
				class:light={grain.light}
				bind:this={puffEls[si * GRAINS.length + i]}
				style:width="{grain.s * g.u}px"
				style:height="{grain.s * g.u}px"
			></span>
		{/each}
	</div>
	<div class="flakes">
		{#each FLAKES as flake, j (j)}
			<span bind:this={flakeEls[si * FLAKES.length + j]} class="flake" style:left={flake.left} style:--delay={flake.delay} style:--run={flake.run}></span>
		{/each}
	</div>
{/snippet}

<div
	bind:this={root}
	class="unwrap"
	class:opening
	bind:clientWidth={w}
	bind:clientHeight={h}
	style:--u="{geo.u}px"
	style:--faint={glowColor('hot', 0.5)}
	style:--depth="{Math.max(2 * Math.max(w, h), 900)}px"
	aria-hidden="true"
>
	{#if w && h}
		{@const g = geo}
		<svg class="defs" width="0" height="0">
			<defs>
				<pattern id="{uid}-ash" width={ASH.size} height={ASH.size} patternUnits="userSpaceOnUse">
					<path class="ash-dark" d={ASH.dark} />
					<path class="ash-light" d={ASH.light} />
				</pattern>
			</defs>
		</svg>

		<!-- The crust, in four slabs that lie together until the cracks part them. -->
		{#each g.slabs as s, si (s.side)}
			<div class="slab {s.side}" bind:this={slabEls[si]} style:clip-path={s.clip}>
				{@render slab(s.side, si)}
			</div>
		{/each}

		<!-- The bow, on the crossing. -->
		<div class="bow" bind:this={bowEl} style:left="{(g.cx - (9 * BS) / 2) * g.u}px" style:top="{(g.cy - (6 * BS) / 2) * g.u}px">
			<svg bind:this={bowArtEl} width={9 * BS * g.u} height={6 * BS * g.u} viewBox="0 0 {9 * BS} {6 * BS}">
				<path class="bow-a" d={bowArt.a} />
				<path class="bow-b" d={bowArt.b} />
			</svg>
		</div>

		<!-- The backup shovel, its blade sunk in the heap; in a comic panel it stays behind the frame. -->
		<div class="reach" style:clip-path="inset({clip.t}px {clip.r}px {clip.b}px {clip.l}px)">
			<div class="shovel" bind:this={shovelEl} style:transform="translate({g.tip0.x * g.u}px, {g.tip0.y * g.u}px)">
				<div class="tilt" style:width="{SHOVEL_W * g.u}px" style:height="{SHOVEL_H * g.u}px">
					<svg
						bind:this={bladeEl}
						width={SHOVEL_W * g.u}
						height={SHOVEL_H * g.u}
						viewBox="0 0 {SHOVEL_W} {SHOVEL_H}"
						style:clip-path="inset(0 0 {(g.tip0.y - g.heapGround) * g.u}px 0)"
					>
						<path class="grip" d={shovelArt.g} />
						<path class="shaft" d={shovelArt.t} />
						<path class="collar" d={shovelArt.c} />
						<path class="blade" d={shovelArt.b} />
						<path class="blade-shade" d={shovelArt.d} />
					</svg>
				</div>
			</div>
		</div>

		{#if !compact}
			<!-- The tag, hanging from the shovel's grip; it turns about the blade tip with the shovel's wiggle. -->
			<div class="hang" style:left="{g.tip0.x * g.u}px" style:top="{g.tip0.y * g.u}px">
				<div class="tag" bind:this={tagEl} style:left="{(-SHOVEL_W / 2 + 1) * g.u}px" style:top="{(-SHOVEL_H + 1) * g.u}px">
					<span class="string"></span>
					<span class="card" style:font-size="{Math.min(21.6, Math.max(15, 0.052 * Math.min(w, h)))}px">
						<span class="gt-warm">unwrap the code</span><span class="dim">spoilers inside</span>
					</span>
				</div>
			</div>
		{/if}
	{/if}
</div>

<style>
	.unwrap {
		position: absolute;
		inset: 0;
		overflow: hidden;
		perspective: var(--depth);
		perspective-origin: 50% 50%;
	}
	svg {
		display: block;
		shape-rendering: crispEdges;
	}
	.defs {
		position: absolute;
	}

	.slab {
		position: absolute;
		inset: 0;
	}
	.slab.top {
		transform-origin: 50% 0;
	}
	.slab.right {
		transform-origin: 100% 50%;
	}
	.slab.bottom {
		transform-origin: 50% 100%;
	}
	.slab.left {
		transform-origin: 0 50%;
	}
	.crust,
	.lava,
	.crack {
		position: absolute;
		inset: 0;
	}
	.crack {
		clip-path: inset(50% 50% 50% 50%);
	}

	/* Ash, dark enough for the replay's line to glow through. */
	.ash-base {
		fill: color-mix(in srgb, var(--line) 30%, var(--bg));
	}
	.ash-dark {
		fill: color-mix(in srgb, var(--line) 62%, var(--bg));
	}
	.ash-light {
		fill: color-mix(in srgb, var(--dim) 60%, var(--bg));
	}

	.gold {
		fill: var(--warm-a);
	}
	.gold-shade {
		fill: var(--warm-b);
	}
	.char {
		fill: var(--bg);
	}
	.core {
		fill: var(--faint);
	}

	.rock {
		transform-box: fill-box;
		transform-origin: center;
	}
	.stone {
		fill: var(--dim);
	}
	.band {
		fill: var(--cool-mid);
	}

	.flakes {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}
	.flake {
		position: absolute;
		top: 0;
		width: var(--u);
		height: calc(var(--u) * 2);
		background: var(--dim);
		opacity: 0;
		transform-origin: 50% 100%;
	}

	.puff {
		position: absolute;
		left: 0;
		top: 0;
	}
	/* Thrown ash: paler than the crust it comes out of, so it reads against it at any size. */
	.grain {
		position: absolute;
		left: 0;
		top: 0;
		background: color-mix(in srgb, var(--text) 55%, var(--dim));
		opacity: 0;
		transform-origin: 50% 100%;
	}
	.grain.light {
		background: var(--text);
	}

	.bow {
		position: absolute;
	}
	.bow svg {
		transform-origin: 50% 100%;
	}
	.bow-a {
		fill: var(--warm-a);
	}
	.bow-b {
		fill: var(--warm-b);
	}

	.reach {
		position: absolute;
		inset: 0;
	}
	/* The shovel's origin is its blade tip, so its pose is where the tip is and how it leans. */
	.shovel {
		position: absolute;
		left: 0;
		top: 0;
		transform-origin: 0 0;
	}
	.tilt {
		position: absolute;
		left: calc(var(--u) * -4);
		bottom: 0;
		transform-origin: 50% 100%;
	}
	.grip {
		fill: var(--cool-mid);
	}
	.shaft {
		fill: var(--text);
	}
	.collar {
		fill: var(--dim);
	}
	.blade {
		fill: var(--cool-b);
	}
	.blade-shade {
		fill: var(--dim);
	}

	.hang {
		position: absolute;
		transform-origin: 0 0;
	}
	.tag {
		position: absolute;
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		translate: -100% 0;
		transform-origin: 100% 0;
	}
	.string {
		display: block;
		width: var(--u);
		height: calc(var(--u) * 3);
		margin-right: calc(var(--u) * 2);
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
		box-shadow: 0 0 calc(var(--u) * 2) rgba(255, 159, 90, 0.25);
	}
	.card .dim {
		font-size: 0.8em;
	}

	@media (prefers-reduced-motion: no-preference) {
		/* Idle: the crack near the edge breathes, faint, lit, faint, in steps. */
		.unwrap:not(.opening) .idle .core {
			animation: breathe 2600ms step-end infinite;
		}
		@keyframes breathe {
			0%,
			72%,
			100% {
				fill: var(--faint);
			}
			60% {
				fill: var(--warm-b);
			}
		}
		/* Now and then a flake of ash drifts down across the crust. */
		.flake {
			animation: flake var(--run) linear var(--delay) infinite;
		}
		@keyframes flake {
			0% {
				opacity: 0;
				transform: translate(0, 0);
			}
			8% {
				opacity: 0.9;
			}
			40% {
				opacity: 0.9;
			}
			48% {
				opacity: 0;
				transform: translate(calc(var(--u) * -10), 260px);
			}
			100% {
				opacity: 0;
				transform: translate(calc(var(--u) * -10), 260px);
			}
		}

		/* Hover: the shovel wiggles in the heap and a rock clinks aside. */
		:global(.present:hover) .unwrap:not(.opening) .tilt,
		:global(.present:focus-visible) .unwrap:not(.opening) .tilt,
		:global(.present:hover) .unwrap:not(.opening) .hang,
		:global(.present:focus-visible) .unwrap:not(.opening) .hang {
			animation: wiggle 200ms ease-in-out;
		}
		@keyframes wiggle {
			0%,
			100% {
				rotate: 0deg;
			}
			30% {
				rotate: 3deg;
			}
			70% {
				rotate: -3deg;
			}
		}
		:global(.present:hover) .unwrap:not(.opening) .clink,
		:global(.present:focus-visible) .unwrap:not(.opening) .clink {
			animation: clink 200ms step-end;
		}
		@keyframes clink {
			0%,
			100% {
				translate: 0 0;
			}
			30% {
				translate: 1px 0;
			}
		}
	}
</style>

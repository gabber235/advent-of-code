<script lang="ts">
	import { untrack } from 'svelte';
	import type { UnwrapProps } from '#lib/extras.js';
	import { clipInsets, NO_INSETS, type Insets } from '#lib/unwrap/clip.js';
	import { easeIn, easeInOut, easeOut, flareFilter, glowColor, glowFilter } from '#lib/replay/index.js';

	/**
	 * Day 9, Peaceful Parlor: behind the parlor counter the code lies under the soft serve machine's
	 * scorched mainboard, tied with a gold ribbon. The borrowed screwdriver pries the knot and the
	 * ribbon springs off; the burnt tiles mend in rings from the board's edge inward (a tile beside a pad
	 * as soon as the second ring), each forced trace drawing in from its two ends and clicking into
	 * place, until the last tile near the middle snaps in and closes the loop. A bright current races
	 * once round the whole circuit and meets its own tail, the loop flares, the machine shudders awake,
	 * and the board drops into the machine while the code powers on behind it.
	 *
	 * The board is fixed art, the same at every size: a 10 by 7 grid with six pads and one closed loop
	 * through every other tile (the dev build checks it). It is not the example and never the input.
	 * Everything rests on whole art pixels; a tile is 10 art px, an art pixel whole screen pixels sized
	 * from the panel.
	 *
	 * Every move is a Web Animation so the year page's playback rate and the capture freeze hook reach
	 * it; `onreveal` and `onopened` come from finish events, never a timer.
	 *
	 * Beats (ms): the screwdriver arcs in 0 to 180 and twists twice under the knot 180 to 440; the ribbon
	 * snaps and slips off 440 to 760, the bow hops off and falls out of the frame 440 to 820 (quiet) and
	 * the screwdriver withdraws 440 to 640. The burnt tiles mend 600 to 1920, ring by ring, 47 ms apart
	 * in reading order; the last tile holds dark, then snaps in 2000 to 2160, its spark lighting in steps
	 * from 2120. The current runs the loop 2160 to 2760, the spark steps out 2760 to 2800 and the loop
	 * flares to 2920. The board shudders 2920 to 3000 and drops out of the
	 * frame 3000 to 3400 (`onreveal` at 3000, `onopened` as it is gone).
	 */
	let { opening, onopened, onreveal, compact = false }: UnwrapProps = $props();

	let w = $state(0);
	let h = $state(0);
	let root: HTMLElement | undefined = $state();

	/** In a comic panel the slanted frame cuts into the box: the grid and the screwdriver keep inside it. */
	let clip: Insets = $state(NO_INSETS);
	$effect(() => {
		if (!compact || !root || !w || !h) return;
		clip = clipInsets(root);
	});

	// The board: `#` a pad, the rest the six trace shapes of the one closed loop.
	const BOARD = ['F-7F---7F7', '|#LJF7#LJ|', '|F7FJ|F7#|', '||LJFJ||FJ', '|L7#|FJ|L7', '|#|FJ|FJ#|', 'L-JL-JL--J'];
	/** `o` a trace that survived; every other trace tile is burnt. */
	const INTACT = ['o..o.o...o', '...o....o.', '.o....o...', 'o......o.o', '....o.o..o', '..o..o....', 'o..o..o.o.'];
	const COLS = 10;
	const ROWS = 7;
	/** The tile that mends last, near the middle, closing the loop; the current starts and ends there. */
	const LAST = [3, 5];
	/** The burnt tile whose ember smoulders while the board waits. */
	const EMBER = [2, 3];
	/** A tile's side in art px; its copper is 2 art px wide down the middle (4 to 6). */
	const T = 10;

	type Dir = 'n' | 's' | 'w' | 'e';
	const ENDS: Record<string, Dir[]> = { '|': ['n', 's'], '-': ['w', 'e'], L: ['n', 'e'], J: ['n', 'w'], '7': ['s', 'w'], F: ['s', 'e'] };
	const STEP: Record<Dir, [number, number]> = { n: [-1, 0], s: [1, 0], w: [0, -1], e: [0, 1] };
	const BACK: Record<Dir, Dir> = { n: 's', s: 'n', w: 'e', e: 'w' };

	type Tile = { r: number; c: number; ends: Dir[]; burnt: boolean; wave: number; last: boolean; ember: boolean; speck: string; char: string; at: number };

	/** The loop from the last tile round to it again, as tile keys `r,c`. */
	function walk(): string[] {
		const order: string[] = [];
		let [r, c] = LAST;
		let from: Dir | null = null;
		do {
			order.push(`${r},${c}`);
			const out: Dir = ENDS[BOARD[r][c]].find((d) => d !== from)!;
			const [dr, dc] = STEP[out];
			r += dr;
			c += dc;
			from = BACK[out];
			if (!ENDS[BOARD[r]?.[c]]?.includes(from)) throw new Error(`day 9 unwrap: the loop breaks at ${r},${c}`);
		} while ((r !== LAST[0] || c !== LAST[1]) && order.length <= ROWS * COLS);
		return order;
	}
	const LOOP = walk();
	if (import.meta.env.DEV) {
		const traces = BOARD.join('').replaceAll('#', '').length;
		if (LOOP.length !== traces || new Set(LOOP).size !== traces) throw new Error(`day 9 unwrap: the loop covers ${LOOP.length} of ${traces} traces`);
	}

	/** A small hash, so each burnt tile's soot lies differently but the same on every visit. */
	const hash = (r: number, c: number, k: number) => ((r * 73 + c * 151 + k * 37 + r * c * 11) % 97) / 97;

	/** The wave a burnt tile mends in: its ring from the board's edge, the second ring at the latest beside a pad. */
	function wave(r: number, c: number) {
		const ring = Math.min(r + 1, c + 1, ROWS - r, COLS - c);
		const byPad = [STEP.n, STEP.s, STEP.w, STEP.e].some(([dr, dc]) => BOARD[r + dr]?.[c + dc] === '#');
		return byPad ? Math.min(ring, 2) : ring;
	}

	// The beats, in ms.
	const SD_IN = [0, 180];
	const TWIST = [180, 440];
	const SNAP = [440, 760];
	const BOW = [440, 820];
	const SD_OUT = [440, 640];
	const MEND = [600, 1920];
	/** Each tile's own mend: soot clears in two steps while the copper draws in three, then a faint glow. */
	const TILE = 200;
	const DRAW = 120;
	/** Tiles in a wave start this far apart in reading order before the waves are fitted to MEND. */
	const STAGGER = 32;
	const LAST_AT = 2000;
	const LAST_TILE = 160;
	const RUN = [2160, 2760];
	const FLARE = [2760, 2920];
	/** How long a tile the current passed stays bright before it steps down to lit: about 8 tiles of trail. */
	const TRAIL = 75;
	/** How long a tile stays white hot (flare) after the head reaches it: the ground about two frames cover. */
	const HOT = 20;
	/** How far apart a tile's steps up (faint, lit, bright) come before the head reaches it: one tile's time. */
	const NEAR = 9;
	/** How long the spark holds each step as it lights on the closing tile and as it goes out: one frame or more. */
	const SPARK_STEP = 20;
	const SHUDDER = [2920, 3000];
	const DROP = [3000, 3400];

	/** Every tile with its mend time (ms) when burnt, waves fitted so the last wave ends as MEND does. */
	const TILES: Tile[] = (() => {
		const tiles: Tile[] = [];
		BOARD.forEach((row, r) =>
			[...row].forEach((char, c) => {
				if (char === '#') return;
				const burnt = INTACT[r][c] !== 'o';
				const last = r === LAST[0] && c === LAST[1];
				let speck = '';
				for (let k = 0; k < 7; k++) {
					const x = 1 + Math.floor(hash(r, c, k) * 8);
					const y = 1 + Math.floor(hash(c, r, k + 3) * 8);
					speck += `M${x} ${y}h1v1h-1z`;
				}
				tiles.push({ r, c, ends: ENDS[char], burnt, wave: burnt && !last ? wave(r, c) : 0, last, ember: r === EMBER[0] && c === EMBER[1], speck, char, at: 0 });
			})
		);
		const waves = [...new Set(tiles.filter((t) => t.wave).map((t) => t.wave))].sort((a, b) => a - b);
		let start = 0;
		const raw = new Map<Tile, number>();
		for (const wv of waves) {
			const group = tiles.filter((t) => t.wave === wv);
			group.forEach((t, i) => raw.set(t, start + i * STAGGER));
			start += Math.max(220, 0.5 * (group.length - 1) * STAGGER);
		}
		const lastStart = Math.max(...raw.values());
		const k = lastStart > 0 ? (MEND[1] - TILE - MEND[0]) / lastStart : 1;
		for (const [t, at] of raw) t.at = Math.round(MEND[0] + at * k);
		for (const t of tiles) if (t.last) t.at = LAST_AT;
		return tiles;
	})();
	const byKey = new Map(TILES.map((t) => [`${t.r},${t.c}`, t]));
	/** When the current's head reaches each tile of the loop. */
	const PASS = new Map(LOOP.map((key, i) => [key, RUN[0] + ((RUN[1] - RUN[0]) * i) / LOOP.length]));

	/** The bow: `a` gold, `b` its darker folds. */
	const BOW_ART = ['.aa...aa.', 'abba.abba', '.aabbbaa.', '..abbba..', '.aa.b.aa.', 'aa..b..aa'];
	/**
	 * The screwdriver, tip at the top left: `s` its steel shaft, `f` the ferrule, `h` the handle, `g` its
	 * edge. On screen it is flipped upside down (`.sd-rot`), tip at the bottom left and `g` lit on top.
	 */
	const SD_N = 24;
	const SD_ART = Array.from({ length: SD_N }, (_, y) =>
		Array.from({ length: SD_N }, (_, x) => {
			const along = (x + y) / 2;
			const off = x - y;
			if (along <= 10 && (off === 0 || off === 1)) return 's';
			if (along > 10 && along <= 12.5 && off >= -1 && off <= 2) return 'f';
			if (along > 12.5 && along <= 22 && off >= -2 && off <= 3) return off === -2 ? 'g' : 'h';
			return '.';
		}).join('')
	);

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
	/** A tile's copper as one path, in its own 10 art px box. */
	const shape = (ends: Dir[]) =>
		ends.map((d) => ({ n: cell(4, 0, 2, 6), s: cell(4, 4, 2, 6), w: cell(0, 4, 6, 2), e: cell(4, 4, 6, 2) })[d]).join('');

	const geo = $derived.by(() => {
		const ins = compact ? clip : NO_INSETS;
		const iw = w - ins.l - ins.r;
		const ih = h - ins.t - ins.b;
		/** One art pixel in screen pixels: the grid and a margin of plain board fit the uncut box. */
		const u = Math.max(1, Math.min(4, Math.floor(Math.min(iw / (COLS * T + 6), ih / (ROWS * T + 12)))));
		const W = Math.ceil(w / u);
		const H = Math.ceil(h / u);
		const left = Math.ceil(ins.l / u);
		const right = Math.floor((w - ins.r) / u);
		const top = Math.ceil(ins.t / u);
		const bottom = Math.floor((h - ins.b) / u);
		const x0 = Math.round((left + right) / 2 - (COLS * T) / 2);
		const y0 = Math.round((top + bottom) / 2 - (ROWS * T) / 2);
		/** The knot, where the ribbons cross: on the seam right of the middle, through row 3's middle. */
		const kx = x0 + 6 * T;
		const ky = y0 + 3 * T + 5;
		/**
		 * The screwdriver's tip under the knot, and where it rests off the frame at the upper right. Its
		 * shaft runs up and right from the tip, so it never crosses the tag hanging below the knot.
		 */
		const tipX = kx + 1;
		const tipY = ky + 2;
		const restX = W + 1 - tipX;
		const restY = -1 - tipY;
		const holes = [
			[left + 3, top + 3],
			[right - 7, top + 3],
			[left + 3, bottom - 7],
			[right - 7, bottom - 7]
		];
		return { u, W, H, left, right, top, bottom, x0, y0, kx, ky, tipX, tipY, restX, restY, holes };
	});

	let boardEl: HTMLElement | undefined = $state();
	let lightsEl: HTMLElement | undefined = $state();
	let sparkEl: HTMLElement | undefined = $state();
	let emberEl: HTMLElement | undefined = $state();
	let sootAEls: HTMLElement[] = $state([]);
	let sootBEls: Element[] = $state([]);
	let copperEls: HTMLElement[] = $state([]);
	let halfEls: HTMLElement[][] = $state(TILES.map(() => []));
	let lightEls: Element[] = $state([]);
	let armEls: HTMLElement[] = $state([]);
	let bowEl: HTMLElement | undefined = $state();
	let bowArtEl: SVGSVGElement | undefined = $state();
	let tagEl: HTMLElement | undefined = $state();
	let sdXEl: HTMLElement | undefined = $state();
	let sdYEl: HTMLElement | undefined = $state();
	let sdRotEl: HTMLElement | undefined = $state();

	/** Sampled moves take a keyframe this often, or ten per move when it is shorter. */
	const SAMPLE = 10;
	/** One Web Animation from `from` to `to` ms, a keyframe every SAMPLE ms from `pose`. */
	function sampled(el: Element | undefined, from: number, to: number, pose: (t: number) => Keyframe, fill: FillMode = 'both') {
		if (!el) return;
		const frames: Keyframe[] = [];
		const step = Math.min(SAMPLE, (to - from) / 10);
		for (let t = from; t < to - 1e-6; t += step) frames.push({ ...pose(t), offset: (t - from) / (to - from) });
		frames.push({ ...pose(to), offset: 1 });
		return el.animate(frames, { delay: from, duration: to - from, fill });
	}
	/** Steps held from each time on, over `[0, end]`: `[t, keyframe]` pairs in order. */
	function stepped(el: Element | undefined, end: number, at: [number, Keyframe][]) {
		if (!el) return;
		el.animate(
			at.map(([t, frame]) => ({ ...frame, offset: Math.min(1, t / end), easing: 'step-end' })),
			{ duration: end, fill: 'forwards' }
		);
	}

	/** Starts every motion at once, on the moment the unwrap starts. */
	function play(g: typeof geo) {
		const { u } = g;
		const fall = 'cubic-bezier(0.55, 0, 1, 0.45)';

		// The ember steps down to off at the click, from whatever step its idle breath shows.
		if (emberEl) {
			const now = getComputedStyle(emberEl).backgroundColor;
			stepped(emberEl, 120, [
				[0, { background: now }],
				[120, { background: 'var(--dim)' }]
			]);
		}

		// The screwdriver arcs in from the upper right (x eases out, y on its own element), twists twice
		// on its tip under the knot, and withdraws the way it came while the ribbon lets go.
		const [i0, i1] = SD_IN;
		const [o0, o1] = SD_OUT;
		sampled(sdXEl, i0, o1, (t) => {
			const k = t <= i1 ? 1 - easeOut((t - i0) / (i1 - i0)) : t < o0 ? 0 : easeIn((t - o0) / (o1 - o0));
			return { transform: `translateX(${(g.restX * u * k).toFixed(2)}px)` };
		});
		sampled(sdYEl, i0, o1, (t) => {
			const k = t <= i1 ? 1 - easeInOut((t - i0) / (i1 - i0)) : t < o0 ? 0 : easeIn((t - o0) / (o1 - o0)) ** 1.6;
			return { transform: `translateY(${(g.restY * u * k).toFixed(2)}px)` };
		});
		sdRotEl?.animate(
			[
				{ offset: 0, rotate: '0deg', easing: 'ease-in-out' },
				{ offset: 0.25, rotate: '12deg', easing: 'ease-in-out' },
				{ offset: 0.5, rotate: '0deg', easing: 'ease-in-out' },
				{ offset: 0.75, rotate: '12deg', easing: 'ease-in-out' },
				{ offset: 1, rotate: '0deg' }
			],
			{ delay: TWIST[0], duration: TWIST[1] - TWIST[0], fill: 'both' }
		);

		// The ribbon's arms tug an art pixel toward the knot on each twist, then snap and slip off the
		// sides, each the whole of its length so nothing is left in the frame.
		const [t0, t1] = TWIST;
		const [s0, s1] = SNAP;
		const arms: [number, number, number][] = [
			[-1, 0, g.kx + 4],
			[1, 0, g.W - g.kx + 4],
			[0, -1, g.ky + 4],
			[0, 1, g.H - g.ky + 4]
		];
		arms.forEach(([dx, dy, len], i) =>
			sampled(armEls[i], t0, s1, (t) => {
				let d = 0;
				if (t < s0) {
					const k = (t - t0) / (t1 - t0);
					d = -u * Math.max(0, Math.sin(k * 2 * Math.PI * 2 - Math.PI / 2) * 0.5 + 0.5) * (k < 1 ? 1 : 0);
				} else d = len * u * easeIn((t - s0) / (s1 - s0));
				return { transform: `translate(${(dx * d).toFixed(2)}px, ${(dy * d).toFixed(2)}px)` };
			})
		);

		// The bow is soft: it squashes, hops up and off to the left, stretching, and falls out of the
		// bottom with the tag hanging from it.
		const [b0, b1] = BOW;
		const away = (g.H - g.ky + 24) * u + 90;
		sampled(bowEl, b0, b1, (t) => {
			const k = (t - b0) / (b1 - b0);
			const hop = Math.min(1, k / 0.3);
			const drop = Math.max(0, (k - 0.3) / 0.7);
			const up = 2.4 * T * u;
			const y = k < 0.1 ? 0 : k < 0.3 ? -up * easeOut((k - 0.1) / 0.2) : -up + (up + away) * easeIn(drop);
			return { transform: `translate(${(-1.5 * T * u * easeOut(hop) - T * u * drop).toFixed(2)}px, ${y.toFixed(2)}px)` };
		});
		bowArtEl?.animate(
			[
				{ offset: 0, transform: 'scale(1, 1)', easing: 'ease-in' },
				{ offset: 0.1, transform: 'scale(1.25, 0.7)', easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
				{ offset: 0.26, transform: 'scale(0.85, 1.2)', easing: 'ease-in-out' },
				{ offset: 0.45, transform: 'scale(1, 1)' },
				{ offset: 1, transform: 'scale(1, 1)' }
			],
			{ delay: b0, duration: b1 - b0, fill: 'both' }
		);
		tagEl?.animate(
			[
				{ offset: 0, rotate: '0deg' },
				{ offset: 0.3, rotate: '6deg', easing: fall },
				{ offset: 1, rotate: '-8deg' }
			],
			{ delay: b0, duration: b1 - b0, fill: 'both' }
		);

		// Each burnt tile mends: its soot clears in two steps while its copper draws in from its two ends
		// in three, an art pixel high, then it clicks down into place with a faint glow that steps off.
		const settle = glowFilter('mid', 0.5);
		TILES.forEach((tile, i) => {
			if (!tile.burnt) return;
			const at = tile.at;
			const dur = tile.last ? LAST_TILE : TILE;
			const draw = tile.last ? DRAW * 0.8 : DRAW;
			for (const half of halfEls[i]) {
				const axis = half.classList.contains('v') ? 'Y' : 'X';
				half.animate([{ transform: `scale${axis}(0)` }, { transform: `scale${axis}(1)` }], {
					delay: at,
					duration: draw,
					easing: 'steps(3, jump-start)',
					fill: 'forwards'
				});
			}
			// The char clears in two steps with the copper's first two thirds, the specks after it. Each
			// soot layer reaches its last step before its animation ends and holds it: on the real clock
			// an animation can finish with its time a hair short of its end, where a `step-end` last
			// interval still shows the step before (tile (2,0) kept its half char and specks).
			sootAEls[i]?.animate(
				[
					{ offset: 0, opacity: 0.5, easing: 'step-end' },
					{ offset: 1 / 3, opacity: 0 },
					{ offset: 1, opacity: 0 }
				],
				{ delay: at, duration: draw, fill: 'forwards' }
			);
			sootBEls[i]?.animate(
				[
					{ offset: 0, opacity: 1, easing: 'step-end' },
					{ offset: 0.6, opacity: 0 },
					{ offset: 1, opacity: 0 }
				],
				{ delay: at, duration: draw, fill: 'forwards' }
			);
			copperEls[i]?.animate(
				[
					{ offset: 0, transform: `translateY(${-u}px)`, filter: 'none', easing: 'step-end' },
					{ offset: draw / dur, transform: 'translateY(0px)', filter: settle, easing: 'step-end' },
					{ offset: 1, transform: 'translateY(0px)', filter: 'none' }
				],
				{ delay: at, duration: dur, fill: 'forwards' }
			);
		});

		// The current: a spark runs the loop from the last tile round to it again at a steady speed. It
		// covers about two tiles a frame, so the copper it crosses carries the run: each tile climbs
		// faint, lit, bright as the head nears, flares while the head is on it and the tile behind (about
		// two tiles of white hot streak, the ground one frame covers, so frame follows frame), steps back
		// to bright for the trail and down to lit behind it; then the whole loop steps bright, flares and
		// settles bright. The spark lights up in steps on the closing tile as it snaps in, and steps down
		// where it meets its tail as the loop flares.
		const [r0, r1] = RUN;
		const [f0, f1] = FLARE;
		const centre = (key: string) => {
			const t = byKey.get(key)!;
			return [(g.x0 + t.c * T + 4) * u, (g.y0 + t.r * T + 4) * u];
		};
		if (sparkEl) {
			const frames: Keyframe[] = [...LOOP, LOOP[0]].map((key, i) => {
				const [x, y] = centre(key);
				return { offset: i / LOOP.length, transform: `translate(${x}px, ${y}px)` };
			});
			sparkEl.animate(frames, { delay: r0, duration: r1 - r0, fill: 'both' });
			stepped(sparkEl, r1 + 3 * SPARK_STEP, [
				[0, { opacity: 0 }],
				[r0 - 2 * SPARK_STEP, { opacity: 1 / 3 }],
				[r0 - SPARK_STEP, { opacity: 2 / 3 }],
				[r0, { opacity: 1 }],
				[r1, { opacity: 2 / 3 }],
				[r1 + SPARK_STEP, { opacity: 1 / 3 }],
				[r1 + 2 * SPARK_STEP, { opacity: 0 }],
				[r1 + 3 * SPARK_STEP, { opacity: 0 }]
			]);
		}
		const bright = glowFilter('ice', 1);
		const flare = flareFilter(1.35)!;
		TILES.forEach((tile, i) => {
			const pass = PASS.get(`${tile.r},${tile.c}`)!;
			const steps: [number, Keyframe][] = [
				[0, { opacity: 0, filter: 'none' }],
				// The first tiles of the loop climb before the run starts, while the spark lights on them.
				[pass - 3 * NEAR, { opacity: 0.5, filter: 'none' }],
				[pass - 2 * NEAR, { opacity: 1, filter: 'none' }],
				[pass - NEAR, { opacity: 1, filter: bright }],
				[pass, { opacity: 1, filter: `${flare} ${bright}` }]
			];
			if (pass + HOT < f0) steps.push([pass + HOT, { opacity: 1, filter: bright }]);
			if (pass + TRAIL < f0) steps.push([pass + TRAIL, { opacity: 1, filter: 'none' }]);
			steps.push([f0, { opacity: 1, filter: bright }], [f1, { opacity: 1, filter: bright }]);
			stepped(lightEls[i], f1, steps);
		});
		stepped(lightsEl, f1, [
			[0, { filter: 'none' }],
			[f0 + 53, { filter: flare }],
			[f0 + 106, { filter: 'none' }],
			[f1, { filter: 'none' }]
		]);

		// The machine wakes: the board shudders an art pixel left and right, then drops out of the frame
		// under its own weight, slow at first.
		const [h0, h1] = SHUDDER;
		const [d0, d1] = DROP;
		const depth = h + 8 * u;
		sampled(
			boardEl,
			h0,
			d1,
			(t) => {
				if (t < h1) {
					const k = (t - h0) / (h1 - h0);
					return { transform: `translate(${k < 0.33 ? -u : k < 0.66 ? u : 0}px, 0px)` };
				}
				return { transform: `translate(0px, ${(depth * easeIn(Math.max(0, (t - d0) / (d1 - d0)))).toFixed(2)}px)` };
			},
			'forwards'
		);

		// The two hand overs, from finish events on the same clock as everything above.
		if (root) {
			const revealAt = root.animate([{ opacity: 1 }, { opacity: 1 }], { duration: d0 });
			revealAt.onfinish = reveal;
			const doneAt = root.animate([{ opacity: 1 }, { opacity: 1 }], { duration: d1 });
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
	const sdArt = sprite(SD_ART);
</script>

<div bind:this={root} class="unwrap" class:opening bind:clientWidth={w} bind:clientHeight={h} style:--u="{geo.u}px" style:--faint={glowColor('red', 0.5)} aria-hidden="true">
	{#if w && h}
		{@const g = geo}
		{@const px = (n: number) => `${n * g.u}px`}
		<div class="board" bind:this={boardEl}>
			<svg class="pcb" width={g.W * g.u} height={g.H * g.u} viewBox="0 0 {g.W} {g.H}">
				<rect class="fill" width={g.W} height={g.H} />
				<!-- The silkscreen round the tile grid, and the mounting holes in the margin. -->
				<rect class="frame" x={g.x0 - 2} y={g.y0 - 2} width={COLS * T + 4} height={ROWS * T + 4} />
				<rect class="fill" x={g.x0 - 1} y={g.y0 - 1} width={COLS * T + 2} height={ROWS * T + 2} />
				{#each g.holes as [x, y], i (i)}
					<rect class="ring" {x} {y} width="4" height="4" />
					<rect class="hole" x={x + 1} y={y + 1} width="2" height="2" />
				{/each}
				<!-- The pads: solid blocks with a rim, the rocks the loop goes round. -->
				{#each BOARD as row, r (r)}
					{#each [...row] as ch, c (c)}
						{#if ch === '#'}
							<rect class="rim" x={g.x0 + c * T + 1} y={g.y0 + r * T + 1} width={T - 2} height={T - 2} />
							<rect class="pad" x={g.x0 + c * T + 2} y={g.y0 + r * T + 2} width={T - 4} height={T - 4} />
						{/if}
					{/each}
				{/each}
			</svg>
			{#each TILES as tile, i (i)}
				<div class="tile" class:burnt={tile.burnt} style:left={px(g.x0 + tile.c * T)} style:top={px(g.y0 + tile.r * T)} style:width={px(T)} style:height={px(T)}>
					{#if tile.burnt}
						<svg class="soot" bind:this={sootBEls[i]} width={T * g.u} height={T * g.u} viewBox="0 0 {T} {T}">
							<path class="speck" d={tile.speck} />
						</svg>
						<div class="soot" bind:this={sootAEls[i]}>
							<svg width={T * g.u} height={T * g.u} viewBox="0 0 {T} {T}">
								<path class="char" d="M2 1h6v1h1v6h-1v1h-6v-1h-1v-6h1z" />
								<path class="speck" d={tile.speck} />
								<path class="speck" d="M3 3h1v1h-1zM6 6h1v1h-1zM6 2h1v1h-1z" />
							</svg>
							{#if tile.ember}
								<span class="ember" bind:this={emberEl} style:left={px(4)} style:top={px(4)} style:width={px(2)} style:height={px(2)}></span>
							{/if}
						</div>
					{/if}
					<div class="copper" bind:this={copperEls[i]}>
						{#each tile.ends as d, j (d)}
							<span
								class="half {d} {d === 'n' || d === 's' ? 'v' : 'h'}"
								bind:this={halfEls[i][j]}
								style:left={px(d === 'w' ? 0 : 4)}
								style:top={px(d === 'n' ? 0 : 4)}
								style:width={px(d === 'n' || d === 's' ? 2 : 6)}
								style:height={px(d === 'n' || d === 's' ? 6 : 2)}
							></span>
						{/each}
					</div>
				</div>
			{/each}
			<!-- The current's light over the copper, and its spark. -->
			<div class="lights" bind:this={lightsEl}>
				{#each TILES as tile, i (i)}
					<svg class="light" bind:this={lightEls[i]} style:left={px(g.x0 + tile.c * T)} style:top={px(g.y0 + tile.r * T)} width={T * g.u} height={T * g.u} viewBox="0 0 {T} {T}">
						<path d={shape(tile.ends)} />
					</svg>
				{/each}
				<span class="spark" bind:this={sparkEl} style:width={px(2)} style:height={px(2)} style:filter={glowFilter('ice', 1)}></span>
			</div>
		</div>

		<!-- The ribbon both ways, in four arms that slip off the sides as the knot gives. -->
		<span class="arm hz" bind:this={armEls[0]} style:left="0px" style:top={px(g.ky - 3)} style:width={px(g.kx)} style:height={px(6)}></span>
		<span class="arm hz" bind:this={armEls[1]} style:left={px(g.kx)} style:top={px(g.ky - 3)} style:width={px(g.W - g.kx)} style:height={px(6)}></span>
		<span class="arm vt" bind:this={armEls[2]} style:left={px(g.kx - 3)} style:top="0px" style:width={px(6)} style:height={px(g.ky - 3)}></span>
		<span class="arm vt" bind:this={armEls[3]} style:left={px(g.kx - 3)} style:top={px(g.ky + 3)} style:width={px(6)} style:height={px(g.H - g.ky - 3)}></span>

		<!-- The bow on the knot, and the tag hanging from it. -->
		<div class="bow" bind:this={bowEl} style:left={px(g.kx - 9)} style:top={px(g.ky - 6)}>
			<svg bind:this={bowArtEl} width={18 * g.u} height={12 * g.u} viewBox="0 0 9 6">
				<path class="bow-a" d={bowArt.a} />
				<path class="bow-b" d={bowArt.b} />
			</svg>
			{#if !compact}
				<div class="tag" bind:this={tagEl} style:left={px(9)} style:top={px(10)}>
					<div class="sway">
						<span class="string"></span>
						<span class="card" style:font-size="{Math.min(21.6, Math.max(15, 0.052 * Math.min(w, h)))}px">
							<span class="gt-warm">unwrap the code</span><span class="dim">spoilers inside</span>
						</span>
					</div>
				</div>
			{/if}
		</div>

		<!-- The borrowed screwdriver, resting off the frame at the upper right, its tip toward the knot. -->
		<div class="sd" style:left={px(g.tipX)} style:top={px(g.tipY)}>
			<div class="peek">
				<div class="sd-x" bind:this={sdXEl} style:transform="translateX({px(g.restX)})">
					<div class="sd-y" bind:this={sdYEl} style:transform="translateY({px(g.restY)})">
						<div class="sd-rot" bind:this={sdRotEl}>
							<svg width={SD_N * g.u} height={SD_N * g.u} viewBox="0 0 {SD_N} {SD_N}">
								<path class="sd-s" d={sdArt.s} />
								<path class="sd-f" d={sdArt.f} />
								<path class="sd-h" d={sdArt.h} />
								<path class="sd-g" d={sdArt.g} />
							</svg>
						</div>
					</div>
				</div>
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

	.board {
		position: absolute;
		inset: 0;
	}
	.pcb {
		position: absolute;
		left: 0;
		top: 0;
	}
	/* The trace side, dark enough for the replay's line to glow through. */
	.fill {
		fill: color-mix(in srgb, var(--line) 38%, var(--bg));
	}
	.frame {
		fill: color-mix(in srgb, var(--dim) 45%, var(--bg));
	}
	.ring,
	.rim {
		fill: var(--dim);
	}
	.hole {
		fill: var(--bg);
	}
	.pad {
		fill: var(--line);
	}

	.tile {
		position: absolute;
	}
	.soot {
		position: absolute;
		left: 0;
		top: 0;
	}
	/* Soot: darker than the board, so a burnt tile reads as a hole where a pad reads as a block. */
	.char {
		fill: color-mix(in srgb, var(--bg) 70%, var(--line));
	}
	.speck {
		fill: var(--dim);
	}
	.ember {
		position: absolute;
		background: var(--dim);
	}
	.copper {
		position: absolute;
		inset: 0;
	}
	/* The copper: teal strokes 2 art px wide; a burnt tile's draw in from their ends as it mends. */
	.half {
		position: absolute;
		background: var(--cool-mid);
	}
	.half.n {
		transform-origin: 50% 0;
	}
	.half.s {
		transform-origin: 50% 100%;
	}
	.half.w {
		transform-origin: 0 50%;
	}
	.half.e {
		transform-origin: 100% 50%;
	}
	.burnt .half.v {
		transform: scaleY(0);
	}
	.burnt .half.h {
		transform: scaleX(0);
	}

	.lights {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}
	.light {
		position: absolute;
		opacity: 0;
		fill: var(--cool-b);
	}
	.spark {
		position: absolute;
		left: 0;
		top: 0;
		opacity: 0;
		background: var(--spark);
	}

	/* The ribbon: flat gold, shaded an art pixel on its lower and right side, light from the top left. */
	.arm {
		position: absolute;
		box-sizing: border-box;
		background: var(--warm-a);
	}
	.arm.hz {
		border-bottom: var(--u) solid var(--warm-b);
	}
	.arm.vt {
		border-right: var(--u) solid var(--warm-b);
	}

	.bow {
		position: absolute;
	}
	/* A dark outline an art pixel wide, so the gold bow reads on the gold ribbon. */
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

	.sd {
		position: absolute;
		width: 0;
		height: 0;
	}
	/* Flipped about the tip so the shaft points up and right; the twist (`rotate`) turns it after. */
	.sd-rot {
		transform-origin: 0 0;
		transform: scaleY(-1);
	}
	.sd-s {
		fill: var(--text);
	}
	.sd-f {
		fill: var(--dim);
	}
	.sd-h {
		fill: var(--red-a);
	}
	.sd-g {
		fill: var(--red-b);
	}

	@media (prefers-reduced-motion: no-preference) {
		/* Idle: one burnt tile smoulders, its ember stepping off, faint, off. It keeps running on the
		   click, so nothing snaps: the scripted ember takes over from the step it shows. */
		.unwrap .ember {
			animation: smoulder 2600ms step-end infinite;
		}
		@keyframes smoulder {
			0%,
			100% {
				background: var(--dim);
			}
			55%,
			80% {
				background: var(--faint);
			}
		}

		/* Hover: the screwdriver's tip peeks in from the upper right and back, "start here". */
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
				translate: calc(var(--u) * -4) calc(var(--u) * 4);
			}
		}
	}
</style>

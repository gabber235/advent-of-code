<script lang="ts">
	import { untrack } from 'svelte';
	import type { UnwrapProps } from '#lib/extras.js';
	import { clipInsets, NO_INSETS, type Insets } from '#lib/unwrap/clip.js';
	import { easeIn, easeOut, flareFilter, glowColor, glowFilter, textGlow } from '#lib/replay/index.js';

	/**
	 * Day 12, Unfathomable Workshop: the code lies under the workshop's schematic, a square of room
	 * letters tied with the gold ribbon along the line from the front door to receiving. The ribbon
	 * slips off, every letter blooms into its little room of walls and floor in waves out from the front
	 * door, and you carry your crate along the shortest way to receiving on the right. Receiving's lamp
	 * lights up warm; then the plan folds up like a concertina onto its middle row, that row squeezes to
	 * the one glowing line you walked, and the line runs into the lamp and goes out, while the code
	 * powers on where the workshop was.
	 *
	 * The letters and the four room shapes are fixed data made up here (never the example or the
	 * input); the waves and the walk (a BFS over the plan's tiles) are worked out from them once.
	 *
	 * Every move is a Web Animation, so the year page's faster playback and the capture freeze hook
	 * reach it; `onreveal` and `onopened` come from finish events, never a timer.
	 *
	 * Beats (ms): jiggle 0 to 160, bow hops off and bands slip away 120 to 560 (anticipation). Rooms
	 * unfold in 7 waves 560 to 1660, you walk 1660 to 2460, receiving's lamp lights 2460 to 2620 (main).
	 * The outer rows fold 2620 to 2840, the next rows 2840 to 3060, the middle row squeezes to a line
	 * 3060 to 3240, the line runs into the lamp 3240 to 3360 (`onreveal`, so the line never lies
	 * across lit code), and the lamp steps down to dark 3360 to 3490 (`onopened`).
	 */
	let { opening, onopened, onreveal, compact = false }: UnwrapProps = $props();

	let w = $state(0);
	let h = $state(0);
	let root: HTMLElement | undefined = $state();

	/** In a comic panel the slanted frame cuts into the box: the plan keeps inside it. */
	let clip: Insets = $state(NO_INSETS);
	$effect(() => {
		if (!compact || !root || !w || !h) return;
		clip = clipInsets(root);
	});

	/** The recursive room: four kinds of room, two of them differing from the others only by case. */
	const LETTERS = ['WswSw', 'sWSws', 'wSsWS', 'SwWsw', 'wSswW'];
	/**
	 * Each kind's plain face, 5 by 5 tiles, `#` wall and `.` floor, a doorway in the middle of each
	 * side: `W` an open hall, `s` a hall round a pillar, `w` a wall from top right to bottom left (the
	 * left door meets the top one, the right the bottom), `S` its mirror.
	 */
	const ROOMS: Record<string, string[]> = {
		W: ['##.##', '#...#', '.....', '#...#', '##.##'],
		s: ['##.##', '#...#', '..#..', '#...#', '##.##'],
		w: ['##.##', '#..##', '..#..', '##..#', '##.##'],
		S: ['##.##', '##..#', '..#..', '#..##', '##.##']
	};
	const N = 5;
	const SIDE = N * N;
	/** The middle row of tiles, where the front door (left) and receiving (right) are. */
	const MID = Math.floor(SIDE / 2);
	/** The middle row and column of rooms, where the ribbon lies. */
	const MID_ROOM = Math.floor(N / 2);
	/** The four doorways of a room, as its tile and the neighbour's offset: top, right, bottom, left. */
	const DOORS = [
		{ x: 2, y: 0, dr: -1, dc: 0 },
		{ x: 4, y: 2, dr: 0, dc: 1 },
		{ x: 2, y: 4, dr: 1, dc: 0 },
		{ x: 0, y: 2, dr: 0, dc: -1 }
	];
	const inside = (r: number, c: number) => r >= 0 && r < N && c >= 0 && c < N;
	/** A doorway on the plan's outer edge is walled up, except the front door and receiving. */
	const open = (r: number, c: number, d: (typeof DOORS)[number]) => inside(r + d.dr, c + d.dc) || (r === 2 && ((c === 0 && d.dc === -1) || (c === N - 1 && d.dc === 1)));

	/** The whole plan, laid out plainly: true where a tile is floor. */
	const FLOOR: boolean[][] = Array.from({ length: SIDE }, (_, y) =>
		Array.from({ length: SIDE }, (_, x) => {
			const r = Math.floor(y / N);
			const c = Math.floor(x / N);
			const ty = y % N;
			const tx = x % N;
			const door = DOORS.find((d) => d.x === tx && d.y === ty);
			if (door && !open(r, c, door)) return false;
			return ROOMS[LETTERS[r][c]][ty][tx] === '.';
		})
	);

	/** The shortest walk from the front door to receiving, tile by tile (a BFS over the plan). */
	function shortest(): [number, number][] {
		const from: ([number, number] | null)[][] = FLOOR.map((row) => row.map(() => null));
		const queue: [number, number][] = [[0, MID]];
		from[MID][0] = [0, MID];
		for (let i = 0; i < queue.length; i++) {
			const [x, y] = queue[i];
			if (x === SIDE - 1 && y === MID) break;
			for (const [dx, dy] of [
				[1, 0],
				[0, -1],
				[0, 1],
				[-1, 0]
			]) {
				const nx = x + dx;
				const ny = y + dy;
				if (nx < 0 || ny < 0 || nx >= SIDE || ny >= SIDE || !FLOOR[ny][nx] || from[ny][nx]) continue;
				from[ny][nx] = [x, y];
				queue.push([nx, ny]);
			}
		}
		if (!from[MID][SIDE - 1]) return [];
		const path: [number, number][] = [[SIDE - 1, MID]];
		while (path[0][0] !== 0 || path[0][1] !== MID) path.unshift(from[path[0][1]][path[0][0]]!);
		return path;
	}
	const WALK = shortest();
	if (import.meta.env.DEV && !WALK.length) throw new Error('day 12 unwrap: the plan has no way from the front door to receiving');
	/**
	 * Your whole trip: from outside the front door, through it, along the walk to the threshold of
	 * receiving, whose lamp stands in the doorway before you.
	 */
	const TRIP: [number, number][] = [[-2, MID], [-1, MID], ...WALK];

	// The beats, in ms.
	const JIGGLE = [0, 160];
	const BOW = [120, 560];
	const BANDS = [140, 560];
	const UNFOLD = 560;
	const WAVE = 110;
	const STAGGER = 40;
	/** Each room: its letter swells, then the room draws in row by row and lands. */
	const SWELL = 60;
	const ROOM_MS = 260;
	const WALK_MS = [1660, 2460];
	/** The share of the walk spent getting up to speed, and as long again slowing to a stop. */
	const RAMP = 0.15;
	/** How long each leg pose holds while you walk. */
	const STRIDE = 100;
	const LAMP = [2460, 2500, 2540, 2600];
	const FOLD_OUT = [2620, 2840];
	const FOLD_IN = [2840, 3060];
	const SQUEEZE = [3060, 3240];
	const INTO = [3240, 3360];
	/**
	 * The lamp steps down a level at each: lit, faint, off, then it fades out in two steps, so no mark
	 * of it is left over the code at the end.
	 */
	const LAMP_OUT = [3360, 3390, 3420, 3450, 3475];
	/**
	 * The code powers on once the line has run into the lamp: lit any earlier, the squeezed line would
	 * lie across a line of code like a strikethrough.
	 */
	const REVEAL = INTO[1];
	const END = 3490;
	/**
	 * When, as a share of the walk, you have come a share `p` of the way: speed climbs evenly over the
	 * first RAMP of the time, holds, and falls evenly over the last (so a slow in and slow out, with a
	 * steady walk between).
	 */
	function walkTime(p: number) {
		const top = 1 / (1 - RAMP);
		const ramp = (top * RAMP) / 2;
		if (p < ramp) return Math.sqrt((2 * RAMP * p) / top);
		if (p > 1 - ramp) return 1 - Math.sqrt((2 * RAMP * (1 - p)) / top);
		return p / top + RAMP / 2;
	}
	/** Sampled moves take a keyframe this often, or ten per move when it is shorter. */
	const STEP = 10;

	/** The rooms in the order they unfold: by distance from the front door's room, top to bottom in a wave. */
	const ROOM_LIST = LETTERS.flatMap((row, r) => [...row].map((kind, c) => ({ r, c, kind, d: Math.abs(r - 2) + c })));
	const WAVES = [...new Set(ROOM_LIST.map((room) => room.d))].sort((a, b) => a - b);
	const START: number[][] = LETTERS.map(() => []);
	for (const d of WAVES) ROOM_LIST.filter((room) => room.d === d).forEach((room, i) => (START[room.r][room.c] = UNFOLD + d * WAVE + i * STAGGER));
	const land = (r: number, c: number) => START[r][c] + ROOM_MS;
	/** A doorway ticks once, when both its room and the neighbour it meets have landed. */
	const tickAt = (r: number, c: number, d: (typeof DOORS)[number]) => (inside(r + d.dr, c + d.dc) ? Math.max(land(r, c), land(r + d.dr, c + d.dc)) : null);

	/** A room's art in art pixels: a tile is 6 by 6, a wall tile dim with a dark edge along its foot. */
	const A = 6;
	const cell = (x: number, y: number, cw = 1, ch = 1) => `M${x} ${y}h${cw}v${ch}h${-cw}z`;
	function roomArt(r: number, c: number) {
		let walls = '';
		let edges = '';
		for (let ty = 0; ty < N; ty++)
			for (let tx = 0; tx < N; tx++) {
				if (FLOOR[r * N + ty][c * N + tx]) continue;
				walls += cell(tx * A, ty * A, A, A);
				// The wall's lit face, where it meets the floor below it.
				if (ty < N - 1 && FLOOR[r * N + ty + 1][c * N + tx]) edges += cell(tx * A, ty * A + A - 1, A, 1);
			}
		return { walls, edges };
	}
	const ART = LETTERS.map((row, r) => [...row].map((_, c) => roomArt(r, c)));

	/** You, 6 by 6 art pixels: the crate held up over your head, you in ice; two leg poses for the walk. */
	const YOU = { crate: '.cccc.', grip: 'icccci', arms: 'i.ii.i', body: '..ii..' };
	const YOU_ART = [YOU.crate, YOU.grip, YOU.arms, YOU.body, YOU.body];
	function sprite(rows: string[], key: string) {
		let d = '';
		rows.forEach((row, j) => [...row].forEach((k, i) => k === key && (d += cell(i, j))));
		return d;
	}
	const youCrate = sprite(YOU_ART, 'c');
	const youBody = sprite(YOU_ART, 'i');
	const legsApart = cell(1, 5) + cell(4, 5);
	const legsTogether = cell(2, 5) + cell(3, 5);

	/** The bow: `a` gold, `b` its darker folds. */
	const BOW_ART = ['.aa...aa.', 'abba.abba', '.aabbbaa.', '..abbba..', '.aa.b.aa.', 'aa..b..aa'];
	const bowA = sprite(BOW_ART, 'a');
	const bowB = sprite(BOW_ART, 'b');

	const geo = $derived.by(() => {
		const ins = compact ? clip : NO_INSETS;
		const aw = w - ins.l - ins.r;
		const ah = h - ins.t - ins.b;
		// Your whole trip, from two tiles outside the front door to receiving's doorway a tile past the
		// plan, fits the width with a little room to spare; a tile is whole art pixels.
		const span = SIDE + 3;
		const raw = Math.min((aw - 6) / span, ah / (SIDE + 1));
		const T = raw >= 12 ? Math.min(18, Math.floor(raw / 6) * 6) : Math.max(3, Math.floor(raw));
		const u = T / A;
		const P = SIDE * T;
		const R = N * T;
		const px = Math.round(ins.l + (aw - span * T) / 2 + 2 * T);
		// The plan sits in the middle of the panel, so no part of it is left empty.
		const py = Math.round(ins.t + (ah - P) / 2);
		const seam = (k: number) => py + k * R;
		const midY = py + MID * T + T / 2;
		// The ribbon is a room wide, so it lies over whole letters, never across one; the bow, outline
		// and all, fits on the square where the bands cross.
		const bu = Math.max(2, Math.floor(R / 11));
		// The lamp stands in receiving's doorway, an art pixel clear of the tile where you stop, so you
		// never cover it.
		const lampX = px + SIDE * T + u;
		return { u, T, P, R, px, py, seam, midY, bu, lampX };
	});

	let sheetEl: HTMLElement | undefined = $state();
	let stripEls: HTMLElement[] = $state([]);
	let g01El: HTMLElement | undefined = $state();
	let g34El: HTMLElement | undefined = $state();
	let squeezeEl: HTMLElement | undefined = $state();
	let intoEl: HTMLElement | undefined = $state();
	let lineEl: HTMLElement | undefined = $state();
	let lampEl: HTMLElement | undefined = $state();
	let letterEls: HTMLElement[][] = $state(LETTERS.map(() => []));
	let roomEls: SVGSVGElement[][] = $state(LETTERS.map(() => []));
	let doorEls: SVGRectElement[][][] = $state(LETTERS.map((row) => [...row].map(() => [])));
	let walkerEl: HTMLElement | undefined = $state();
	let apartEl: SVGPathElement | undefined = $state();
	let togetherEl: SVGPathElement | undefined = $state();
	let stepEls: HTMLElement[] = $state([]);
	let bowEl: HTMLElement | undefined = $state();
	let bowArtEl: SVGSVGElement | undefined = $state();
	let hBandEl: HTMLElement | undefined = $state();
	let vBandEl: HTMLElement | undefined = $state();

	/** One Web Animation from `from` to `to` ms, a keyframe every STEP ms from `pose`. */
	function sampled(el: Element | undefined, from: number, to: number, pose: (t: number) => Keyframe) {
		if (!el) return;
		const frames: Keyframe[] = [];
		const step = Math.min(STEP, (to - from) / 10);
		for (let t = from; t < to - 1e-6; t += step) frames.push({ ...pose(t), offset: (t - from) / (to - from) });
		frames.push({ ...pose(to), offset: 1 });
		return el.animate(frames, { delay: from, duration: to - from, fill: 'both' });
	}

	/** A run of held values from 0 to END: each holds from its time until the next one's. */
	function held(el: Element | undefined, at: [number, Keyframe][]) {
		if (!el) return;
		const frames = at.map(([t, k]) => ({ ...k, offset: t / END, easing: 'step-end' }));
		return el.animate(frames, { duration: END, fill: 'both' });
	}

	/** A fold on a seam: the part scales to nothing toward its hinge, a shade darker at each third. */
	function fold(el: Element | undefined, [a, b]: number[]) {
		if (!el) return;
		el.animate([{ transform: 'scaleY(1)' }, { transform: 'scaleY(0)' }], { delay: a, duration: b - a, easing: 'cubic-bezier(0.55, 0, 1, 0.45)', fill: 'both' });
		const third = (b - a) / 3;
		held(el, [
			[0, { filter: 'brightness(1)' }],
			[a + third, { filter: 'brightness(0.8)' }],
			[a + 2 * third, { filter: 'brightness(0.6)' }],
			[END, { filter: 'brightness(0.6)' }]
		]);
	}

	/** Starts every motion at once, on the moment the unwrap starts. */
	function play(g: typeof geo) {
		const { u, T } = g;
		const fall = 'cubic-bezier(0.55, 0, 1, 0.45)';

		// The sheet jiggles an art pixel left, right and back.
		held(sheetEl, [
			[0, { transform: 'translateX(0px)' }],
			[JIGGLE[0] + 40, { transform: `translateX(${-u}px)` }],
			[JIGGLE[0] + 100, { transform: `translateX(${u}px)` }],
			[JIGGLE[1], { transform: 'translateX(0px)' }],
			[END, { transform: 'translateX(0px)' }]
		]);

		// The bow is soft: it squashes, hops up along the down band, stretching, and falls out of the
		// bottom with the tag hanging from it, dragging the down band off with it. It stays on its own
		// ribbon the whole way, so it never falls across a letter.
		const [b0, b1] = BOW;
		const hop = 8 * g.bu;
		const bowFall = h - g.py + 8;
		const bowY = (t: number) => {
			const k = (t - b0) / (b1 - b0);
			const drop = Math.max(0, (k - 0.35) / 0.65);
			return k < 0.12 ? 0 : k < 0.35 ? -hop * easeOut((k - 0.12) / 0.23) : -hop + (bowFall + hop) * easeIn(drop);
		};
		sampled(bowEl, b0, b1, (t) => ({ transform: `translateY(${bowY(t).toFixed(2)}px)` }));
		// The down band springs up an art pixel as the bow tugs it, then goes where the bow goes.
		sampled(vBandEl, b0, b1, (t) => {
			const k = (t - b0) / (b1 - b0);
			const tug = -g.bu * easeOut(Math.min(1, Math.max(0, (k - 0.12) / 0.15)));
			return { transform: `translateY(${Math.max(tug, bowY(t)).toFixed(2)}px)` };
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
		// The across band slips off along its own line: freed of the bow it springs back an art pixel,
		// then slides off under its weight, tag and all, right off the paper past the panel's edge, so
		// nothing on it is ever cut mid paper.
		hBandEl?.animate(
			[
				{ offset: 0, transform: 'translateX(0px)', easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
				{ offset: 0.18, transform: `translateX(${-g.bu}px)`, easing: fall },
				{ offset: 1, transform: `translateX(${Math.ceil(w - g.px) + 2}px)` }
			],
			{ delay: BANDS[0], duration: BANDS[1] - BANDS[0], fill: 'both' }
		);

		// The rooms unfold. Each letter swells a step and goes faint violet, then its room draws in over
		// it a row of tiles at a time (a beam drawing rows) as the letter fades by steps, and its doorways
		// tick faint as they meet a neighbour's.
		const hum = textGlow('violet', { level: 0.5 });
		ROOM_LIST.forEach(({ r, c }) => {
			const s = START[r][c];
			const draw = (ROOM_MS - SWELL) / N;
			held(letterEls[r][c], [
				[0, { color: 'var(--cool-a)', textShadow: 'none', opacity: 1, transform: 'scale(1)' }],
				[s, { color: 'color-mix(in srgb, var(--cool-a) 50%, var(--violet-a))', textShadow: 'none', opacity: 1, transform: 'scale(1.12)' }],
				[s + SWELL / 2, { color: 'var(--violet-a)', textShadow: hum, opacity: 1, transform: 'scale(1.12)' }],
				[s + SWELL + draw, { color: 'var(--violet-a)', textShadow: hum, opacity: 0.66, transform: 'scale(1.12)' }],
				[s + SWELL + 2 * draw, { color: 'var(--violet-a)', textShadow: hum, opacity: 0.33, transform: 'scale(1.12)' }],
				[s + SWELL + 3 * draw, { color: 'var(--violet-a)', textShadow: 'none', opacity: 0, transform: 'scale(1.12)' }],
				[END, { color: 'var(--violet-a)', textShadow: 'none', opacity: 0, transform: 'scale(1.12)' }]
			]);
			// Drawn in place on the tile grid, never lifted, so a room still drawing lines up with its
			// landed neighbours.
			const rows: [number, Keyframe][] = [[0, { clipPath: 'inset(0 0 100% 0)' }]];
			for (let k = 1; k <= N; k++) rows.push([s + SWELL + (k - 1) * draw, { clipPath: `inset(0 0 ${(100 * (N - k)) / N}% 0)` }]);
			rows.push([END, { clipPath: 'inset(0 0 0% 0)' }]);
			held(roomEls[r][c], rows);
			DOORS.forEach((d, i) => {
				const at = tickAt(r, c, d);
				if (at === null) return;
				held(doorEls[r][c][i], [
					[0, { opacity: 0 }],
					[at, { opacity: 1 }],
					[at + 100, { opacity: 0 }],
					[END, { opacity: 0 }]
				]);
			});
		});

		// The walk: tile to tile, getting up to speed from a standstill and slowing to a stop in
		// receiving, a steady pace between; the legs swap on a stride of their own, footprints behind.
		const [w0, w1] = WALK_MS;
		const tileAt = TRIP.map((_, k) => w0 + (w1 - w0) * walkTime(k / (TRIP.length - 1)));
		const [x0, y0] = TRIP[0];
		walkerEl?.animate(
			TRIP.map(([x, y], k) => ({ offset: (tileAt[k] - w0) / (w1 - w0), transform: `translate(${(x - x0) * T}px, ${(y - y0) * T}px)` })),
			{ delay: w0, duration: w1 - w0, easing: 'linear', fill: 'both' }
		);
		const legs = (apart: boolean): [number, Keyframe][] => {
			const pose = (a: boolean): Keyframe => ({ visibility: a === apart ? 'visible' : 'hidden' });
			const at: [number, Keyframe][] = [[0, pose(true)]];
			let stride = 0;
			for (let t = w0 + STRIDE / 2; t < w1 - STRIDE / 2; t += STRIDE) at.push([t, pose(stride++ % 2 === 1)]);
			at.push([w1, pose(true)], [END, pose(true)]);
			return at;
		};
		// You and your crate are solid: the paper folds and squeezes, you never do. You fade out in steps
		// while the rows fold onto yours, gone before your row squeezes to its line.
		const out = (FOLD_IN[1] - FOLD_IN[0]) / 3;
		held(walkerEl, [
			[0, { opacity: 1 }],
			[FOLD_IN[0], { opacity: 0.66 }],
			[FOLD_IN[0] + out, { opacity: 0.33 }],
			[FOLD_IN[0] + 2 * out, { opacity: 0 }],
			[END, { opacity: 0 }]
		]);
		held(apartEl, legs(true));
		held(togetherEl, legs(false));
		TRIP.forEach((_, k) =>
			held(stepEls[k], [
				[0, { visibility: 'hidden' }],
				[tileAt[k], { visibility: 'visible' }],
				[END, { visibility: 'visible' }]
			])
		);

		// Receiving's lamp: off, then a step at a time up to a flare and back to bright; it steps down
		// and out once the line has run into it.
		const bright = glowFilter('warm', 1);
		held(lampEl, [
			[0, { background: 'var(--dim)', filter: 'none', opacity: 1 }],
			[LAMP[0], { background: glowColor('warm', 0.5), filter: 'none', opacity: 1 }],
			[LAMP[1], { background: 'var(--warm-a)', filter: 'none', opacity: 1 }],
			[LAMP[2], { background: 'var(--warm-a)', filter: `${bright} ${flareFilter(1.35)}`, opacity: 1 }],
			[LAMP[3], { background: 'var(--warm-a)', filter: bright, opacity: 1 }],
			[LAMP_OUT[0], { background: 'var(--warm-a)', filter: 'none', opacity: 1 }],
			[LAMP_OUT[1], { background: glowColor('warm', 0.5), filter: 'none', opacity: 1 }],
			[LAMP_OUT[2], { background: 'var(--dim)', filter: 'none', opacity: 1 }],
			[LAMP_OUT[3], { background: 'var(--dim)', filter: 'none', opacity: 0.4 }],
			[LAMP_OUT[4], { background: 'var(--dim)', filter: 'none', opacity: 0 }],
			[END, { background: 'var(--dim)', filter: 'none', opacity: 0 }]
		]);

		// The fold: rows 0 and 4 fold on their seams onto rows 1 and 3, then those onto the middle row.
		fold(stripEls[0], FOLD_OUT);
		fold(stripEls[4], FOLD_OUT);
		fold(g01El, FOLD_IN);
		fold(g34El, FOLD_IN);

		// The middle row squeezes to one line of the walk, which steps up to lit, then runs into the lamp.
		squeezeEl?.animate([{ transform: 'scaleY(1)' }, { transform: `scaleY(${u / g.R})` }], {
			delay: SQUEEZE[0],
			duration: SQUEEZE[1] - SQUEEZE[0],
			easing: fall,
			fill: 'both'
		});
		const q = (SQUEEZE[1] - SQUEEZE[0]) / 3;
		held(lineEl, [
			[0, { opacity: 0, filter: 'none' }],
			[SQUEEZE[0] + q, { opacity: 0.5, filter: 'none' }],
			[SQUEEZE[0] + 2 * q, { opacity: 1, filter: 'none' }],
			[SQUEEZE[1], { opacity: 1, filter: glowFilter('mid', 0.5) }],
			[END, { opacity: 1, filter: glowFilter('mid', 0.5) }]
		]);
		intoEl?.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { delay: INTO[0], duration: INTO[1] - INTO[0], easing: fall, fill: 'both' });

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

	const humGlow = textGlow('violet', { level: 0.5 });
	/** A doorway meeting its neighbour's glows faint in the unfolding's violet. */
	const tickColor = glowColor('violet', 0.5);
	/** The letters under the ribbon (the middle row and column) stay hidden until it slips off. */
	const tied = (r: number, c: number) => r === MID_ROOM || c === MID_ROOM;
	/** The hum walks the letters that show, in reading order, one every HUM_EACH ms round a 3 s loop. */
	const SHOWN = LETTERS.flatMap((row, r) => [...row].map((_, c) => [r, c]).filter(([, c]) => !tied(r, c)));
	const HUM_EACH = 3000 / SHOWN.length;
	const humOrder = (r: number, c: number) => SHOWN.findIndex(([sr, sc]) => sr === r && sc === c);
	/** Which band of paper (room row) a tile belongs to. */
	const rowOf = (y: number) => Math.floor(y / N);
</script>

{#snippet strip(r: number, g: typeof geo, top: number, bottom: number)}
	<div class="layer" bind:this={stripEls[r]} style:transform-origin="0 {r < 2 ? g.seam(r + 1) : r > 2 ? g.seam(r) : g.midY}px">
		<div
			class="paper"
			style:top="{top}px"
			style:height="{bottom - top}px"
			style:background-size="{g.T}px {g.T}px"
			style:background-position="{g.px % g.T}px {(((g.py - top) % g.T) + g.T) % g.T}px"
		></div>
		{#each [...LETTERS[r]] as kind, c (c)}
			{@const x = g.px + c * g.R}
			{@const y = g.py + r * g.R}
			<span
				class="letter"
				class:tied={tied(r, c)}
				bind:this={letterEls[r][c]}
				style:left="{x}px"
				style:top="{y}px"
				style:width="{g.R}px"
				style:height="{g.R}px"
				style:font-size="{Math.round(0.8 * g.R)}px"
				style:animation-delay="{humOrder(r, c) * HUM_EACH}ms">{kind}</span
			>
			<svg class="room" bind:this={roomEls[r][c]} style:left="{x}px" style:top="{y}px" width={g.R} height={g.R} viewBox="0 0 {N * A} {N * A}">
				<rect class="floor" width={N * A} height={N * A} />
				<path class="wall" d={ART[r][c].walls} />
				<path class="edge" d={ART[r][c].edges} />
				{#each DOORS as d, i (i)}
					<rect class="tick" bind:this={doorEls[r][c][i]} x={d.x * A} y={d.y * A} width={A} height={A} style:fill={tickColor} />
				{/each}
			</svg>
		{/each}
		{#each TRIP as [x, y], k (k)}
			{#if rowOf(y) === r}
				<span class="step" bind:this={stepEls[k]} style:left="{g.px + x * g.T + 2 * g.u}px" style:top="{g.py + y * g.T + 2 * g.u}px" style:width="{2 * g.u}px" style:height="{2 * g.u}px"></span>
			{/if}
		{/each}
	</div>
{/snippet}

<div bind:this={root} class="unwrap" class:opening class:compact bind:clientWidth={w} bind:clientHeight={h} style:--u="{geo.u}px" style:--hum={humGlow} aria-hidden="true">
	{#if w && h}
		{@const g = geo}
		<div class="layer sheet" bind:this={sheetEl}>
			<!-- The plan's five rows of rooms, each on its own band of paper, folded later on its seams. -->
			<div class="layer" bind:this={g01El} style:transform-origin="0 {g.seam(2)}px">
				{@render strip(1, g, g.seam(1), g.seam(2))}
				{@render strip(0, g, 0, g.seam(1))}
			</div>
			<div class="layer" bind:this={g34El} style:transform-origin="0 {g.seam(3)}px">
				{@render strip(3, g, g.seam(3), g.seam(4))}
				{@render strip(4, g, g.seam(4), h)}
			</div>
			<div class="layer" bind:this={intoEl} style:transform-origin="{g.lampX}px {g.midY}px">
				<div class="layer" bind:this={squeezeEl} style:transform-origin="0 {g.midY}px">
					{@render strip(2, g, g.seam(2), g.seam(3))}
					<!-- The front door and receiving: short stubs of wall either side of the doorway. -->
					{#each [-1, SIDE] as x (x)}
						{#each [MID - 1, MID + 1] as y (y)}
							<span class="stub" style:left="{g.px + x * g.T}px" style:top="{g.py + y * g.T}px" style:width="{g.T}px" style:height="{g.T}px"></span>
						{/each}
					{/each}
					<!-- You, outside the front door with your crate. -->
					<div class="walker" bind:this={walkerEl} style:left="{g.px + TRIP[0][0] * g.T}px" style:top="{g.py + MID * g.T}px">
						<div class="peek">
							<svg width={g.T} height={g.T} viewBox="0 0 {A} {A}">
								<path class="crate" d={youCrate} />
								<path class="you" d={youBody} />
								<path class="you" bind:this={apartEl} d={legsApart} />
								<path class="you together" bind:this={togetherEl} d={legsTogether} />
							</svg>
						</div>
					</div>
				</div>
				<span class="line" bind:this={lineEl} style:left="{g.px + TRIP[0][0] * g.T}px" style:width="{g.lampX - g.px - TRIP[0][0] * g.T}px" style:top="{g.midY - g.u / 2}px" style:height="{g.u}px"></span>
			</div>
			<!-- Receiving's lamp at the back of its alcove. -->
			<span class="lamp" bind:this={lampEl} style:left="{g.lampX}px" style:top="{g.midY - 2 * g.u}px" style:width="{3 * g.u}px" style:height="{4 * g.u}px"></span>

			<!-- The ribbon, a room wide: across the middle row from door to door, and down the middle
			     column. Nothing clips it: it leaves past the panel's own edges. -->
			<span class="band v" bind:this={vBandEl} style:left="{g.px + MID_ROOM * g.R}px" style:top="{g.py}px" style:width="{g.R}px" style:height="{g.P}px"></span>
			<div class="slot" style:left="{g.px}px" style:top="{g.seam(MID_ROOM)}px" style:width="{g.P}px" style:height="{g.R}px">
				<div class="ribbon" bind:this={hBandEl}>
					<span class="band h"></span>
					<!-- The tag lies flat on the across band beside the bow (the plan is seen from above), so
					     it covers no letter and leaves with its band. -->
					{#if !compact}
						<div class="tag" style:left="{(MID_ROOM + 2) * g.R}px" style:top="{g.R / 2}px">
							<div class="sway">
								<span class="card" style:font-size="{Math.min(21.6, Math.max(12.5, (2 * g.R - 36) / 6))}px">
									<span class="gt-warm">unwrap the code</span><span class="dim">spoilers inside</span>
								</span>
							</div>
						</div>
					{/if}
				</div>
			</div>
			<div class="bow" bind:this={bowEl} style:left="{g.px + MID_ROOM * g.R + (g.R - 9 * g.bu) / 2}px" style:top="{g.midY - 3 * g.bu}px">
				<svg bind:this={bowArtEl} width={9 * g.bu} height={6 * g.bu} viewBox="0 0 9 6" style:--bu="{g.bu}px">
					<path class="bow-a" d={bowA} />
					<path class="bow-b" d={bowB} />
				</svg>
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
	.layer {
		position: absolute;
		inset: 0;
	}
	.layer > * {
		position: absolute;
	}
	svg {
		display: block;
		shape-rendering: crispEdges;
	}

	/* Dark schematic paper toward deep blue, a faint grid of tiles. */
	.paper {
		left: 0;
		right: 0;
		background-color: color-mix(in srgb, var(--bg) 88%, var(--cool-c));
		background-image:
			linear-gradient(to right, color-mix(in srgb, var(--line) 55%, transparent) 1px, transparent 1px),
			linear-gradient(to bottom, color-mix(in srgb, var(--line) 55%, transparent) 1px, transparent 1px);
	}

	.letter {
		display: grid;
		place-items: center;
		font-family: var(--pixel);
		line-height: 1;
		color: var(--cool-a);
		text-shadow: none;
	}
	.room {
		clip-path: inset(0 0 100% 0);
	}
	.floor {
		fill: var(--bg);
	}
	.wall,
	.stub {
		fill: var(--dim);
		background: var(--dim);
	}
	.edge {
		fill: var(--line);
	}
	.tick {
		opacity: 0;
	}
	.step {
		background: var(--cool-mid);
		visibility: hidden;
	}
	.line {
		background: var(--cool-mid);
		opacity: 0;
	}
	.lamp {
		background: var(--dim);
	}

	/* The supplies you carry: red, a second warm group, so the load reads apart from you, the walls
	   and the trail, and gold stays the ribbon's and the lamp's. */
	.crate {
		fill: var(--red-a);
	}
	.you {
		fill: var(--cool-b);
	}
	.together {
		visibility: hidden;
	}

	.band {
		display: block;
		background: var(--warm-a);
		box-sizing: border-box;
	}
	.ribbon,
	.band.h {
		position: absolute;
		inset: 0;
	}
	.band.h {
		border-bottom: calc(var(--u) * 1) solid var(--warm-b);
	}
	.band.v {
		border-right: calc(var(--u) * 1) solid var(--warm-b);
	}
	/* A dark outline an art pixel wide, so the gold bow reads on the gold bands. */
	.bow svg {
		transform-origin: 50% 100%;
		filter: drop-shadow(var(--bu) 0 0 var(--bg)) drop-shadow(calc(var(--bu) * -1) 0 0 var(--bg)) drop-shadow(0 var(--bu) 0 var(--bg))
			drop-shadow(0 calc(var(--bu) * -1) 0 var(--bg));
	}
	.bow-a {
		fill: var(--warm-a);
	}
	.bow-b {
		fill: var(--warm-b);
	}
	.tag {
		position: absolute;
	}
	.sway {
		display: flex;
		flex-direction: column;
		align-items: center;
		translate: -50% -50%;
	}
	.card {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 1px;
		padding: 4px 10px;
		font-family: var(--pixel);
		line-height: 1;
		white-space: nowrap;
		background: var(--bg);
		border: 1px solid var(--warm-b);
		box-shadow: 0 0 8px color-mix(in srgb, var(--warm-b) 25%, transparent);
	}
	.card .dim {
		font-size: 0.8em;
	}

	@media (prefers-reduced-motion: no-preference) {
		/* Idle: one letter at a time hums with the folded space, a faint violet halo, in reading order;
		   the tag sways an art pixel. Both stop once it opens. */
		.unwrap:not(.opening) .letter:not(.tied) {
			animation: hum 3000ms step-end infinite;
		}
		@keyframes hum {
			0% {
				text-shadow: var(--hum);
			}
			4%,
			100% {
				text-shadow: none;
			}
		}
		.unwrap:not(.opening) .sway {
			animation: sway 2800ms step-end infinite;
		}
		@keyframes sway {
			0%,
			100% {
				translate: -50% -50%;
			}
			40% {
				translate: calc(-50% + var(--u)) -50%;
			}
			70% {
				translate: -50% -50%;
			}
		}

		/* Hover: you step a whole tile into the front door, look in, and step back, "start here". */
		:global(.present:hover) .unwrap:not(.opening):not(.compact) .peek,
		:global(.present:focus-visible) .unwrap:not(.opening):not(.compact) .peek {
			animation: peek 250ms;
		}
		@keyframes peek {
			0% {
				transform: translateX(0);
				animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1);
			}
			40%,
			60% {
				transform: translateX(calc(var(--u) * 6));
				animation-timing-function: cubic-bezier(0.55, 0, 1, 0.45);
			}
			100% {
				transform: translateX(0);
			}
		}
	}
</style>

<script lang="ts">
	import { untrack } from 'svelte';
	import type { UnwrapProps } from '#lib/extras.js';
	import { clipInsets, NO_INSETS, type Insets } from '#lib/unwrap/clip.js';
	import { easeIn, easeInOut, easeOut, flareFilter, glowColor, glowFilter } from '#lib/replay/index.js';

	/**
	 * Day 10, Icy Expanse: on the frozen lake the code lies under a sheet of ice with a little crystal
	 * maze showing through it, tied with a gold ribbon. The radio on the shore clicks on, the bow hops
	 * off and the bands slip away; then the radio sends three broadcasts. At each one all three robots in
	 * the maze lurch the same way at once: some glide a tile, one bumps a crystal and snaps back. After
	 * the third every robot sits in a shelter, the shelter lamps step up together and flare, the crystals
	 * light, and the ice goes clear cell by cell, spreading outward from the lit shelters, while the code
	 * powers on beneath it.
	 *
	 * The maze, the robots and the commands are fixed data (never the input); the moves are worked out
	 * from them with the bump rule, so every robot does what the broadcast says. Everything rests on
	 * whole art pixels: a tile is 8 of them, sized from the panel.
	 *
	 * Every move is a Web Animation, so the year page's faster playback and the capture freeze hook
	 * reach it; `onreveal` and `onopened` come from finish events, never a timer.
	 *
	 * Beats (ms): the radio clicks on 0 to 160 and the bow hops off 80 to 540 while the bands slip away
	 * (anticipation). Broadcasts at 540, 960 and 1380, 420 each: the arrow steps onto the display, three
	 * rings leave the antenna, the robots act 150 to 390 into it; a lamp steps faint the moment its
	 * robot is home and lit 60 ms later. All lit 1900 to 2140: lamps bright, flare, bright; crystals lit.
	 * The thaw runs from 2140: at each cell's front the ice frosts pale and what lies under it goes,
	 * then the bare ice steps clear, 240 ms a cell, the farthest cell starting at 2760 (`onreveal` 60 ms
	 * in, `onopened` at 3000). No mark is left in a cell by the time the code shows through it.
	 */
	let { opening, onopened, onreveal, compact = false }: UnwrapProps = $props();

	let w = $state(0);
	let h = $state(0);
	let root: HTMLElement | undefined = $state();

	/** In a comic panel the slanted frame cuts into the box: the maze and the radio keep inside it. */
	let clip: Insets = $state(NO_INSETS);
	$effect(() => {
		if (!compact || !root || !w || !h) return;
		clip = clipInsets(root);
	});

	/** The maze under the ice: `#` crystal, `.` lakebed, `S` shelter, `A B C` robots on lakebed. */
	const MAZE = ['#########', '#..A#B.##', '#.S#..S.#', '##.C#.#.#', '#..S..#.#', '#########'];
	const COLS = MAZE[0].length;
	const ROWS = MAZE.length;
	const at = (x: number, y: number) => MAZE[y]?.[x] ?? '#';
	/** The broadcasts, in order, as a tile step. */
	const COMMANDS: [number, number][] = [
		[-1, 0],
		[0, 1],
		[1, 0]
	];
	/** Where the ribbon lies: on the seam above row 3 and the seam left of column 5. */
	const SEAM_ROW = 3;
	const SEAM_COL = 5;

	const ROBOTS = MAZE.flatMap((row, y) => [...row].flatMap((ch, x) => (/[A-Z]/.test(ch) && ch !== 'S' ? [{ x, y }] : [])));
	const SHELTERS = MAZE.flatMap((row, y) => [...row].flatMap((ch, x) => (ch === 'S' ? [{ x, y }] : [])));
	const CRYSTALS = MAZE.flatMap((row, y) => [...row].flatMap((ch, x) => (ch === '#' ? [{ x, y }] : [])));

	type Move = { from: { x: number; y: number }; to: { x: number; y: number }; bump: { x: number; y: number } | null };
	/** Every robot's move at every broadcast: a glide one tile on, or a bump into the crystal there. */
	const MOVES: Move[][] = ROBOTS.map((start) => {
		let p = { ...start };
		return COMMANDS.map(([dx, dy]) => {
			const next = { x: p.x + dx, y: p.y + dy };
			const move = at(next.x, next.y) === '#' ? { from: p, to: p, bump: next } : { from: p, to: next, bump: null };
			p = move.to;
			return move;
		});
	});

	// The beats, in ms.
	const RADIO = [0, 80, 160];
	const BOW = [80, 540];
	const BANDS = [140, 540];
	const CAST = 540;
	const CAST_MS = 420;
	/** Within a broadcast: the rings leave the antenna, then the robots act. */
	const RINGS = [40, 80, 120];
	const RING_ON = 90;
	const ACT = [150, 390];
	/** When a bump hits, as a share of the robot's act. */
	const HIT = 0.5;
	/** A lamp holds each step this long: faint the moment its robot is home, then lit. */
	const LAMP_STEP = 60;
	/** The last robots are home at 1770 (the third act's end); their lamps step faint, lit, then all go bright. */
	const ALL_LIT = 1900;
	const THAW = 2140;
	/** The front reaches the farthest cell this long after THAW; each cell takes CLEAR to go clear. */
	const SPREAD = 620;
	const CLEAR = 240;
	const REVEAL = 60;
	const END = THAW + SPREAD + CLEAR;
	/** Sampled moves take a keyframe this often, or ten per move when it is shorter. */
	const STEP = 10;

	/** A tile's pictures, 8 by 8 art px. */
	const CRYSTAL = ['..b...b.', '.bab.bab', '.bab.bab', 'baaab.ab', 'baaabbab', 'baaabaab', 'bbaaabab', '.bbbbbb.'];
	/** A shelter's hatch: a ring round the tile, open at the top where its lamp sits. */
	const SHELTER = ['ddd..ddd', 'd......d', 'd......d', 'd......d', 'd......d', 'd......d', 'd......d', 'dddddddd'];
	const ROBOT = ['........', '........', '..aaaa..', '.aaaaaa.', '.abbbba.', '.aaaaaa.', '.cc..cc.', '.cc..cc.'];
	/** The radio's arrows, 5 by 5. */
	const ARROWS = [
		['..a..', '.a...', 'aaaaa', '.a...', '..a..'],
		['..a..', '..a..', 'a.a.a', '.aaa.', '..a..'],
		['..a..', '...a.', 'aaaaa', '...a.', '..a..']
	];
	/** The bow: `a` gold, `b` its darker folds. */
	const BOW_ART = ['.aa...aa.', 'abba.abba', '.aabbbaa.', '..abbba..', '.aa.b.aa.', 'aa..b..aa'];
	/** The radio, 14 by 14 art px with its antenna; the antenna's tip is here. */
	const TIP = { x: 11, y: 0 };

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
	/** A ring of the broadcast: a pixel arc of radius `r` round the antenna's tip, up and to the right. */
	function ring(r: number) {
		const seen = new Set<string>();
		let d = '';
		for (let a = -160; a <= -20; a += 4) {
			const x = Math.round(r * Math.cos((a * Math.PI) / 180));
			const y = Math.round(r * Math.sin((a * Math.PI) / 180));
			const k = `${x},${y}`;
			if (seen.has(k)) continue;
			seen.add(k);
			d += cell(x, y);
		}
		return d;
	}
	const RING_R = [3, 6, 9];
	const ringArt = RING_R.map(ring);

	/** Distance in tiles from a tile's centre to the nearest shelter, where the thaw starts. */
	const fromShelters = (x: number, y: number) => Math.min(...SHELTERS.map((s) => Math.hypot(x - s.x, y - s.y)));

	const geo = $derived.by(() => {
		const ins = compact ? clip : NO_INSETS;
		const aw = w - ins.l - ins.r;
		// The maze and radio sit in the middle of the panel; only a panel far taller than wide (more
		// than 1.5 times) keeps them in its upper part, where the reader is looking.
		const ah = Math.min(h - ins.t - ins.b, compact ? Infinity : Math.max(340, 1.5 * aw));
		/** One art pixel in screen pixels; a tile is 8 of them. */
		const u = Math.max(compact ? 1 : 2, Math.min(5, Math.floor(Math.min(aw / 11, ah / 8) / 8)));
		const T = 8 * u;
		/** The radio's box under the maze, in art px. */
		// The gap keeps the widest broadcast ring (radius 9 above the antenna's tip) clear of the maze.
		const radio = { w: 14, h: 14, gap: RING_R[RING_R.length - 1] + 1 };
		const groupH = ROWS * T + (radio.gap + radio.h) * u;
		// The maze's top left corner, on whole art pixels.
		const ox = Math.round((ins.l + (aw - COLS * T) / 2) / u) * u;
		const oy = Math.round((ins.t + (ah - groupH) / 2) / u) * u;
		/** The ice: whole tiles from edge to edge, on the maze's grid. */
		const c0 = -Math.ceil(ox / T);
		const c1 = Math.ceil((w - ox) / T);
		const r0 = -Math.ceil(oy / T);
		const r1 = Math.ceil((h - oy) / T);
		const radioAt = { x: ox + 2 * u, y: oy + ROWS * T + radio.gap * u };
		const radioTile = { x: (radioAt.x - ox) / T + radio.w / 16, y: (radioAt.y - oy) / T + radio.h / 16 };
		const cells: { c: number; r: number; d: number; ch: string | null; frost: number }[] = [];
		for (let r = r0; r < r1; r++)
			for (let c = c0; c < c1; c++) {
				const inMaze = c >= 0 && c < COLS && r >= 0 && r < ROWS;
				const hash = (((c * 73856093) ^ (r * 19349663)) >>> 0) % 11;
				cells.push({ c, r, d: fromShelters(c, r), ch: inMaze ? MAZE[r][c] : null, frost: inMaze ? -1 : hash < 2 ? hash : -1 });
			}
		const far = Math.max(...cells.map((k) => k.d), fromShelters(radioTile.x, radioTile.y), 1);
		return { u, T, ox, oy, c0, r0, cells, far, radio, radioAt, radioTile };
	});

	/** When the thaw front reaches a place `d` tiles from the nearest shelter. */
	const thawAt = (g: typeof geo, d: number) => THAW + Math.round((SPREAD * d) / g.far);

	let cellEls: HTMLElement[] = $state([]);
	let underEls: HTMLElement[] = $state([]);
	let crystalEls: Record<string, SVGSVGElement> = $state({});
	let lampEls: HTMLElement[] = $state([]);
	let robotEls: HTMLElement[] = $state([]);
	let radioEl: HTMLElement | undefined = $state();
	let screenEl: HTMLElement | undefined = $state();
	let arrowEls: SVGPathElement[] = $state([]);
	let ringEls: SVGPathElement[] = $state([]);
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

	/** A run of held values from 0 to `end` ms: each holds from its time until the next one's. */
	function held(el: Element | undefined, end: number, at: [number, Keyframe][]) {
		if (!el) return;
		const frames = at.map(([t, k]) => ({ ...k, offset: t / end, easing: 'step-end' }));
		return el.animate(frames, { duration: end, fill: 'both' });
	}

	/** A cell's ice going clear: at the front it frosts pale, still whole, then the bare ice steps down to nothing. */
	function thaw(el: Element | undefined, t0: number) {
		if (!el) return;
		const ice = 'color-mix(in srgb, var(--cool-c) 9%, var(--bg))';
		const pale = 'color-mix(in srgb, var(--cool-b) 20%, var(--bg))';
		el.animate(
			[
				{ offset: 0, opacity: 1, backgroundColor: ice, easing: 'step-end' },
				{ offset: 0.2, opacity: 1, backgroundColor: pale, easing: 'step-end' },
				{ offset: 0.45, opacity: 0.6, backgroundColor: pale, easing: 'step-end' },
				{ offset: 0.7, opacity: 0.3, backgroundColor: ice, easing: 'step-end' },
				{ offset: 1, opacity: 0, backgroundColor: ice }
			],
			{ delay: t0, duration: CLEAR, fill: 'both' }
		);
	}
	/**
	 * What lies under a cell's ice (its tile, a robot, the radio) going as the front frosts it: dim
	 * through the pale frost, then gone before the ice turns clear, so nothing is left over the code.
	 */
	function sink(el: Element | undefined, t0: number) {
		if (!el) return;
		el.animate(
			[
				{ offset: 0, opacity: 1, easing: 'step-end' },
				{ offset: 0.2, opacity: 0.3, easing: 'step-end' },
				{ offset: 0.45, opacity: 0 },
				{ offset: 1, opacity: 0 }
			],
			{ delay: t0, duration: CLEAR, fill: 'both' }
		);
	}

	/** Starts every motion at once, on the moment the unwrap starts. */
	function play(g: typeof geo) {
		const { u, T } = g;
		const fall = 'cubic-bezier(0.55, 0, 1, 0.45)';
		const cast = (k: number) => CAST + k * CAST_MS;

		// The radio clicks on: its display steps from dark to faint to lit, then shows each command.
		held(screenEl, END, [
			[RADIO[0], { background: 'var(--bg)' }],
			[RADIO[1], { background: glowColor('cool', 0.5) }],
			[RADIO[2], { background: 'var(--cool-a)' }],
			[END, { background: 'var(--cool-a)' }]
		]);
		arrowEls.forEach((el, k) =>
			held(el, END, [
				[0, { opacity: 0 }],
				[cast(k), { opacity: 1 }],
				...(k < COMMANDS.length - 1 ? ([[cast(k + 1), { opacity: 0 }]] as [number, Keyframe][]) : []),
				[END, { opacity: k === COMMANDS.length - 1 ? 1 : 0 }]
			])
		);
		// Each broadcast's rings leave the antenna one after another, each a moment faint then lit.
		ringEls.forEach((el, i) => {
			const at: [number, Keyframe][] = [[0, { opacity: 0 }]];
			COMMANDS.forEach((_, k) => {
				const s = cast(k) + RINGS[i];
				at.push([s, { opacity: 0.5 }], [s + RING_ON / 3, { opacity: 1 }], [s + RING_ON, { opacity: 0.5 }], [s + RING_ON + 30, { opacity: 0 }]);
			});
			at.push([END, { opacity: 0 }]);
			held(el, END, at);
		});

		// The bow is soft: it squashes, hops up and off to the left, stretching, and falls out of the
		// frame with the tag hanging from it.
		const [b0, b1] = BOW;
		const bowY = g.oy + SEAM_ROW * T;
		sampled(bowEl, b0, b1, (t) => {
			const k = (t - b0) / (b1 - b0);
			const hop = Math.min(1, k / 0.35);
			const drop = Math.max(0, (k - 0.35) / 0.65);
			const y = k < 0.12 ? 0 : k < 0.35 ? -1.2 * T * easeOut((k - 0.12) / 0.23) : -1.2 * T + (h - bowY + 1.2 * T + 200) * easeIn(drop);
			return { transform: `translate(${(-0.8 * T * easeOut(hop) - 0.6 * T * drop).toFixed(2)}px, ${y.toFixed(2)}px)` };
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
		// The bands slip off their edges: the horizontal one to the left, the vertical one down.
		hBandEl?.animate([{ transform: 'translateX(0px)', easing: fall }, { transform: `translateX(${-w - 8}px)` }], {
			delay: BANDS[0],
			duration: BANDS[1] - BANDS[0],
			fill: 'both'
		});
		vBandEl?.animate([{ transform: 'translateY(0px)', easing: fall }, { transform: `translateY(${h + 8}px)` }], {
			delay: BANDS[0] + 40,
			duration: BANDS[1] - BANDS[0] - 40,
			fill: 'both'
		});

		// The robots: all at once on each broadcast, a glide one tile slow in and slow out, or a hard
		// nudge into the crystal and a snap back.
		const crystalHits: Record<string, number[]> = {};
		const lampOn: number[] = SHELTERS.map(() => Infinity);
		MOVES.forEach((moves, i) => {
			const start = ROBOTS[i];
			const a0 = cast(0) + ACT[0];
			const a1 = cast(COMMANDS.length - 1) + ACT[1];
			moves.forEach((m, k) => {
				if (m.bump) (crystalHits[`${m.bump.x},${m.bump.y}`] ??= []).push(cast(k) + ACT[0] + HIT * (ACT[1] - ACT[0]));
				const home = SHELTERS.findIndex((s) => s.x === m.to.x && s.y === m.to.y);
				if (home >= 0 && !m.bump) lampOn[home] = Math.min(lampOn[home], cast(k) + ACT[1]);
			});
			sampled(robotEls[i], a0, a1, (t) => {
				const k = Math.max(0, Math.min(COMMANDS.length - 1, Math.floor((t - CAST) / CAST_MS)));
				const m = moves[k];
				const p = Math.max(0, Math.min(1, (t - cast(k) - ACT[0]) / (ACT[1] - ACT[0])));
				let x = m.from.x * T;
				let y = m.from.y * T;
				if (m.bump) {
					const nudge = 3 * u * (p < HIT ? easeIn(p / HIT) : Math.max(0, 1 - (p - HIT) / 0.15));
					x += (m.bump.x - m.from.x) * nudge;
					y += (m.bump.y - m.from.y) * nudge;
				} else {
					x += (m.to.x - m.from.x) * T * easeInOut(p);
					y += (m.to.y - m.from.y) * T * easeInOut(p);
				}
				return { transform: `translate(${(x - start.x * T).toFixed(2)}px, ${(y - start.y * T).toFixed(2)}px)` };
			});
		});

		// The crystals idle faint; a struck one flickers lit and back, and all of them light together
		// once every lamp is up.
		const crystalLit = ALL_LIT + 80;
		for (const { x, y } of CRYSTALS) {
			const key = `${x},${y}`;
			const at: [number, Keyframe][] = [[0, { opacity: 0.5, filter: 'none' }]];
			for (const t of crystalHits[key] ?? []) at.push([t, { opacity: 1, filter: 'none' }], [t + 90, { opacity: 0.5, filter: 'none' }]);
			at.push([crystalLit, { opacity: 1, filter: 'none' }], [END, { opacity: 1, filter: 'none' }]);
			held(crystalEls[key], END, at);
		}

		// The lamps: off until their robot is home, a step faint, then lit; all together bright, a flare
		// past full, and bright again.
		const bright = glowFilter('warm', 1);
		const flare = `${bright} ${flareFilter(1.35)}`;
		lampEls.forEach((el, i) =>
			held(el, END, [
				[0, { background: 'var(--dim)', filter: 'none' }],
				// A lamp steps up only once its robot is home; every shelter gets its robot on the fixed maze,
				// and one that did not would light with the rest.
				[Math.min(lampOn[i], ALL_LIT - 2 * LAMP_STEP), { background: glowColor('warm', 0.5), filter: 'none' }],
				[Math.min(lampOn[i], ALL_LIT - 2 * LAMP_STEP) + LAMP_STEP, { background: 'var(--warm-a)', filter: 'none' }],
				[ALL_LIT, { background: 'var(--warm-a)', filter: bright }],
				[ALL_LIT + 80, { background: 'var(--warm-a)', filter: flare }],
				[ALL_LIT + 160, { background: 'var(--warm-a)', filter: bright }],
				[END, { background: 'var(--warm-a)', filter: bright }]
			])
		);

		// The thaw: from the lit shelters outward, every cell's ice frosts pale at its front, what lies
		// under it goes, and the bare ice steps clear; the robots and the radio go with the cell they sit in.
		g.cells.forEach((k, i) => {
			thaw(cellEls[i], thawAt(g, k.d));
			sink(underEls[i], thawAt(g, k.d));
		});
		MOVES.forEach((moves, i) => {
			const end = moves[moves.length - 1].to;
			sink(robotEls[i], thawAt(g, fromShelters(end.x, end.y)));
		});
		sink(radioEl, thawAt(g, fromShelters(g.radioTile.x, g.radioTile.y)));

		// The two hand overs, from finish events on the same clock as everything above.
		if (root) {
			const revealAt = root.animate([{ opacity: 1 }, { opacity: 1 }], { duration: THAW + REVEAL });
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

	const crystalArt = sprite(CRYSTAL);
	const shelterArt = sprite(SHELTER);
	const robotArt = sprite(ROBOT);
	const bowArt = sprite(BOW_ART);
	const arrowArt = ARROWS.map((a) => sprite(a, 4, 7).a);
	/** The crystals that glint while it waits, walking round the maze's rim. */
	const GLINTS = ['0,0', '3,0', '6,0', '8,1', '8,4', '6,5', '3,5', '0,4', '4,1', '4,3'];
</script>

<div bind:this={root} class="unwrap" class:opening bind:clientWidth={w} bind:clientHeight={h} style:--u="{geo.u}px" aria-hidden="true">
	{#if w && h}
		{@const g = geo}
		{@const px = (n: number) => `${n * g.u}px`}
		<!-- The ice, whole tiles from edge to edge; the maze's tiles show through it. -->
		{#each g.cells as k, i (`${k.c},${k.r}`)}
			<div class="ice" bind:this={cellEls[i]} style:left="{g.ox + k.c * g.T}px" style:top="{g.oy + k.r * g.T}px" style:width="{g.T}px" style:height="{g.T}px">
				<!-- What lies under this cell's ice; it goes at the thaw front, before the ice clears. -->
				<div class="under" bind:this={underEls[i]}>
					{#if k.ch !== null && k.ch !== '#'}
						<svg width={g.T} height={g.T} viewBox="0 0 8 8"><path class="grid" d="M0 0h8v1h-8zM0 1h1v7h-1z" /></svg>
					{/if}
					{#if k.ch === '#'}
						{@const key = `${k.c},${k.r}`}
						<svg class="crystal" bind:this={crystalEls[key]} width={g.T} height={g.T} viewBox="0 0 8 8">
							<path class="cr-a" d={crystalArt.a} />
							<path class="cr-b" d={crystalArt.b} />
						</svg>
						{#if GLINTS.includes(key)}
							<span class="glint" style:--i={GLINTS.indexOf(key)} style:left={px(5)} style:top={px(1)}></span>
						{/if}
					{:else if k.ch === 'S'}
						{@const s = SHELTERS.findIndex((p) => p.x === k.c && p.y === k.r)}
						<svg width={g.T} height={g.T} viewBox="0 0 8 8"><path class="hatch" d={shelterArt.d} /></svg>
						<span class="lamp" bind:this={lampEls[s]} style:left={px(3)} style:top="0" style:width={px(2)} style:height={px(2)}></span>
					{:else if k.frost >= 0}
						<svg width={g.T} height={g.T} viewBox="0 0 8 8"><path class="frost" d={k.frost ? 'M1 5h1v1h-1zM2 4h1v1h-1zM3 3h1v1h-1z' : 'M4 2h1v1h-1zM5 1h1v1h-1zM5 6h2v1h-2z'} /></svg>
					{/if}
				</div>
			</div>
		{/each}

		<!-- The robots, each a small ice-blue box with a dark eye slit on two treads. -->
		{#each ROBOTS as r, i (i)}
			<div class="robot" bind:this={robotEls[i]} style:left="{g.ox + r.x * g.T}px" style:top="{g.oy + r.y * g.T}px">
				<svg width={g.T} height={g.T} viewBox="0 0 8 8">
					<path class="rb-a" d={robotArt.a} />
					<path class="rb-b" d={robotArt.b} />
					<path class="rb-c" d={robotArt.c} />
				</svg>
			</div>
		{/each}

		<!-- The radio on the snowbank below the maze, its antenna sending the rings up. -->
		<div class="radio" bind:this={radioEl} style:left="{g.radioAt.x}px" style:top="{g.radioAt.y}px" style:width={px(g.radio.w)} style:height={px(g.radio.h)}>
			<svg width={px(g.radio.w + 12)} height={px(g.radio.h + 12)} viewBox="0 -12 {g.radio.w + 12} {g.radio.h + 12}" style:top={px(-12)}>
				{#each ringArt as d, i (i)}
					<path class="ring" class:first={i === 0} bind:this={ringEls[i]} d={d} transform="translate({TIP.x} {TIP.y})" />
				{/each}
				<rect class="antenna" x={TIP.x} y={TIP.y} width="1" height="5" />
				<rect class="knob-top" x={TIP.x - 1} y={TIP.y} width="3" height="1" />
				<rect class="body" x="0" y="5" width={g.radio.w} height="9" />
				<rect class="lip" x="0" y="5" width={g.radio.w} height="1" />
				<rect class="knob" x="11" y="7" width="2" height="2" />
				<rect class="grille" x="11" y="10" width="2" height="1" />
				<rect class="grille" x="11" y="12" width="2" height="1" />
			</svg>
			<span class="screen" bind:this={screenEl} style:left={px(2)} style:top={px(6)} style:width={px(7)} style:height={px(7)}></span>
			<svg class="arrows" width={px(g.radio.w)} height={px(g.radio.h)} viewBox="0 0 {g.radio.w} {g.radio.h}">
				{#each arrowArt as d, i (i)}
					<path class="arrow" bind:this={arrowEls[i]} {d} transform="translate(-1 0)" />
				{/each}
			</svg>
		</div>

		<!-- The ribbon along the tile seams, the bow where they cross, and the tag hanging from it. -->
		<span class="band h" bind:this={hBandEl} style:top="{g.oy + SEAM_ROW * g.T - 2 * g.u}px" style:height={px(4)}></span>
		<span class="band v" bind:this={vBandEl} style:left="{g.ox + SEAM_COL * g.T - 2 * g.u}px" style:width={px(4)}></span>
		<div class="bow" bind:this={bowEl} style:left="{g.ox + SEAM_COL * g.T - 4.5 * g.u}px" style:top="{g.oy + SEAM_ROW * g.T - 3 * g.u}px">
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

	/* Dark clear ice, deep blue in the black, dark enough for the replay's line to glow through. */
	.ice {
		position: absolute;
		background: color-mix(in srgb, var(--cool-c) 9%, var(--bg));
	}
	/* The lakebed under the maze, a grid line along each tile's top and left edge. */
	.grid {
		fill: color-mix(in srgb, var(--line) 80%, var(--bg));
	}
	.under {
		position: absolute;
		inset: 0;
	}
	.under > svg,
	.under > span {
		position: absolute;
		left: 0;
		top: 0;
	}
	.frost {
		fill: var(--line);
	}
	/* The crystals idle faint, their colour at half strength, until the harvest lights them. */
	.crystal {
		opacity: 0.5;
	}
	.cr-a {
		fill: var(--violet-a);
	}
	.cr-b {
		fill: var(--violet-b);
	}
	.hatch {
		fill: var(--dim);
	}
	.lamp {
		background: var(--dim);
	}
	.glint {
		width: calc(var(--u) * 2);
		height: calc(var(--u) * 2);
		background: var(--spark);
		opacity: 0;
	}

	.robot {
		position: absolute;
	}
	.rb-a {
		fill: var(--cool-b);
	}
	.rb-b {
		fill: var(--bg);
	}
	.rb-c {
		fill: var(--dim);
	}

	.radio {
		position: absolute;
	}
	.radio > svg {
		position: absolute;
		left: 0;
		overflow: visible;
	}
	.radio .arrows {
		top: 0;
	}
	.antenna,
	.knob-top,
	.grille {
		fill: var(--dim);
	}
	.body {
		fill: var(--line);
	}
	.lip {
		fill: var(--dim);
	}
	.knob {
		fill: var(--warm-b);
	}
	.screen {
		position: absolute;
		background: var(--bg);
	}
	.arrow {
		fill: var(--bg);
		opacity: 0;
	}
	.ring {
		fill: var(--cool-b);
		opacity: 0;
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
		bottom: 0;
		border-right: var(--u) solid var(--warm-b);
		box-sizing: border-box;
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

	@media (prefers-reduced-motion: no-preference) {
		/* Idle: one crystal at a time glints, walking round the maze, only while wrapped (the click stops
		   it, so it never competes with the broadcasts); the tag sways an art pixel in the thin wind. */
		.unwrap:not(.opening) .glint {
			animation: glint 3200ms step-end infinite;
			animation-delay: calc(var(--i) * -320ms);
		}
		@keyframes glint {
			0%,
			100% {
				opacity: 0;
			}
			2% {
				opacity: 0.5;
			}
			4% {
				opacity: 1;
			}
			7% {
				opacity: 0.5;
			}
			9% {
				opacity: 0;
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

		/* Hover: the radio's display flickers once and a faint ring leaves the antenna, "press to send". */
		:global(.present:hover) .unwrap:not(.opening) .screen,
		:global(.present:focus-visible) .unwrap:not(.opening) .screen {
			animation: flicker 200ms step-end;
		}
		@keyframes flicker {
			0%,
			100% {
				background: var(--bg);
			}
			30%,
			60% {
				background: color-mix(in srgb, var(--cool-a) 50%, transparent);
			}
		}
		:global(.present:hover) .unwrap:not(.opening) .ring.first,
		:global(.present:focus-visible) .unwrap:not(.opening) .ring.first {
			animation: ping 200ms step-end;
		}
		@keyframes ping {
			0%,
			100% {
				opacity: 0;
			}
			40%,
			80% {
				opacity: 0.5;
			}
		}
	}
</style>

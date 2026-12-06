<script lang="ts">
	import { untrack } from 'svelte';
	import type { UnwrapProps } from '#lib/extras.js';
	import { clipInsets, NO_INSETS, type Insets } from '#lib/unwrap/clip.js';
	import { easeIn, easeInOut, easeOut, glowColor } from '#lib/replay/index.js';

	/**
	 * Day 6, Obscured Airfield: on the fog bound tarmac a ground crew Elf's mitten grabs the loose cable
	 * end of the tied up tangle of lamps and yanks; the ribbon slips off, the knot springs open and its
	 * lamps fly out to their places on a square lattice, corners first, then edges, wires pulling taut,
	 * until the centre lamp lands and flares; the lamps light up ring by ring, burning holes in the fog
	 * through which the code powers on, and the finished grid of runway lights lies back flat onto the
	 * field and slides away.
	 *
	 * Everything rests on whole art pixels sized from the panel. Each wire joins the two lamps it joins
	 * in the grid, so the heap's crossing wires are the tangle and the same wires pull straight as the
	 * lamps land; the wires are equal lengths of cable, so a thrown lamp drags its neighbours rather than
	 * stretching them (`relax`), and a wire with length to spare hangs in a curve. A CSS keyframe cannot keep a line joined to two moving ends, so the lamps, the wires,
	 * the loose cable, the mitten and the fog's holes are Web Animations sampled from one model of the
	 * flight (`lampAt`); they show up in `getAnimations`, so the year page's faster playback and the
	 * capture freeze hook reach them like the CSS ones.
	 *
	 * Beats (ms): the mitten arcs in, grips and tugs 0 to 440, the ribbon slips and the bow hops off
	 * 300 to 760 (quiet); the lamps fly out 640 to 2120, 40 ms apart, corners, rim, inner ring, centre;
	 * the centre lands at 2120 (`onreveal`, from its lens's `animationend`) and flares to 2400; the lamps
	 * light ring by ring 2120, 2240, 2360, each fog hole opening 40 ms after its lamp shows lit, and the
	 * fog is burnt away by 2720; the lattice lies back on its
	 * bottom edge 2720 to 3080 and slides out of the frame by 3300 (`onopened`, from its
	 * `animationend`). Nothing moves after.
	 */
	let { opening, onopened, onreveal, compact = false }: UnwrapProps = $props();

	const uid = $props.id();

	let w = $state(0);
	let h = $state(0);
	let root: HTMLElement | undefined = $state();

	/** In a comic panel the slanted frame cuts into the box: the lattice and the mitten keep inside it. */
	let clip: Insets = $state(NO_INSETS);
	$effect(() => {
		if (!compact || !root || !w || !h) return;
		clip = clipInsets(root);
	});

	/**
	 * On a narrow screen the pinned bench (the day page's stage) overlaps the top of the code panel by
	 * about 26 px when the panel is scrolled into view (the breakpoint is the day page's).
	 */
	let narrow = $state(false);
	$effect(() => {
		const query = matchMedia('(max-width: 899px)');
		const update = () => (narrow = query.matches);
		update();
		query.addEventListener('change', update);
		return () => query.removeEventListener('change', update);
	});

	/**
	 * The order the lamps leave the heap, as lattice places (column, row): the corners in reading
	 * order, the rim clockwise from the top, the inner ring clockwise, the centre last.
	 */
	const ORDER: [number, number][] = [
		[0, 0], [4, 0], [0, 4], [4, 4],
		[1, 0], [2, 0], [3, 0], [4, 1], [4, 2], [4, 3], [3, 4], [2, 4], [1, 4], [0, 3], [0, 2], [0, 1],
		[1, 1], [2, 1], [3, 1], [3, 2], [3, 3], [2, 3], [1, 3], [1, 2],
		[2, 2]
	];
	const CENTRE = ORDER.length - 1;
	/** The lamp the loose cable end hangs from: the lower right corner, so the yank pulls it out first. */
	const PULLED = 3;
	/** Rings out from the centre: 0 the centre, 1 the inner eight, 2 the rim. */
	const ring = (k: number) => (k === CENTRE ? 0 : k >= 16 ? 1 : 2);
	const at = (i: number, j: number) => ORDER.findIndex(([a, b]) => a === i && b === j);
	/** The 40 wires, each joining two neighbours (as lamp indices), left to right and top to bottom. */
	const WIRES: [number, number][] = [];
	for (let j = 0; j < 5; j++)
		for (let i = 0; i < 5; i++) {
			if (i < 4) WIRES.push([at(i, j), at(i + 1, j)]);
			if (j < 4) WIRES.push([at(i, j), at(i, j + 1)]);
		}

	// The beats, in ms.
	const GRIP = 240;
	const TUG = 440;
	const BURST = 640;
	const STAGGER = 40;
	const FLIGHT = 520;
	/** Each lamp lands a pixel past its place, outward, and settles back in this long. */
	const SETTLE = 80;
	const RELEASE = 1040;
	/** When each ring steps to lit, and when its fog holes are done growing. */
	const LIT = [2120, 2240, 2360];
	const BURNT = [2600, 2680, 2720];
	/** The sampled flight: lamps, wires, the cable and the mitten share these keyframe times. */
	const STEP = 20;
	const FLOWN = 2200;
	/** The fog holes grow in whole art pixels, a step every two frames. */
	const HOLE_STEP = 32;
	/** A fog hole opens one frame after its lamp shows lit, so the light is seen before the burn. */
	const HOLE_DELAY = 40;
	/** A lamp is `LAMP` art pixels square, its lens `LAMP - 2`. */
	const LAMP = 5;
	/** Each wire is drawn as this many straight runs, enough for its slack to read as a curve. */
	const SEGS = 6;
	/** Rounds of pulling stretched wires back to length, per sampled moment. */
	const RELAX = 200;

	const launch = (k: number) => BURST + k * STAGGER;

	/** The mitten, gripping toward the left: `r` mitten, `c` the cuff, `s` the sleeve. Grip at the left middle. */
	const MITTEN = ['...rr.......', '..rrr.rrrrcc', '.rrrrrrrrrcc', 'rrrrrrrrrrcc', 'rrrrrrrrrrcc', '.rrrrrrrrrcc', '..rrrrrrr.cc'];
	/** The gold bow: `a` gold, `b` its darker folds. */
	const BOW = ['.aa...aa.', 'abba.abba', '.aabbbaa.', '..abbba..', '.aa.b.aa.', 'aa..b..aa'];

	const cell = (x: number, y: number, cw = 1, ch = 1) => `M${x} ${y}h${cw}v${ch}h${-cw}z`;
	/** One path per key of a picture at (x, y), each of its pixels `s` art pixels square. */
	function sprite(rows: string[], x: number, y: number, s: number): Record<string, string> {
		const paths: Record<string, string> = {};
		rows.forEach((row, j) =>
			[...row].forEach((key, i) => {
				if (key === '.') return;
				paths[key] = (paths[key] ?? '') + cell(x + i * s, y + j * s, s, s);
			})
		);
		return paths;
	}

	/** A small fixed hash, so the heap and the fog look the same on every load. */
	const hash = (n: number) => {
		const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
		return x - Math.floor(x);
	};
	/** A tile of fog: blobs of `bw` by `bh` art pixels on a `size` square, about `density` of the spots. */
	function fogTile(size: number, bw: number, bh: number, density: number, seed: number) {
		let d = '';
		for (let y = 0; y < size; y += bh) for (let x = 0; x < size; x += bw) if (hash(seed + x * 31 + y * 17) < density) d += cell(x + (((y / bh) % 2) * bw) / 2, y, bw, bh);
		return d;
	}
	const FOG_A = { size: 40, d: fogTile(40, 2, 2, 0.3, 1) };
	const FOG_B = { size: 60, d: fogTile(60, 4, 2, 0.16, 7) };

	type Pt = { x: number; y: number };

	/**
	 * Pulls every wire stretched past `max` back to it, moving its two lamps by their share (`inv`, 0 for
	 * a lamp that cannot move): the wires are equal lengths of cable, so a thrown lamp drags its
	 * neighbours out of the heap behind it instead of stretching the wire between them.
	 */
	function relax(pos: Pt[], inv: number[], max: number, rounds: number) {
		for (let n = 0; n < rounds; n++)
			for (const [a, b] of WIRES) {
				const dx = pos[b].x - pos[a].x;
				const dy = pos[b].y - pos[a].y;
				const d = Math.hypot(dx, dy);
				const share = inv[a] + inv[b];
				if (d <= max || !share) continue;
				const c = (d - max) / d / share;
				pos[a] = { x: pos[a].x + dx * c * inv[a], y: pos[a].y + dy * c * inv[a] };
				pos[b] = { x: pos[b].x - dx * c * inv[b], y: pos[b].y - dy * c * inv[b] };
			}
	}

	const geo = $derived.by(() => {
		const top = compact ? clip.t : narrow ? 24 : 0;
		const box = { l: compact ? clip.l : 0, t: top, r: w - (compact ? clip.r : 0), b: h - (compact ? clip.b : 0) };
		const bw = box.r - box.l;
		const bh = box.b - box.t;
		/** One art pixel in screen pixels, whole steps of the panel's size. */
		const u = compact ? Math.max(1, Math.floor(Math.min(bw, 1.4 * bh) / 110)) : Math.max(2, Math.floor(Math.min(w, 1.4 * h) / 110));
		/** The lamp spacing in art pixels: the square about 70% of the room's height. */
		const S = Math.max(5, Math.floor(Math.min(bh * 0.7, bw * 0.8) / u / 4));
		const cx = Math.round((box.l + box.r) / 2 / u);
		const cy = Math.round((box.t + box.b) / 2 / u);
		/** An art pixel's middle, in panel pixels. */
		const px = (a: number) => (a + 0.5) * u;

		// The heap: the lattice crumpled to a third of its size, twisted and jostled, so the wires cross
		// into a knot; then no wire is left longer than its cable (in art pixels, rounded to whole ones).
		const crumpled = ORDER.map(([i, j], k) => {
			const ox = (i - 2) * S * 0.32;
			const oy = (j - 2) * S * 0.32;
			const r = Math.hypot(ox, oy);
			const a = Math.atan2(oy, ox) + 1.3 * (1 - r / (2.9 * S * 0.32));
			return { x: r * Math.cos(a) + (hash(k * 3 + 1) - 0.5) * 0.3 * S, y: r * Math.sin(a) * 0.85 + (hash(k * 5 + 2) - 0.5) * 0.3 * S };
		});
		relax(crumpled, crumpled.map(() => 1), 0.9 * S, 50);
		const heapAt = crumpled.map((p) => ({ x: Math.round(p.x), y: Math.round(p.y) }));
		/** The heap's half size in art pixels, out to a lamp's edge. */
		const Rh = Math.max(4, ...heapAt.map((p) => Math.max(Math.abs(p.x), Math.abs(p.y)) + Math.ceil(LAMP / 2)));

		const lamps = ORDER.map(([i, j], k) => {
			const heap = { x: px(cx + heapAt[k].x), y: px(cy + heapAt[k].y) };
			const place = { x: px(cx + (i - 2) * S), y: px(cy + (j - 2) * S) };
			const out = { x: Math.sign(i - 2) * u, y: Math.sign(j - 2) * u };
			return { k, i, j, heap, place, out, launch: launch(k), land: launch(k) + FLIGHT, ring: ring(k) };
		});

		/** Where the loose cable end hangs, below right of the heap, the tag on it. */
		const end = { x: px(cx + Rh + 6), y: px(cy + Rh + 2) };
		const ms = Math.max(1, Math.round(S / 16));
		const tug = { x: end.x + 2 * u, y: end.y + u };
		const entry = { x: w + 4 * u, y: end.y + 8 * u };
		const away = { x: w + 14 * ms * u, y: end.y + 18 * u };
		const sleeve = Math.ceil((w - end.x) / (ms * u)) + 16;

		// Each lamp's fog hole grows until, with the others, it has cleared the whole panel: its final
		// radius is the farthest point of the panel nearer to it than to any other lamp.
		const reach = lamps.map(() => 0);
		for (let y = 0; y <= h; y += 2 * u)
			for (let x = 0; x <= w; x += 2 * u) {
				let best = Infinity;
				let who = 0;
				for (const lamp of lamps) {
					const d = Math.hypot(x - lamp.place.x, y - lamp.place.y);
					if (d < best) [best, who] = [d, lamp.k];
				}
				reach[who] = Math.max(reach[who], best);
			}
		const holes = lamps.map((lamp) => ({ x: lamp.place.x / u, y: lamp.place.y / u, R: Math.ceil(reach[lamp.k] / u) + 3 }));

		const ribbon = { x0: cx - Rh - 3, x1: cx + Rh + 4, y0: cy - Rh - 3, y1: cy + Rh + 4 };
		const bs = Math.max(1, Math.round(S / 16));
		const hinge = px(cy + 2 * S) + 2 * u;
		/** The idle lamp being tested: one clear of the ribbon's bands. */
		const tested = lamps.find((l) => Math.abs(l.heap.x / u - 0.5 - cx) >= 4 && Math.abs(l.heap.y / u - 0.5 - cy) >= 4)?.k ?? 0;

		// The flight, sampled every STEP ms. A lamp still in the heap goes where its wires drag it; a
		// thrown lamp flies on an arc (x easing out, y up and falling) from wherever it was dragged to,
		// giving way to its wires less as it nears its place; a landed lamp is pinned, a pixel past its
		// place, then settled. After each moment no wire is longer than its cable.
		const track: Pt[][] = [];
		const pos = lamps.map((l) => ({ ...l.heap }));
		const from = lamps.map((l) => ({ ...l.heap }));
		for (let t = 0; t <= FLOWN; t += STEP) {
			const inv = lamps.map((lamp, k) => {
				if (t <= lamp.launch) {
					from[k] = { ...pos[k] };
					return 1;
				}
				const to = { x: lamp.place.x + lamp.out.x, y: lamp.place.y + lamp.out.y };
				if (t < lamp.land) {
					const p = (t - lamp.launch) / FLIGHT;
					const f = from[k];
					const lift = 0.35 * Math.hypot(to.x - f.x, to.y - f.y) + 6 * u;
					pos[k] = { x: f.x + (to.x - f.x) * easeOut(p), y: f.y + (to.y - f.y) * p - lift * 4 * p * (1 - p) };
					return 1 - p;
				}
				const q = easeOut(Math.min(1, (t - lamp.land) / SETTLE));
				pos[k] = { x: to.x - lamp.out.x * q, y: to.y - lamp.out.y * q };
				return 0;
			});
			relax(pos, inv, S * u, RELAX);
			track.push(pos.map((p) => ({ ...p })));
		}

		return { u, S, cx, cy, px, Rh, lamps, end, ms, tug, from: entry, away, sleeve, holes, ribbon, bs, hinge, tested, track };
	});

	/** Where lamp `k` is at `t` ms, from the sampled flight. */
	function lampAt(g: typeof geo, k: number, t: number): Pt {
		const n = Math.max(0, Math.min(g.track.length - 1, t / STEP));
		const a = g.track[Math.floor(n)][k];
		const b = g.track[Math.ceil(n)][k];
		const f = n - Math.floor(n);
		return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
	}

	/** The mitten's grip: arcs in from the right, tugs back, holds, then withdraws off the lower right with the cable end. */
	function gripAt(g: typeof geo, t: number): Pt {
		const { from, end, tug, away, u } = g;
		if (t <= GRIP) {
			const p = t / GRIP;
			return { x: from.x + (end.x - from.x) * easeOut(p), y: from.y + (end.y - from.y) * p - 6 * u * 4 * p * (1 - p) };
		}
		if (t <= TUG) {
			const p = easeInOut((t - GRIP) / (TUG - GRIP));
			return { x: end.x + (tug.x - end.x) * p, y: end.y + (tug.y - end.y) * p };
		}
		if (t <= BURST) return tug;
		const p = easeIn(Math.min(1, (t - BURST) / (RELEASE - BURST)));
		return { x: tug.x + (away.x - tug.x) * p, y: tug.y + (away.y - tug.y) * p };
	}

	/**
	 * The loose cable end: hanging, then in the mitten through the tug; the mitten lets go as the knot
	 * springs, and the end swings in to hang a short tail below its lamp, which carries it to its place.
	 */
	function cableEndAt(g: typeof geo, t: number): Pt {
		if (t <= GRIP) return g.end;
		if (t <= BURST) return gripAt(g, t);
		const lamp = lampAt(g, PULLED, t);
		const hang = { x: lamp.x + g.u, y: lamp.y + 4 * g.u };
		const p = easeOut(Math.min(1, (t - BURST) / 360));
		return { x: g.tug.x + (hang.x - g.tug.x) * p, y: g.tug.y + (hang.y - g.tug.y) * p };
	}

	/** A straight run from `a` to `b` as a transform on a 1 px wide line, its angle kept continuous with `prev`. */
	function run(a: Pt, b: Pt, prev: { angle: number }) {
		const dx = b.x - a.x;
		const dy = b.y - a.y;
		const len = Math.hypot(dx, dy);
		let angle = len > 0.01 ? Math.atan2(dy, dx) : prev.angle;
		while (angle - prev.angle > Math.PI) angle -= 2 * Math.PI;
		while (angle - prev.angle < -Math.PI) angle += 2 * Math.PI;
		prev.angle = angle;
		return `translate(${a.x.toFixed(2)}px, ${a.y.toFixed(2)}px) rotate(${angle.toFixed(4)}rad) scaleX(${len.toFixed(2)})`;
	}

	/**
	 * A wire of rest length `rest` between two lamps, as SEGS + 1 points along it: straight in the heap,
	 * once either end is thrown a cable hanging in a parabola as deep as its spare length allows, and
	 * taut again when its ends lie a full length apart. It hangs straight down, so the sag is the
	 * horizontal share of the span and a wire between two lamps one above the other hangs straight.
	 */
	function wireAt(a: Pt, b: Pt, rest: number, slack: number): Pt[] {
		const dx = b.x - a.x;
		const dy = b.y - a.y;
		const d = Math.hypot(dx, dy);
		const deep = d > 0.01 ? Math.min(0.4 * rest, Math.sqrt((3 * d * Math.max(0, rest - d)) / 8)) * (Math.abs(dx) / d) : 0;
		const sag = deep * slack;
		return Array.from({ length: SEGS + 1 }, (_, s) => {
			const f = s / SEGS;
			return { x: a.x + dx * f, y: a.y + dy * f + 4 * f * (1 - f) * sag };
		});
	}

	/** The wires' resting shape (straight runs between heap places), for the wrapped present. */
	const rest = $derived(
		WIRES.flatMap(([a, b]) => {
			const pts = wireAt(geo.lamps[a].heap, geo.lamps[b].heap, 0, 0);
			return pts.slice(1).map((q, s) => run(pts[s], q, { angle: 0 }));
		})
	);
	const cableRest = $derived(run(geo.lamps[PULLED].heap, geo.end, { angle: 0 }));

	let lampEls: HTMLElement[] = $state([]);
	let segEls: HTMLElement[] = $state([]);
	let holeEls: SVGCircleElement[] = $state([]);
	let rimEls: SVGCircleElement[] = $state([]);
	let cableEl: HTMLElement | undefined = $state();
	let mittenEl: HTMLElement | undefined = $state();

	/** Starts every sampled motion at once, on the moment the unwrap starts. */
	function play(g: typeof geo) {
		const times: number[] = [];
		for (let t = 0; t <= FLOWN; t += STEP) times.push(t);
		const opts: KeyframeAnimationOptions = { duration: FLOWN, fill: 'both' };
		const at = (t: number) => t / FLOWN;

		g.lamps.forEach((_, k) => {
			lampEls[k]?.animate(
				times.map((t) => {
					const p = lampAt(g, k, t);
					return { offset: at(t), transform: `translate(${p.x.toFixed(2)}px, ${p.y.toFixed(2)}px)` };
				}),
				opts
			);
		});

		const restLength = g.S * g.u;
		WIRES.forEach(([a, b], e) => {
			const first = Math.min(g.lamps[a].launch, g.lamps[b].launch);
			const prev = Array.from({ length: SEGS }, () => ({ angle: 0 }));
			const frames: Keyframe[][] = prev.map(() => []);
			for (const t of times) {
				const slack = Math.max(0, Math.min(1, (t - first) / 120));
				const pts = wireAt(lampAt(g, a, t), lampAt(g, b, t), restLength, slack);
				for (let s = 0; s < SEGS; s++) frames[s].push({ offset: at(t), transform: run(pts[s], pts[s + 1], prev[s]) });
			}
			frames.forEach((f, s) => segEls[e * SEGS + s]?.animate(f, opts));
		});

		const cablePrev = { angle: 0 };
		cableEl?.animate(
			times.map((t) => ({ offset: at(t), transform: run(lampAt(g, PULLED, t), cableEndAt(g, t), cablePrev) })),
			opts
		);
		mittenEl?.animate(
			times.map((t) => {
				const p = gripAt(g, t);
				return { offset: at(t), transform: `translate(${p.x.toFixed(2)}px, ${p.y.toFixed(2)}px)` };
			}),
			opts
		);

		// The fog holes: nothing until the lamp shows lit, then a radius growing in whole art pixels,
		// quick at first and slowing, held a step at a time. The dithered rim runs two pixels outside.
		g.holes.forEach((hole, k) => {
			const r = g.lamps[k].ring;
			const start = LIT[r] + HOLE_DELAY;
			const stop = BURNT[r];
			const radii: Keyframe[] = [];
			const rims: Keyframe[] = [];
			const push = (t: number, rad: number) => {
				radii.push({ offset: t / stop, r: `${rad}px`, easing: 'step-end' });
				rims.push({ offset: t / stop, r: `${rad > 0 ? rad + 2 : 0}px`, easing: 'step-end' });
			};
			push(0, 0);
			for (let t = start; t < stop; t += HOLE_STEP) push(t, Math.max(1, Math.round(hole.R * easeOut((t - start) / (stop - start)))));
			push(stop, hole.R);
			holeEls[k]?.animate(radii, { duration: stop, fill: 'both' });
			rimEls[k]?.animate(rims, { duration: stop, fill: 'both' });
		});
	}

	let started = false;
	let done = false;
	$effect(() => {
		if (!opening || started || !w || !h) return;
		started = true;
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
			done = true;
			onopened();
			return;
		}
		untrack(() => play(geo));
	});

	let revealed = false;
	function reveal(event: AnimationEvent) {
		// Svelte scopes keyframe names (`svelte-abc-land`); only the landing step reveals.
		if (event.target !== event.currentTarget || !event.animationName.endsWith('land') || revealed) return;
		revealed = true;
		onreveal?.();
	}
	/** The lattice sliding out of the frame is the last motion. */
	function finish(event: AnimationEvent) {
		if (event.target !== event.currentTarget || done) return;
		done = true;
		onopened();
	}

	// The lamp glow steps, in the emitter's own colour (warm: a lamp has no colour of its own). A lens
	// is a few art pixels, too small for a blurred halo to show, so the halo is drawn in art pixels too:
	// `lit` one ring round the housing, `bright` two, `flare` three and a white hot core.
	const GLOW = { faint: glowColor('warm', 0.5), halo: glowColor('warm') };

	/** The halo's rings round a lamp, in art pixels about its middle: an octagon a pixel wider each ring, the outermost dithered. */
	const HALO_R = 8;
	const HALO = (() => {
		const rings = ['', '', ''];
		const edge = [Math.ceil(LAMP / 2) + 1.6, Math.ceil(LAMP / 2) + 3.6, HALO_R];
		for (let y = -HALO_R; y <= HALO_R; y++)
			for (let x = -HALO_R; x <= HALO_R; x++) {
				const ax = Math.abs(x);
				const ay = Math.abs(y);
				const d = Math.max(ax, ay, 0.72 * (ax + ay));
				if (Math.max(ax, ay) <= LAMP >> 1) continue;
				const n = edge.findIndex((e) => d <= e);
				if (n < 0 || (n === 2 && (x + y) % 2 !== 0)) continue;
				rings[n] += cell(x - 0.5, y - 0.5);
			}
		return rings;
	})();
</script>

<div
	bind:this={root}
	class="unwrap"
	class:opening
	bind:clientWidth={w}
	bind:clientHeight={h}
	style:--u="{geo.u}px"
	style:--faint={GLOW.faint}
	style:--halo={GLOW.halo}
	style:--depth="{Math.max(2.2 * h, 900)}px"
	style:--origin="{geo.px(geo.cx)}px {geo.px(geo.cy)}px"
	style:--slide="{h - geo.hinge + geo.S * geo.u + 6 * geo.u}px"
	style:--drop="{h - (geo.ribbon.y0 - 6 * geo.bs) * geo.u + 6 * geo.u}px"
	aria-hidden="true"
>
	{#if w && h}
		{@const g = geo}
		{@const bow = sprite(BOW, 0, 0, g.bs)}
		<!-- The fog: a dark base and two layers of dithered fog drifting at their own speeds, with a hole
		     burnt round every lamp as it lights. -->
		<svg class="fog" width={w} height={h} viewBox="0 0 {w / g.u} {h / g.u}">
			<defs>
				<pattern id="{uid}-a" width={FOG_A.size} height={FOG_A.size} patternUnits="userSpaceOnUse">
					<path class="cells-a" d={FOG_A.d} />
				</pattern>
				<pattern id="{uid}-b" width={FOG_B.size} height={FOG_B.size} patternUnits="userSpaceOnUse">
					<path class="cells-b" d={FOG_B.d} />
				</pattern>
				<pattern id="{uid}-dither" width="2" height="2" patternUnits="userSpaceOnUse">
					<rect width="2" height="2" fill="white" />
					<rect width="1" height="1" fill="black" />
					<rect x="1" y="1" width="1" height="1" fill="black" />
				</pattern>
				<mask id="{uid}-holes" maskUnits="userSpaceOnUse" x="0" y="0" width={w / g.u} height={h / g.u}>
					<rect width={w / g.u} height={h / g.u} fill="white" />
					<!-- Every rim before every hole, so no rim brings fog back inside a neighbour's hole. -->
					{#each g.holes as hole, k (k)}
						<circle bind:this={rimEls[k]} cx={hole.x} cy={hole.y} r="0" fill="url(#{uid}-dither)" />
					{/each}
					{#each g.holes as hole, k (k)}
						<circle bind:this={holeEls[k]} cx={hole.x} cy={hole.y} r="0" fill="black" />
					{/each}
				</mask>
			</defs>
			<g mask="url(#{uid}-holes)">
				<rect class="fog-base" width={w / g.u} height={h / g.u} />
				<rect class="fog-a" width={w / g.u + FOG_A.size} height={h / g.u} fill="url(#{uid}-a)" style:--tile="{FOG_A.size}px" />
				<rect class="fog-b" width={w / g.u + FOG_B.size} height={h / g.u} fill="url(#{uid}-b)" style:--tile="{FOG_B.size}px" />
			</g>
		</svg>

		<!-- The field: the knot of lamps and wires, which becomes the lattice that lies back and slides away. -->
		<div class="field" style:transform-origin="{g.px(g.cx)}px {g.hinge}px" onanimationend={finish}>
			<div class="knot">
				{#each rest as transform, n (n)}
					<span class="wire" bind:this={segEls[n]} style:transform></span>
				{/each}
				<span class="wire cable" bind:this={cableEl} style:transform={cableRest}></span>
				{#each g.lamps as lamp (lamp.k)}
					<span
						class="lamp"
						class:centre={lamp.k === CENTRE}
						class:tested={lamp.k === g.tested}
						bind:this={lampEls[lamp.k]}
						style:transform="translate({lamp.heap.x}px, {lamp.heap.y}px)"
						style:--land="{lamp.land}ms"
						style:--lit-at="{LIT[lamp.ring]}ms"
					>
						<svg class="halo" viewBox="{-HALO_R - 0.5} {-HALO_R - 0.5} {2 * HALO_R + 1} {2 * HALO_R + 1}">
							<path class="r1" d={HALO[0]} />
							<path class="r2" d={HALO[1]} />
							<path class="r3" d={HALO[2]} />
						</svg>
						<span class="housing">
							<span class="lens" onanimationend={lamp.k === CENTRE ? reveal : undefined}>
								{#if lamp.k === CENTRE}<span class="core"></span>{/if}
							</span>
						</span>
					</span>
				{/each}
			</div>
		</div>

		<!-- The wrapping, leaning with the knot but outside the field: once fallen below the frame it must
		     not swing back into view as the field lies back on its hinge. -->
		<div class="dress">
			<div class="knot">
				<!-- The ribbon round the heap, and its bow on top. -->
				<svg
					class="ribbon"
					style:left="{g.ribbon.x0 * g.u}px"
					style:top="{g.ribbon.y0 * g.u}px"
					width={(g.ribbon.x1 - g.ribbon.x0) * g.u}
					height={(g.ribbon.y1 - g.ribbon.y0) * g.u}
					viewBox="0 0 {g.ribbon.x1 - g.ribbon.x0} {g.ribbon.y1 - g.ribbon.y0}"
				>
					<rect class="band" x="0" y={g.cy - g.ribbon.y0 - 1} width={g.ribbon.x1 - g.ribbon.x0} height="2" />
					<rect class="band" x={g.cx - g.ribbon.x0 - 1} y="0" width="2" height={g.ribbon.y1 - g.ribbon.y0} />
					<rect class="band-shade" x={g.cx - g.ribbon.x0 - 1} y={g.cy - g.ribbon.y0 - 1} width="2" height="2" />
				</svg>
				<svg
					class="bow"
					style:left="{(g.cx - Math.floor((9 * g.bs) / 2)) * g.u}px"
					style:top="{(g.ribbon.y0 - 6 * g.bs + 1) * g.u}px"
					width={9 * g.bs * g.u}
					height={6 * g.bs * g.u}
					viewBox="0 0 {9 * g.bs} {6 * g.bs}"
				>
					<path class="bow-a" d={bow.a} />
					<path class="bow-b" d={bow.b} />
				</svg>

				{#if !compact}
					<!-- The tag on the loose cable end. -->
					<div class="tag" style:left="{g.end.x}px" style:top="{g.end.y}px">
						<span class="string"></span>
						<span class="card" style:font-size="{Math.min(21.6, Math.max(15, 0.052 * Math.min(w, h)))}px">
							<span class="gt-warm">unwrap the code</span><span class="dim">spoilers inside</span>
						</span>
					</div>
				{/if}
			</div>
		</div>

		<!-- The ground crew Elf's mitten, off frame at the right until the unwrap starts; in a comic panel
		     it reaches in from behind the panel's frame, never over it. -->
		{@const hand = sprite(
			MITTEN.map((row, j) => row + (j > 0 ? 's'.repeat(g.sleeve) : '')),
			0,
			0,
			g.ms
		)}
		<div class="hand" style:clip-path="inset({clip.t}px {clip.r}px {clip.b}px {clip.l}px)">
			<div class="grip" bind:this={mittenEl} style:transform="translate({g.from.x}px, {g.from.y}px)">
				<svg
					style:top="{-3.5 * g.ms * g.u}px"
					width={(12 + g.sleeve) * g.ms * g.u}
					height={7 * g.ms * g.u}
					viewBox="0 0 {(12 + g.sleeve) * g.ms} {7 * g.ms}"
				>
					<path class="sleeve" d={hand.s} />
					<path class="cuff" d={hand.c} />
					<path class="mitten" d={hand.r} />
				</svg>
			</div>
		</div>
	{/if}
</div>

<style>
	.unwrap {
		--fall: cubic-bezier(0.55, 0, 1, 0.45);
		/* A faint lens: the warm light at half strength over the dark glass, not over the housing. */
		--lens-faint: linear-gradient(var(--faint) 0 0) var(--line);
		position: absolute;
		inset: 0;
		overflow: hidden;
		perspective: var(--depth);
		perspective-origin: var(--origin);
	}
	svg {
		display: block;
		shape-rendering: crispEdges;
	}

	/* Dark enough for the replay's line to glow through. */
	.fog {
		position: absolute;
		inset: 0;
	}
	.fog-base {
		fill: color-mix(in srgb, var(--line) 24%, var(--bg));
	}
	.cells-a {
		fill: color-mix(in srgb, var(--line) 50%, var(--bg));
	}
	.cells-b {
		fill: color-mix(in srgb, var(--dim) 30%, var(--bg));
	}

	.field,
	.dress,
	.knot {
		position: absolute;
		inset: 0;
	}

	/* A wire: a line one art pixel thick, placed, turned and stretched from its start. */
	.wire {
		position: absolute;
		left: 0;
		top: 0;
		width: 1px;
		height: var(--u);
		margin-top: calc(var(--u) / -2);
		transform-origin: 0 50%;
		/* Quiet cable: the lamps, not the wires, are the thing to look at. */
		background: var(--dim);
	}
	/* A lamp: a point the halo, the housing and the lens are centred on. */
	.lamp {
		position: absolute;
		left: 0;
		top: 0;
	}
	.halo {
		position: absolute;
		left: calc(var(--u) * -8.5);
		top: calc(var(--u) * -8.5);
		width: calc(var(--u) * 17);
		height: calc(var(--u) * 17);
		overflow: visible;
	}
	.halo path {
		fill: var(--halo);
		opacity: 0;
	}
	/* The housing in pale ice metal, so it stands clear of the green fog and cable, round a dark lens. */
	.housing {
		position: absolute;
		left: calc(var(--u) * -2.5);
		top: calc(var(--u) * -2.5);
		width: calc(var(--u) * 5);
		height: calc(var(--u) * 5);
		background: var(--cool-b);
	}
	.lens {
		position: absolute;
		left: var(--u);
		top: var(--u);
		width: calc(var(--u) * 3);
		height: calc(var(--u) * 3);
		background: var(--line);
	}
	.core {
		position: absolute;
		left: var(--u);
		top: var(--u);
		width: var(--u);
		height: var(--u);
		background: var(--spark);
		opacity: 0;
	}

	.ribbon,
	.bow {
		position: absolute;
	}
	.band {
		fill: var(--warm-a);
	}
	.band-shade {
		fill: var(--warm-b);
	}
	.bow-a {
		fill: var(--warm-a);
	}
	.bow-b {
		fill: var(--warm-b);
	}
	.bow {
		transform-origin: 50% 100%;
	}

	.tag {
		position: absolute;
		display: flex;
		flex-direction: column;
		align-items: center;
		translate: -50% 0;
		transform-origin: 50% 0;
	}
	.string {
		display: block;
		width: var(--u);
		height: calc(var(--u) * 3);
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

	.hand {
		position: absolute;
		inset: 0;
	}
	.grip {
		position: absolute;
		left: 0;
		top: 0;
	}
	.grip svg {
		position: absolute;
		left: 0;
	}
	.mitten {
		fill: var(--red-a);
	}
	.cuff {
		fill: var(--text);
	}
	.sleeve {
		fill: var(--dim);
	}

	@media (prefers-reduced-motion: no-preference) {
		/* Idle: the fog drifts sideways, two layers at their own steady speeds. */
		.fog-a {
			animation: drift 7s linear infinite;
		}
		.fog-b {
			animation: drift 16s linear infinite;
		}
		@keyframes drift {
			from {
				translate: 0 0;
			}
			to {
				translate: calc(var(--tile) * -1) 0;
			}
		}
		/* One lamp in the heap is being tested: off, faint, lit with its first ring, faint, off. */
		.unwrap:not(.opening) .tested .lens {
			animation: test 2400ms step-end infinite;
		}
		.unwrap:not(.opening) .tested .r1 {
			animation: test-ring 2400ms step-end infinite;
		}
		@keyframes test {
			0%,
			90%,
			100% {
				background: var(--line);
			}
			70%,
			85% {
				background: var(--lens-faint);
			}
			75% {
				background: var(--warm-a);
			}
		}
		@keyframes test-ring {
			0%,
			85%,
			100% {
				opacity: 0;
			}
			75% {
				opacity: 0.5;
			}
		}

		/* Hover: the heap shudders a pixel and the tested lamp blinks faint once. */
		:global(.present:hover) .unwrap:not(.opening) .knot,
		:global(.present:focus-visible) .unwrap:not(.opening) .knot {
			animation: shudder 200ms step-end;
		}
		@keyframes shudder {
			0%,
			50% {
				translate: var(--u) 0;
			}
			25%,
			75% {
				translate: calc(var(--u) * -1) 0;
			}
			100% {
				translate: 0 0;
			}
		}
		:global(.present:hover) .unwrap:not(.opening) .tested .lens,
		:global(.present:focus-visible) .unwrap:not(.opening) .tested .lens {
			animation: blink 200ms step-end;
		}
		:global(.present:hover) .unwrap:not(.opening) .tested .r1,
		:global(.present:focus-visible) .unwrap:not(.opening) .tested .r1 {
			animation: blink-ring 200ms step-end;
		}
		@keyframes blink {
			0%,
			80% {
				background: var(--lens-faint);
			}
			20% {
				background: var(--warm-a);
			}
			100% {
				background: var(--line);
			}
		}
		@keyframes blink-ring {
			0%,
			80%,
			100% {
				opacity: 0;
			}
			20% {
				opacity: 0.5;
			}
		}

		/*
		 * The unwrap, 3300 ms.
		 *   0 to 440      the mitten arcs in, grips the loose end and tugs; the heap leans toward the pull
		 *   300 to 760    the ribbon slips and falls, the bow squashes, hops off and falls (quiet)
		 *   640 to 2120   the lamps fly out to the lattice, wires following (Web Animations, `play`)
		 *   2120 to 2360  the centre lands (`onreveal`) and flares; the rings light 2120, 2240, 2360
		 *   2120 to 2720  the fog burns away round the lit lamps (Web Animations)
		 *   2720 to 3300  the lattice lies back on its bottom edge and slides out (`onopened`)
		 */
		.opening .knot {
			animation: lean 720ms both;
		}
		@keyframes lean {
			0%,
			33.333% {
				translate: 0 0;
				animation-timing-function: ease-in-out;
			}
			61.111%,
			88.889% {
				translate: var(--u) 0;
				animation-timing-function: var(--ease-out);
			}
			100% {
				translate: 0 0;
			}
		}

		/* The ribbon slips down a little, then drops out of the frame under its weight. */
		.opening .ribbon {
			animation: slip 460ms 300ms both;
		}
		@keyframes slip {
			0% {
				translate: 0 0;
				rotate: 0deg;
				animation-timing-function: ease-in;
			}
			26% {
				translate: 0 calc(var(--u) * 2);
				rotate: 0deg;
				animation-timing-function: var(--fall);
			}
			100% {
				translate: calc(var(--u) * -3) var(--drop);
				rotate: -8deg;
			}
		}
		/* The bow is soft: it squashes, hops up and off to the side, stretching, and falls. */
		.opening .bow {
			animation:
				bow-hop 460ms 300ms both,
				bow-squash 460ms 300ms both;
		}
		@keyframes bow-hop {
			0%,
			17% {
				translate: 0 0;
				animation-timing-function: var(--ease-out);
			}
			43% {
				translate: calc(var(--u) * -3) calc(var(--u) * -5);
				animation-timing-function: var(--fall);
			}
			100% {
				translate: calc(var(--u) * -9) var(--drop);
			}
		}
		@keyframes bow-squash {
			0% {
				scale: 1 1;
				animation-timing-function: ease-in;
			}
			17% {
				scale: 1.25 0.7;
				animation-timing-function: var(--ease-out);
			}
			30% {
				scale: 0.85 1.2;
				animation-timing-function: ease-in-out;
			}
			50%,
			100% {
				scale: 1 1;
			}
		}
		/* The mitten's grab knocks the tag off the cable end and it drops. */
		.opening .tag {
			animation: tag-drop 340ms 200ms both;
		}
		@keyframes tag-drop {
			0% {
				translate: -50% 0;
				rotate: 0deg;
				animation-timing-function: var(--fall);
			}
			100% {
				translate: -50% var(--drop);
				rotate: 14deg;
			}
		}

		/*
		 * Each lamp steps off to faint as it lands (the centre's step is `onreveal`), then on its ring's
		 * beat lit, bright for a moment as the light catches, and back to lit. The centre climbs faint,
		 * lit, bright, flare (a white hot core), bright, lit: never two steps at once.
		 */
		.opening .lens {
			animation:
				land var(--land) step-end both,
				lit 40ms step-end calc(var(--lit-at) - 40ms) forwards;
		}
		.opening .r1 {
			animation: catch-1 200ms step-end var(--lit-at) forwards;
		}
		.opening .r2 {
			animation: catch-2 200ms step-end var(--lit-at) forwards;
		}
		.opening .centre .r1 {
			animation: flare-1 280ms step-end var(--lit-at) forwards;
		}
		.opening .centre .r2 {
			animation: flare-2 280ms step-end var(--lit-at) forwards;
		}
		.opening .centre .r3 {
			animation: flare-3 280ms step-end var(--lit-at) forwards;
		}
		.opening .core {
			animation: flare-core 280ms step-end var(--lit-at) forwards;
		}
		@keyframes land {
			from {
				background: var(--line);
			}
			to {
				background: var(--lens-faint);
			}
		}
		@keyframes lit {
			from {
				background: var(--lens-faint);
			}
			to {
				background: var(--warm-a);
			}
		}
		/* An ordinary lamp: lit 0 to 40, bright 40 to 160, lit after. */
		@keyframes catch-1 {
			0% {
				opacity: 0.5;
			}
			20% {
				opacity: 0.8;
			}
			80%,
			100% {
				opacity: 0.5;
			}
		}
		@keyframes catch-2 {
			0%,
			80%,
			100% {
				opacity: 0;
			}
			20% {
				opacity: 0.35;
			}
		}
		/* The centre: lit 0 to 40, bright 40 to 80, flare 80 to 200, bright 200 to 240, lit after. */
		@keyframes flare-1 {
			0%,
			85.714%,
			100% {
				opacity: 0.5;
			}
			14.286%,
			71.429% {
				opacity: 0.8;
			}
			28.571% {
				opacity: 1;
			}
		}
		@keyframes flare-2 {
			0%,
			85.714%,
			100% {
				opacity: 0;
			}
			14.286%,
			71.429% {
				opacity: 0.35;
			}
			28.571% {
				opacity: 0.6;
			}
		}
		@keyframes flare-3 {
			0%,
			14.286%,
			71.429%,
			100% {
				opacity: 0;
			}
			28.571% {
				opacity: 0.35;
			}
		}
		@keyframes flare-core {
			0%,
			71.429%,
			100% {
				opacity: 0;
			}
			28.571% {
				opacity: 1;
			}
		}

		/* The lit lattice lies back on its bottom edge, the top row shrinking toward it, easing out
		   toward edge on (never past it), then slides down out of the frame under its weight. */
		.opening .field {
			animation: lie 580ms 2720ms both;
		}
		@keyframes lie {
			/* One transform list: a separate `translate` here interpolated across the whole run. */
			0% {
				transform: translateY(0) rotateX(0deg);
				animation-timing-function: cubic-bezier(0.3, 0.5, 0.55, 1);
			}
			62.069% {
				transform: translateY(0) rotateX(78deg);
				animation-timing-function: var(--fall);
			}
			100% {
				transform: translateY(var(--slide)) rotateX(78deg);
			}
		}
	}
</style>

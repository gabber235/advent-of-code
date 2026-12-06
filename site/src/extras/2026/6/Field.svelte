<script lang="ts">
	import { prefersReducedMotion as reducedMotion } from 'svelte/motion';
	import { Grid2D, SizeTween, SoftGlow, arc, cameraTransform, clamp01, rectCamera, viewRect, easeIn, easeInOut, easeOut, glowLevel, orient, pixelLine, within, type CellPainter } from '#lib/replay/index.js';
	import { ActorTitle, NARROW, TITLE, titled, wave, type ActorView } from '#lib/replay/stage/index.js';
	import { BAND, GRID, HEAP, NONE, PAD_ROOM, bandTone, hull, layout, model, pad, poseBox, restAt, seat, type Box, type FieldState } from './field';

	/**
	 * The airfield in the fog: one plane in the code's own coordinates. Beside the lattice square lies
	 * the tangle, every lamp the manual has named, knotted with its wires. Part 1 pulls lamps out of the
	 * heap onto nested bands by their `depth`, outer band first; part 2 pulls them into sockets of a real
	 * lattice, then turns and flips the finished grid over the field until lamps 1, 2 and 3 sit on their
	 * pads. On the example every lamp carries its number and is drawn in SVG; on the developer's input
	 * the 1,681 lamps are anonymous pixels on the canvas, and only what moves or lights is drawn on top.
	 */
	let { view }: { view: ActorView } = $props();

	const uid = $props.id();	const m = $derived(model(view.steps));
	const mine = $derived(view.mine);
	const narrow = $derived(view.rect.w < NARROW);
	const box = $derived(titled(view.size));
	/**
	 * The body the board is fitted to, in steps of 10 px: the smaller of the box the glide starts from
	 * and the box it is headed for. It holds still for the whole glide (a tray coming or going), so the
	 * board's bounds and its whole px cell never change while the box moves: the board was refitted at
	 * every 10 px of a growing box, and each refit jumped the picture.
	 */
	const from = $derived(view.glide?.from ?? view.size);
	const fitBox = $derived({ w: Math.min(view.rect.w, from.w), h: Math.min(view.rect.h, from.h) });
	/**
	 * The board takes the shape of the box it is fitted to (rounded, so a box gliding by a pixel keeps
	 * it), so it fills the body: a board of another shape would stand taller than its box and be cut.
	 * It changes with the fit, once a glide is done, never at its start.
	 */
	const aspect = $derived(Math.round((fitBox.w / Math.max(40, fitBox.h - TITLE)) * 10) / 10);
	const bodyAt = $derived({
		w: Math.floor(fitBox.w / 10) * 10,
		h: Math.floor(Math.max(40, fitBox.h - TITLE) / 10) * 10
	});
	/**
	 * The smallest whole px cell this run's board has had. The board never takes a bigger one again: at
	 * zoom 1 (a frame wider than the board) a bigger cell would jump the whole picture by a whole px a
	 * cell, while a smaller cell is made up by the camera's zoom. A bigger box gets more cells instead.
	 */
	let least = { m: null as unknown, cell: Infinity };
	const lay = $derived.by(() => {
		if (least.m !== m) least = { m, cell: Infinity };
		const l = layout(m, mine, narrow, Math.max(0.4, aspect), bodyAt, least.cell);
		const bw = l.bounds.maxX - l.bounds.minX + 1;
		const bh = l.bounds.maxY - l.bounds.minY + 1;
		least.cell = Math.min(least.cell, Math.max(1, Math.min(40, Math.floor(Math.min(bodyAt.w / bw, bodyAt.h / bh)))));
		return l;
	});
	const b = $derived(lay.bounds);
	const W = $derived(b.maxX - b.minX + 1);
	const H = $derived(b.maxY - b.minY + 1);
	/**
	 * The board's whole px cell, given to `Grid2D` as its largest: the box is never smaller than
	 * `bodyAt`, so `Grid2D` fits exactly this cell through a glide (a box gliding bigger fitted the next
	 * whole px a frame at a time, and the picture jumped by a fifth). The board is centred in the box.
	 */
	const cell = $derived(Math.max(1, Math.min(40, least.cell, Math.floor(Math.min(bodyAt.w / W, bodyAt.h / H)))));
	/** The board's size on screen, px. */
	const vpW = $derived(cell * W);
	const vpH = $derived(cell * H);

	const index = $derived(view.now.index);
	const step = $derived(view.steps[index]);
	const line = $derived(step?.line ?? 0);
	const data = $derived((step?.data ?? {}) as Record<string, unknown>);
	const now = $derived(m.states[index] ?? null);
	const wasIndex = $derived(Math.max(-1, Math.min(view.prev.index, index)));
	const was = $derived<FieldState | null>(wasIndex >= 0 && wasIndex !== index ? m.states[wasIndex] : now);
	/** A merged beat (several steps in one move) plays only the result, not each step's flourish. */
	const beat = $derived(view.prev.index < index - 1);
	const t = $derived(view.t);

	// ---- The camera: each chapter frames what it works on. From the first try on it follows the sheet
	// over the field (the pose it lies in, with the pads), so the grid flying to the pads stays close up.
	const frameOf = (i: number): Box => {
		const s = view.steps[i];
		const f = bareFrame(i);
		if (!s || s.part !== 2) return f;
		// The example's tries hold one close frame (every pose with the pads), its finish the grid and its rulers.
		if (!mine && (s.line === 91 || s.line === 93 || s.line === 94)) return roomy(lay.frame.orient, TAG_ROOM_PX);
		if (!mine && (s.line === 103 || s.line === 104)) return roomy(f, TAG_ROOM_PX);
		return s.line === 83 || s.line === 84 || s.line >= 91 ? roomy(f) : f;
	};
	/** The room past a pad's edge for its own tag alone: 4 px of air, a 12 px line and a little more. */
	const TAG_ROOM_PX = 18;
	/** How many px a world cell takes when the camera frames `f` (never less than the whole board shows). */
	const sOf = (f: Box) => Math.max(cell, Math.min(vpW / Math.max(1e-3, f.w), vpH / Math.max(1e-3, f.h)));
	/**
	 * A frame widened round the pads by the room their tags take in px (`PAD_ROOM`), at the cell size
	 * that frame shows them at, so no pad tag is cut at any stage size.
	 */
	function roomy(f: Box, room = PAD_ROOM): Box {
		const pb = lay.padBox;
		let out = f;
		for (let k = 0; k < 3; k++) {
			const r = lay.padR + room / sOf(out);
			const x0 = Math.min(f.x, pb.x - r);
			const y0 = Math.min(f.y, pb.y - r);
			out = { x: x0, y: y0, w: Math.max(f.x + f.w, pb.x + pb.w + r) - x0, h: Math.max(f.y + f.h, pb.y + pb.h + r) - y0 };
		}
		return out;
	}
	const bareFrame = (i: number): Box => {
		const s = view.steps[i];
		if (!s || s.part === 1) return lay.frame.part1;
		if (s.line === 83 || s.line === 84) return lay.frame.pads;
		// The slide ends with the sheet as the first card lays it, beside the pads.
		if (s.line === 91) return m.candidates[0] ? lay.sheet(m.candidates[0].pose) : lay.frame.aim;
		if (s.line === 93) return lay.frame.deal;
		const st = m.states[i] ?? m.states[index];
		if (s.line === 103 || s.line === 104) {
			// The finish keeps room for the ruler tags past the grid's edge.
			const r = mine ? null : rulerPlan(st);
			// The example's finish sits close round the grid and the pads it lies on, like its tries.
			const sheet = r ? pad(hull(poseBox(st.pose, m.size, lay.gap), lay.padBox), lay.gap * 0.36) : lay.sheet(st.pose);
			if (!r) return sheet;
			const g = lay.gap;
			const xs = [sheet.x, sheet.x + sheet.w, r.xTag.x - g, r.xTag.x + g, r.yTag.x + r.dx * g * 1.6];
			const ys = [sheet.y, sheet.y + sheet.h, r.xTag.y + r.dy * g * 1.2, r.yTag.y - g, r.yTag.y + g];
			return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
		}
		if (s.line === 94) return lay.sheet(st.pose);
		return lay.frame.build;
	};

	/**
	 * Where the finish's rulers run: from the target lamp outward, away from the grid's middle, to just
	 * past the grid's edge, where each coordinate's tag stands clear of every lamp and wire.
	 */
	function rulerPlan(st: FieldState) {
		if (st.focus < 0) return null;
		const p = restAt(m, lay, st, st.focus);
		if (!p) return null;
		const g = lay.gap;
		const r = poseBox(st.pose, m.size, g);
		const c = { x: r.x + r.w / 2, y: r.y + r.h / 2 };
		const dx = p.x >= c.x ? 1 : -1;
		const dy = p.y >= c.y ? 1 : -1;
		// The grid's edge on each side the rulers leave by.
		const ex = dx > 0 ? r.x + r.w : r.x;
		const ey = dy > 0 ? r.y + r.h : r.y;
		return {
			p,
			dx,
			dy,
			/** The vertical ruler (it reads x) and the horizontal one (it reads y): start at the bulb's edge, stop short of the tag. */
			vFrom: p.y + dy * g * 0.35,
			vTo: ey + dy * g * 0.75,
			hFrom: p.x + dx * g * 0.35,
			hTo: ex + dx * g * 0.75,
			xTag: { x: p.x, y: ey + dy * g * 0.9 },
			yTag: { x: ex + dx * g * 0.9, y: p.y }
		};
	}
	const camOf = (f: Box) => ({ x: f.x + f.w / 2 - b.minX + 0.5, y: f.y + f.h / 2 - b.minY + 0.5, zoom: Math.max(1, Math.min(W / Math.max(1, f.w), H / Math.max(1, f.h))) });
	/**
	 * The camera glides in world cells (the view's centre and width), not in the board's: the board's
	 * bounds move when the field's box changes shape between phases (a tray coming or going), and a
	 * camera held in board cells would jump by that shift. Like `CameraTween`, each new target bends the
	 * move from what is on screen.
	 */
	const target = $derived.by(() => {
		const f = frameOf(index);
		return { cx: f.x + f.w / 2, cy: f.y + f.h / 2, s: sOf(f) };
	});
	/**
	 * The size glides in screen px per world cell (`s`), not in the board's zoom: when the board is
	 * refitted (its box done gliding to a new size), the zoom that keeps a cell its size changes with it,
	 * and a zoom held still would jump the picture. Line 91 hands over to the tween as it ends, so there
	 * the tween is done within the step.
	 */
	const glide = () => (line === 91 ? Math.max(200, Math.min(1100, view.ms * 0.85)) : 1100);
	const cx = new SizeTween(() => target.cx, glide, { min: 0.01 });
	const cy = new SizeTween(() => target.cy, glide, { min: 0.01 });
	const sv = new SizeTween(() => target.s, glide, { min: 0.01 });
	const camera = {
		get value() {
			return { x: cx.value - b.minX + 0.5, y: cy.value - b.minY + 0.5, zoom: Math.max(1, sv.value / cell) };
		}
	};
	/**
	 * Line 91 follows the sheet as it slides to the pads, like a dolly tracking it: first the frame closes
	 * in on the grid where it lies (while the guide draws), then it travels with it, the grid held in the
	 * middle of the view the whole way, and stops where the tries frame it. It ends on the frame the
	 * tween has glided to by then, so the hand back to the tween is seamless. A merged beat, a seek past
	 * it, or reduced motion leave it to the tween.
	 */
	const slideCam = $derived.by(() => {
		if (line !== 91 || beat || reducedMotion.current || !m.candidates[0] || view.prev.index !== index - 1) return null;
		const end = frameOf(index);
		const off = orient.place(m.candidates[0].pose, { x: 0, y: 0 });
		const start = { ...end, x: end.x - off.x * lay.gap, y: end.y - off.y * lay.gap };
		const from = camOf(frameOf(index - 1));
		const near = camOf(start);
		const far = camOf(end);
		const k = easeInOut(within(t, 0, 0.35));
		const u = easeInOut(within(t, window[0], window[1] - window[0]));
		const lerp = (a: number, c: number, s: number) => a + (c - a) * s;
		const at = { x: lerp(near.x, far.x, u), y: lerp(near.y, far.y, u), zoom: far.zoom };
		// Closing in, each edge of the view moves one way (as `CameraTween` glides): the grid, inside the
		// view it starts from and the one it ends on, stays inside every view between.
		const a = viewRect(from, W, H);
		const c = viewRect(at, W, H);
		return rectCamera({ left: lerp(a.left, c.left, k), top: lerp(a.top, c.top, k), span: lerp(a.span, c.span, k) }, W, H);
	});
	const cam = $derived(slideCam ?? camera.value);
	/**
	 * How big a lamp's bulb is on screen now, in px: the board's cell (as `Grid2D` fits it) times the
	 * camera's zoom. A number needs a bulb about 18 px wide to read at its 12 px; on a smaller bulb (a
	 * frame passing over the field) the numbers fade away and the bulbs stay as marks, never as
	 * shrunken text.
	 */
	const cellPx = $derived(cell * cam.zoom);
	/**
	 * A lamp's number grows with its bulb, from 12 px on a phone's close up to 20 px on a wide stage, so
	 * it reads at both; a 12 px digit fits a 15 px bulb, and on a smaller bulb it fades away.
	 */
	const bulbPx = $derived(cellPx * lay.gap * 0.6);
	const numberPx = $derived(Math.max(12, Math.min(20, bulbPx * 0.5)));
	const numbers = $derived(clamp01((bulbPx - 11) / 4));

	// ---- Where each lamp is: at rest, or moving from where it rested a step before.
	type P = { x: number; y: number };
	const pivot = $derived({ x: (m.size - 1) / 2, y: (m.size - 1) / 2 });
	const sheetMoves = $derived(!!now && !!was && now.pose !== was.pose);

	/** The share of the move the lamps move in, by what the step does (a count first, a move after). */
	const window = $derived.by((): [number, number] => {
		if (beat) return [0, 1];
		if (line === 40 && !mine) return [0.5, 1];
		if (line === 60 && 'grid[0, 0]' in data) return [0.05, 1];
		if (line === 62 && !('cells' in data)) return [0.35, 1];
		if (line === 70 && !('cells' in data)) return [0.4, 1];
		if (line === 83 || line === 84) return [0, 0.45];
		// The guide draws first, then the sheet slides along it to the pads.
		if (line === 91) return [0.35, 1];
		if (line === 94) return [0, 0.55];
		if (line === 103) return [0, 0.45];
		return [0, 1];
	});

	interface Mover {
		i: number;
		from: P | null;
		to: P | null;
		order: number;
	}
	/** Every lamp that changes place this step, in the order they set off. */
	const movers = $derived.by(() => {
		const out: Mover[] = [];
		if (!now || !was || now === was) return { list: out, of: new Map<number, Mover>(), count: 0 };
		const carried: { i: number; key: number }[] = [];
		for (let i = 0; i < m.n; i++) {
			if (now.kind[i] === was.kind[i] && now.a[i] === was.a[i] && now.b[i] === was.b[i] && !(sheetMoves && now.kind[i] === GRID)) continue;
			// Lamps leave together; lamps arriving go in the order of the seats they fill.
			const key = now.kind[i] === NONE ? 0 : now.kind[i] === HEAP ? i : now.kind[i] === BAND ? now.a[i] * 4096 + now.b[i] : now.a[i] * 4096 + now.b[i];
			carried.push({ i, key });
		}
		carried.sort((p, q) => p.key - q.key);
		const of = new Map<number, Mover>();
		carried.forEach(({ i }, order) => {
			const mv = { i, from: restAt(m, lay, was, i), to: restAt(m, lay, now, i), order };
			out.push(mv);
			of.set(i, mv);
		});
		return { list: out, of, count: out.length };
	});

	const gapOf = (n: number) => (n > 60 ? 0.012 : n > 12 ? 0.04 : 0.12);

	/** Lamp `i` now: its place in world cells and how much of it shows. */
	function lampAt(i: number, tt: number): { x: number; y: number; alpha: number } | null {
		if (!now) return null;
		const mv = movers.of.get(i);
		if (!mv) {
			const p = restAt(m, lay, now, i);
			return p ? { ...p, alpha: 1 } : null;
		}
		const [w0, w1] = window;
		const local = within(tt, w0, w1 - w0);
		if (mv.to && mv.from && sheetMoves && now.kind[i] === GRID && was?.kind[i] === GRID) {
			const q = orient.orientAt(was.pose, now.pose, pivot, { x: now.a[i], y: now.b[i] }, easeInOut(local));
			return { x: q.x * lay.gap, y: q.y * lay.gap, alpha: 1 };
		}
		if (line === 91 && mv.from && mv.to) {
			// The sheet slides to the pads as one piece, on the same ease as the camera tracking it, so it
			// holds the middle of the view (lamps set off one by one ran ahead of the camera to the edge).
			const k = easeInOut(local);
			return { x: mv.from.x + (mv.to.x - mv.from.x) * k, y: mv.from.y + (mv.to.y - mv.from.y) * k, alpha: 1 };
		}
		const n = movers.count;
		const k = wave(local, mv.order, n, { flight: n > 1 ? Math.max(0.25, 1 - gapOf(n) * (n - 1)) : 1, gap: gapOf(n) });
		if (!mv.from && mv.to) {
			// Dropped in from above, falling under its weight.
			const drop = lay.gap * (mine ? 5 : 3);
			return { x: mv.to.x, y: mv.to.y - drop * (1 - easeIn(k)), alpha: Math.min(1, k * 3) };
		}
		if (mv.from && !mv.to) {
			// Switched off where it stood, in steps of light.
			return { ...mv.from, alpha: Math.round((1 - k) * 4) / 4 };
		}
		if (mv.from && mv.to) {
			const d = Math.hypot(mv.to.x - mv.from.x, mv.to.y - mv.from.y);
			const p = arc(mv.from, mv.to, k, Math.min(d * 0.25, lay.gap * 6));
			return { ...p, alpha: 1 };
		}
		return null;
	}

	const placed = $derived(new Set(now?.markers ?? []));

	/** A lamp's colour now: the one the code holds is warm, markers violet, bands the cool ramp. */
	function toneOf(i: number, st: FieldState): string {
		if (i === st.focus) return '--warm-a';
		if (placed.has(i)) return '--violet-a';
		switch (st.kind[i]) {
			case BAND:
				return bandTone(st.a[i], m.deepest);
			case GRID:
				return '--cool-mid';
			default:
				return '--dim';
		}
	}

	/**
	 * Wires: slack between two lamps in the heap, taut between neighbouring sockets, and taut along the
	 * wire a band lamp was pulled out by (line 46), so the bands keep the wires the queue walked.
	 */
	function wireKind(st: FieldState, a: number, c: number): 'slack' | 'taut' | null {
		if (st.kind[a] === HEAP && st.kind[c] === HEAP) return 'slack';
		if (st.kind[a] === BAND && st.kind[c] === BAND && (st.from[a] === c || st.from[c] === a)) return 'taut';
		if (st.kind[a] === GRID && st.kind[c] === GRID && Math.abs(st.a[a] - st.a[c]) + Math.abs(st.b[a] - st.b[c]) === 1) return 'taut';
		return null;
	}

	// ---- The developer's input: a still layer per step for everything at rest, and the movers on top.
	const PALETTE = [undefined, '--line', '--dim', '--cool-c', '--cool-a', '--cool-mid', '--cool-b', '--violet-a', '--warm-a'];
	const SLOT: Record<string, number> = { '--line': 1, '--dim': 2, '--cool-c': 3, '--cool-a': 4, '--cool-mid': 5, '--cool-b': 6, '--violet-a': 7, '--warm-a': 8 };
	const still = $derived.by(() => {
		if (!mine || !now) return null;
		const raster = new Uint16Array(W * H);
		const put = (x: number, y: number, v: number) => {
			const lx = Math.round(x) - b.minX;
			const ly = Math.round(y) - b.minY;
			if (lx >= 0 && ly >= 0 && lx < W && ly < H) raster[ly * W + lx] = v;
		};
		const resting = (i: number) => !movers.of.has(i) && i !== now.focus;
		for (let k = 0; k < now.wires; k++) {
			const [a, c] = m.edges[k];
			if (!resting(a) || !resting(c)) continue;
			const kind = wireKind(now, a, c);
			if (!kind) continue;
			const pa = restAt(m, lay, now, a)!;
			const pc = restAt(m, lay, now, c)!;
			for (const q of pixelCells(pa, pc)) put(q.x, q.y, kind === 'slack' ? 1 : 5);
		}
		for (let i = 0; i < m.n; i++) {
			if (!resting(i)) continue;
			const p = restAt(m, lay, now, i);
			if (p) put(p.x, p.y, SLOT[toneOf(i, now)] ?? 2);
		}
		return raster;
	});

	/** The kit's whole cell line, between the two lamps but not on them. */
	const pixelCells = (p: P, q: P): P[] => pixelLine(p.x, p.y, q.x, q.y).slice(1, -1);

	function paint(p: CellPainter) {
		if (!mine || !now) return;
		if (still) p.grid(still, PALETTE);
		const tt = t;
		// Movers and the lamp in hand, with the wires that move with them.
		const live = new Map<number, P & { alpha: number }>();
		for (const mv of movers.list) {
			const q = lampAt(mv.i, tt);
			if (q) live.set(mv.i, q);
		}
		if (now.focus >= 0 && !live.has(now.focus)) {
			const q = lampAt(now.focus, tt);
			if (q) live.set(now.focus, q);
		}
		if (live.size) {
			for (let k = 0; k < now.wires; k++) {
				const [a, c] = m.edges[k];
				if (!live.has(a) && !live.has(c)) continue;
				const kind = wireKind(now, a, c);
				if (!kind) continue;
				const pa = live.get(a) ?? lampAt(a, tt);
				const pc = live.get(c) ?? lampAt(c, tt);
				if (!pa || !pc || pa.alpha < 1 || pc.alpha < 1) continue;
				p.line(pa.x, pa.y, pc.x, pc.y, kind === 'slack' ? '--line' : '--cool-mid');
			}
			for (const [i, q] of live) {
				const st = now.kind[i] === NONE && was ? was : now;
				p.alpha(q.alpha);
				p.cell(Math.round(q.x), Math.round(q.y), toneOf(i, st));
				p.alpha(1);
			}
		}
	}

	// ---- SVG, in local cells: world (x, y) is cell (x, y), its centre at (x - minX + 0.5, y - minY + 0.5).
	const lx = (x: number) => x - b.minX + 0.5;
	const ly = (y: number) => y - b.minY + 0.5;
	const ink = (token: string) => `var(${token})`;

	/** The example's lamps, every one drawn in SVG with its number. */
	const lamps = $derived.by(() => {
		if (mine || !now) return [];
		const out: { i: number; x: number; y: number; alpha: number; tone: string }[] = [];
		for (let i = 0; i < m.n; i++) {
			const q = lampAt(i, t);
			if (!q) continue;
			const st = now.kind[i] === NONE && was ? was : now;
			out.push({ i, ...q, tone: toneOf(i, st) });
		}
		return out;
	});
	const lampPos = $derived(new Map(lamps.map((l) => [l.i, l])));
	/** Where lamp `i` stands this frame, for marks on either input. */
	const where = (i: number): (P & { alpha: number }) | null => (i < 0 ? null : (lampPos.get(i) ?? lampAt(i, t)));

	const wires = $derived.by(() => {
		if (mine || !now) return [];
		const out: { k: number; a: P; c: P; kind: 'slack' | 'taut'; draw: number }[] = [];
		const drops = line === 30 || (line === 29 && 'links.size' in data);
		const fresh = drops && !beat && was ? was.wires : now.wires;
		for (let k = 0; k < now.wires; k++) {
			const [a, c] = m.edges[k];
			const kind = wireKind(now, a, c);
			if (!kind) continue;
			const pa = where(a);
			const pc = where(c);
			if (!pa || !pc) continue;
			// A wire the manual names now runs out from its source as the lamps drop in.
			const draw = k >= fresh ? clamp01((t - 0.35) / 0.55) : 1;
			if (draw <= 0) continue;
			out.push({ k, a: pa, c: pc, kind, draw });
		}
		return out;
	});

	/** A slack wire sags to one side, the same side every time for one wire. */
	function slackPath(a: P, c: P, k: number, draw: number): string {
		const mx = (a.x + c.x) / 2;
		const my = (a.y + c.y) / 2;
		const dx = c.x - a.x;
		const dy = c.y - a.y;
		const len = Math.hypot(dx, dy) || 1;
		const side = k % 2 ? 1 : -1;
		const sag = Math.min(len * 0.3, 3) * side;
		const cx = mx - (dy / len) * sag;
		const cy = my + (dx / len) * sag;
		// The first `draw` of the curve (de Casteljau split).
		const u = draw;
		const q0x = a.x + (cx - a.x) * u;
		const q0y = a.y + (cy - a.y) * u;
		const q1x = cx + (c.x - cx) * u;
		const q1y = cy + (c.y - cy) * u;
		const ex = q0x + (q1x - q0x) * u;
		const ey = q0y + (q1y - q0y) * u;
		return `M${lx(a.x)} ${ly(a.y)}Q${lx(q0x)} ${ly(q0y)} ${lx(ex)} ${ly(ey)}`;
	}

	// ---- What the step does, drawn over the lamps.
	const keyList = (v: unknown): number[] => {
		const ks = typeof v === 'string' ? (v.match(/.{2}/g) ?? []) : Array.isArray(v) ? v.map(String) : [];
		return ks.map((k) => m.index.get(k) ?? -1).filter((i) => i >= 0);
	};
	const socket = (x: number, y: number): P => {
		const q = orient.place(now?.pose ?? { orientation: orient.IDENTITY, offset: { x: 0, y: 0 } }, { x, y });
		return { x: q.x * lay.gap, y: q.y * lay.gap };
	};
	const gridLamp = (x: number, y: number) => {
		if (!now) return -1;
		for (let i = 0; i < m.n; i++) if (now.kind[i] === GRID && now.a[i] === x && now.b[i] === y) return i;
		return -1;
	};

	/** Spokes: lines from a lamp to some of its wires' far ends, lit one by one over `[from, to]` of the move. */
	type Spoke = { a: P; c: P; tone: string; share: number; dashed?: boolean };
	const spokes = $derived.by((): Spoke[] => {
		if (beat || !now) return [];
		const out: Spoke[] = [];
		const fan = (from: number, ends: number[], tone: string, s0: number, s1: number, dashed = false) => {
			const a = where(from);
			if (!a) return;
			ends.forEach((e, j) => {
				const c = where(e);
				if (!c) return;
				const share = clamp01((t - (s0 + ((s1 - s0) * j) / Math.max(1, ends.length))) / Math.max(0.05, (s1 - s0) / Math.max(1, ends.length)));
				if (share > 0) out.push({ a, c, tone, share, dashed });
			});
		};
		const lit = (i: number) => (i >= 0 ? m.neighbours[i] : []);
		if ((line === 40 || line === 60) && 'lamp' in data) fan(now.focus, lit(now.focus), '--cool-mid', 0.05, 0.5);
		if (line === 44 || line === 45) {
			const c = keyList([data.lamp])[0] ?? -1;
			if (c >= 0) fan(now.focus, [c], line === 45 ? '--dim' : '--cool-mid', 0, 0.5);
		}
		if (line === 46) {
			const prevStep = view.steps[index - 1];
			const c = keyList([prevStep?.data?.lamp])[0] ?? -1;
			if (c >= 0) fan(now.focus, [c], '--cool-mid', 0, 0.01);
		}
		if (line === 62 && 'candidates' in data && now.cursor) {
			const above = gridLamp(0, now.cursor.y - 1);
			fan(above, keyList(data.candidates), '--cool-b', 0, 0.3);
		}
		const here = now.cursor;
		if (here && (line === 68 || line === 69 || line === 70) && !('cells' in data)) {
			const left = gridLamp(here.x - 1, here.y);
			const lefts = keyList(lineData(68)?.lefts);
			const share = line === 68 ? [0, 0.7] : [0, 0.01];
			fan(left, lefts, '--cool-mid', share[0], share[1]);
			if (line !== 68) {
				const above = gridLamp(here.x, here.y - 1);
				const d69 = lineData(69);
				if (d69?.none === true) fan(left, lefts, '--cool-b', line === 69 ? 0.1 : 0, line === 69 ? 0.7 : 0.01, true);
				else fan(above, keyList(d69?.aboves), '--cool-b', line === 69 ? 0 : 0, line === 69 ? 0.7 : 0.01);
			}
		}
		return out;
	});
	/** The data of the latest step on `ln` within this cell's three lines (67 to 70). */
	function lineData(ln: number): Record<string, unknown> | null {
		for (let i = index; i >= 0 && i >= index - 4; i--) if (view.steps[i]?.line === ln) return view.steps[i].data as Record<string, unknown>;
		return null;
	}

	/** A pulse running along the wire from `current` to `next` (line 44). */
	const pulse = $derived.by(() => {
		if (beat || line !== 44 || !now) return null;
		const a = where(now.focus);
		const c = where(keyList([data.lamp])[0] ?? -1);
		if (!a || !c) return null;
		const k = easeInOut(within(t, 0.1, 0.6));
		return { x: a.x + (c.x - a.x) * k, y: a.y + (c.y - a.y) * k, glow: k > 0 && k < 1 ? 1 : 0 };
	});

	/** Rings: a lamp asked about (a blink when it is already on a band, the candidates that meet). */
	const rings = $derived.by(() => {
		if (beat || !now) return [];
		const out: { p: P; tone: string; r: number; o: number }[] = [];
		const ring = (i: number, tone: string, o = 1) => {
			const p = where(i);
			if (p) out.push({ p, tone, r: lay.gap * 0.6, o });
		};
		if (line === 45) {
			const c = keyList([view.steps[index - 1]?.data?.lamp])[0] ?? -1;
			ring(c, '--cool-b', t < 0.5 ? 1 - Math.abs(t - 0.25) * 4 : 0);
		}
		if (line === 62 && 'candidates' in data) for (const c of keyList(data.candidates)) ring(c, '--cool-b', 1 - within(t, 0.35, 0.5));
		if (line === 70 && 'left intersect above' in data) {
			const meet = keyList(data['left intersect above']);
			const chosen = keyList([data.lamp])[0];
			for (const c of meet) ring(c, c === chosen ? '--warm-a' : '--dim', c === chosen ? 1 : 1 - within(t, 0.2, 0.4));
		}
		if (now.focus >= 0 && line !== 70) ring(now.focus, '--warm-a', 1);
		return out;
	});

	/** Line 40 or 60: the lamp's wires counted, and a lamp with all four shakes and stays. */
	const count = $derived.by(() => {
		if (beat || !now || !((line === 40 || line === 60) && 'lamp' in data)) return null;
		const p = where(now.focus);
		if (!p) return null;
		const n = Number(data['links.getValue(it).size'] ?? 0);
		return { p, n: Math.min(n, Math.ceil(clamp01(t / 0.5) * n)) };
	});
	const shake = $derived(!beat && line === 40 && !mine && Number(data['links.getValue(it).size']) >= 4 ? Math.sin(within(t, 0.5, 0.4) * Math.PI * 6) * (1 - within(t, 0.5, 0.4)) * 0.5 : 0);

	/**
	 * Every band that has a lamp, tagged `depth N` in a column right of the lattice, beside the band's
	 * top row, in the band's tone; a tag writes in when its band takes its first lamp and stays. Where
	 * bands stand closer than a tag is tall (the developer's input, 21 bands two cells apart), every
	 * `stride`th band is tagged, so no two tags overlap; the stride comes from part 1's resting frame,
	 * so it never changes while the camera moves. The tags switch off with their bands as part 2 opens.
	 */
	const stride = $derived.by(() => {
		const f = lay.frame.part1;
		const rest = sOf(f);
		return Math.max(1, Math.ceil((font + 3) / Math.max(1, rest * lay.gap)));
	});
	/**
	 * Whether the tags have room for `depth ` before the number, in part 1's resting view: from the tag
	 * column to the view's right edge (where the camera, held to the board, shows the board to). Where
	 * not (a phone), the word folds away and the number stays; `layout` keeps room for the number.
	 */
	const bandWords = $derived.by(() => {
		const f = lay.frame.part1;
		const zoom = Math.max(1, Math.min(W / Math.max(1, f.w), H / Math.max(1, f.h)));
		const v = cameraTransform({ x: f.x + f.w / 2 - b.minX + 0.5, y: f.y + f.h / 2 - b.minY + 0.5, zoom }, W, H);
		const room = (v.x + W / v.scale - lx(lay.rulerX)) * cell * v.scale;
		const widest = `depth ${m.deepest}`.length * font * 0.4 + 4;
		return room >= widest;
	});
	/** Part 1's choice stays while the tags switch off as part 2 opens, so a tag never changes its text on its way out. */
	let wordsOfPart1 = true;
	const words = $derived.by(() => {
		if (view.now.part === 1) wordsOfPart1 = bandWords;
		return wordsOfPart1;
	});
	const bandTags = $derived.by(() => {
		if (!now) return [];
		const off = view.now.part === 2 && (line === 83 || line === 84);
		const st = off ? was : now;
		if (!st || (view.now.part !== 1 && !off) || (view.now.part === 1 && line < 40)) return [];
		const fade = off ? (beat ? 0 : Math.round((1 - within(t, 0, 0.45)) * 4) / 4) : 1;
		const out: { d: number; y: number; o: number }[] = [];
		for (let d = 0; d < st.fill.length; d += stride) {
			if (st.fill[d] <= 0) continue;
			// A band taking its first lamp this step: its tag writes in as the lamp lands.
			const fresh = !off && !beat && (was?.fill[d] ?? 0) === 0;
			const o = fade * (fresh ? Math.round(within(t, 0.3, 0.5) * 4) / 4 : 1);
			if (o > 0) out.push({ d, y: seat(m.size, d, 0).y * lay.gap, o });
		}
		return out;
	});

	/** Part 1's return: a sweep runs band by band inward to the deepest lamp. */
	const sweep = $derived(line === 50 && !beat ? within(t, 0, 0.6) : line === 50 ? 1 : -1);

	/** Line 55: the socket frame strikes on row by row; an empty socket shows until a lamp fills it. */
	const sockets = $derived.by(() => {
		if (!now?.sockets || now.pose.offset.x !== 0 || now.pose.offset.y !== 0) return [];
		const rows = line === 55 && !beat ? Math.ceil(clamp01(t / 0.8) * m.size) : m.size;
		const out: P[] = [];
		const full = new Set<number>();
		for (let i = 0; i < m.n; i++) if (now.kind[i] === GRID && !movers.of.has(i)) full.add(now.a[i] * 4096 + now.b[i]);
		for (let y = 0; y < rows; y++) for (let x = 0; x < m.size; x++) if (!full.has(x * 4096 + y)) out.push({ x: x * lay.gap, y: y * lay.gap });
		return out;
	});

	/** Line 73: the finished lattice glows once from corner to corner. */
	const glowSweep = $derived(line === 73 && !beat ? t : -1);

	/** The pads, struck on the pads step; and the target tag beside them. */
	const padsOn = $derived(!!now?.pads);
	const padStrike = $derived((line === 83 || line === 84) && !beat ? within(t, 0.45, 0.55) : 1);

	/** Line 94's checks: lamp 1 sits on pad 1, then 2 and 3 drop on, flaring or missing in red. */
	const checks = $derived.by(() => {
		if (!now || !(line === 94 || line === 103 || line === 104)) return [];
		const c = m.candidates[now.card];
		if (!c?.checks) return [];
		const list = line === 94 ? c.checks : m.anchors.map(() => true);
		return list.map((ok, j) => {
			const a = m.anchors[j];
			const at = line === 94 && !beat ? within(t, 0.55 + j * 0.13, 0.2) : 1;
			return { x: a.x * lay.gap, y: a.y * lay.gap, ok, t: at };
		});
	});

	/** Line 93: where the grid would lie with lamp 1 on pad 1, as a ghost outline with its corner. */
	const ghost = $derived.by(() => {
		if (!now || line !== 93) return null;
		const c = m.candidates[now.card];
		if (!c) return null;
		const r = poseBox(c.pose, m.size, lay.gap);
		const o = orient.place(c.pose, { x: 0, y: 0 });
		const xAxis = orient.place(c.pose, { x: Math.min(2, m.size - 1), y: 0 });
		return { r, o: { x: o.x * lay.gap, y: o.y * lay.gap }, ax: { x: xAxis.x * lay.gap, y: xAxis.y * lay.gap }, k: beat ? 1 : easeOut(within(t, 0, 0.5)) };
	});

	/**
	 * Line 91: a dashed guide runs from lamp 1 to pad 1, then the sheet slides along it, reeling the guide
	 * in, until lamp 1 sits on its pad.
	 */
	const aim = $derived.by(() => {
		if (!now || line !== 91 || !m.anchors.length) return null;
		const lamp1 = where(now.markers[0] ?? -1);
		if (!lamp1) return null;
		const a = m.anchors[0];
		const c = { x: a.x * lay.gap, y: a.y * lay.gap };
		if (Math.hypot(c.x - lamp1.x, c.y - lamp1.y) < lay.gap * 0.5) return null;
		return { a: lamp1, c, k: beat ? 1 : easeOut(within(t, 0, 0.35)) };
	});

	/** Line 103: the target lamp flares and rulers run from it to its coordinates (hidden on the developer's input). */
	const rulers = $derived.by(() => {
		if (!now || mine || !(line === 103 || line === 104) || now.focus < 0) return null;
		const r = rulerPlan(now);
		if (!r) return null;
		// They run once the grid has swung back (the first 45% of the step), then their tags write in.
		const k = line === 103 && !beat ? easeOut(within(t, 0.5, 0.25)) : 1;
		const ink = line === 103 && !beat ? Math.round(within(t, 0.72, 0.2) * 4) / 4 : 1;
		return { ...r, k, ink, x: Math.round(r.p.x / lay.gap), y: Math.round(r.p.y / lay.gap) };
	});

	const title = $derived(view.now.part === 2 ? (line >= 54 && line <= 73 ? 'grid' : line >= 91 ? 'grid.view(orient(…))' : 'links') : line >= 40 ? 'depth' : 'links');
	const type = $derived(view.now.part === 2 && line >= 54 ? 'SparseGrid<Int>' : line >= 40 && view.now.part === 1 ? 'Map<Int, Int>' : 'Map<Int, Set<Int>>');
	const font = 12;
	/**
	 * An overlay element standing at world point (x, y), sized by its own text: centred on the point, or
	 * starting at it (`start`, a column of tags reading from a common left edge).
	 */
	const at = (cellBox: (p: P) => string, x: number, y: number, anchor: 'centre' | 'start' | P = 'centre') => {
		// A direction anchors the tag's near edge to the point, so it stands out that way from it.
		const [tx, ty] = anchor === 'start' ? ['0', '-50%'] : anchor === 'centre' ? ['-50%', '-50%'] : [anchor.x > 0 ? '0' : anchor.x < 0 ? '-100%' : '-50%', anchor.y > 0 ? '0' : anchor.y < 0 ? '-100%' : '-50%'];
		return `${cellBox({ x: x + 0.5, y: y + 0.5 })};width:auto;height:auto;transform:translate(${tx}, ${ty})`;
	};
	const padR = $derived(lay.padR);

	/**
	 * The pad tags stand on the side of each pad away from the other pads, where the grid that lands on
	 * them leaves the field bare; the target's tag stands one tag further out from pad 1. Offsets past
	 * the pad are in screen px (as the text is), turned into cells by the current cell size.
	 */
	const padDirs = $derived.by((): P[] => {
		const n = m.anchors.length;
		if (!n) return [];
		const cx = m.anchors.reduce((s, a) => s + a.x, 0) / n;
		const cy = m.anchors.reduce((s, a) => s + a.y, 0) / n;
		return m.anchors.map((a) => {
			const dx = a.x - cx;
			const dy = a.y - cy;
			return Math.abs(dx) > Math.abs(dy) ? { x: Math.sign(dx), y: 0 } : { x: 0, y: Math.sign(dy) || -1 };
		});
	});
	const pxCells = (px: number) => px / Math.max(0.5, cellPx);
	/**
	 * How far a pad tag is covered (0 to 1) by the lamps where they stand this frame: it fades out as a
	 * bulb comes over its spot and back in as the bulb moves on, so it shows whenever its spot is clear
	 * (a test on resting places hid it for a whole merged beat while the grid swung elsewhere). The
	 * developer's input draws its lamps as pixels under a tag's size, so nothing covers a tag there.
	 */
	const covered = (x: number, y: number, d: P) => {
		if (mine) return 0;
		const c = { x: x + d.x * pxCells(5), y: y + d.y * pxCells(7) };
		let near = Infinity;
		for (const l of lamps) if (l.alpha > 0) near = Math.min(near, Math.max(Math.abs(l.x - c.x), Math.abs(l.y - c.y)));
		const clear = lay.gap * 0.3 + pxCells(8);
		return 1 - clamp01((near - clear) / (lay.gap * 0.3));
	};
	const padTags = $derived.by(() =>
		m.anchors.map((a, j) => {
			const d = padDirs[j];
			const off = padR + pxCells(4);
			const x = a.x * lay.gap + d.x * off;
			const y = a.y * lay.gap + d.y * off;
			return { a, d, x, y, hide: covered(x, y, d) };
		})
	);
	/**
	 * The lamp the code will look for (`target`) waits in the field's title from the pads step on, off
	 * the field: on the field it stood where the grid lands on the pads, on its lamps and wires.
	 */
	const find = $derived(padsOn && m.target !== null ? ` · find ${m.target}` : '');
	const findInk = $derived(Math.min(1, padStrike * 2));
	/** The title's type folds away when the name, the type and the find tag would not fit the box. */
	const typeShown = $derived((title.length + type.length + 2 + find.length) * 7.3 + 24 <= view.size.w);
</script>

<div class="field">
	<ActorTitle name={title} {type} {typeShown}>{#if find}<span class="find" style:opacity={findInk}>{find}</span>{/if}</ActorTitle>
	<div class="body" style:top="{box.body.y}px" style:height="{box.body.h}px">
		<div class="fog" aria-hidden="true"></div>
		<Grid2D bounds={b} camera={cam} {paint} label="the airfield: lamps and their wires" maxCell={cell}>
			<SoftGlow filter="{uid}-glow" spread={0.6} />
			<!-- Runway centreline through the pads, dashed in the fog. -->
			{#if m.anchors.length}
				{@const ry = ly((m.anchors.reduce((s, a) => s + a.y, 0) / m.anchors.length) * lay.gap)}
				<line class="runway" x1={0} x2={W} y1={ry} y2={ry} />
			{/if}
			{#each sockets as s (s.x * 4096 + s.y)}
				<rect class="socket" x={lx(s.x) - lay.gap * 0.35} y={ly(s.y) - lay.gap * 0.35} width={lay.gap * 0.7} height={lay.gap * 0.7} />
			{/each}
			{#if padsOn}
				{#each m.anchors as a, j (j)}
					{@const k = padStrike}
					{@const r = padR * Math.max(1, glowLevel(k))}
					<rect
						class="pad"
						x={lx(a.x * lay.gap) - r}
						y={ly(a.y * lay.gap) - r}
						width={2 * r}
						height={2 * r}
						opacity={Math.min(1, k * 2)}
					/>
				{/each}
			{/if}
			{#if sweep >= 0}
				{#each { length: m.deepest + 1 } as _, d (d)}
					{@const L = (m.size - 1 - 2 * d) * lay.gap}
					{@const on = clamp01(1 - Math.abs(sweep * (m.deepest + 1) - d - 0.5))}
					{#if on > 0}
						<rect class="band" x={lx(d * lay.gap) - 0.5} y={ly(d * lay.gap) - 0.5} width={L + 1} height={L + 1} style:stroke={ink(bandTone(d, m.deepest))} opacity={on} />
					{/if}
				{/each}
			{/if}
			{#if ghost}
				<g class="ghost" opacity={ghost.k}>
					<rect x={lx(ghost.r.x) - 0.6} y={ly(ghost.r.y) - 0.6} width={ghost.r.w + 1.2} height={ghost.r.h + 1.2} />
					<line x1={lx(ghost.o.x)} y1={ly(ghost.o.y)} x2={lx(ghost.ax.x)} y2={ly(ghost.ax.y)} />
				</g>
			{/if}
			{#if aim}
				<line class="aim" x1={lx(aim.a.x)} y1={ly(aim.a.y)} x2={lx(aim.a.x + (aim.c.x - aim.a.x) * aim.k)} y2={ly(aim.a.y + (aim.c.y - aim.a.y) * aim.k)} />
			{/if}
			{#each wires as w (w.k)}
				{#if w.kind === 'slack'}
					<path class="wire slack" d={slackPath(w.a, w.c, w.k, w.draw)} />
				{:else}
					<line class="wire taut" x1={lx(w.a.x)} y1={ly(w.a.y)} x2={lx(w.c.x)} y2={ly(w.c.y)} />
				{/if}
			{/each}
			{#each spokes as s, j (j)}
				<line
					class="spoke"
					class:dashed={s.dashed}
					x1={lx(s.a.x)}
					y1={ly(s.a.y)}
					x2={lx(s.a.x + (s.c.x - s.a.x) * s.share)}
					y2={ly(s.a.y + (s.c.y - s.a.y) * s.share)}
					style:stroke={ink(s.tone)}
					stroke-width={mine ? 0.5 : 0.22}
				/>
			{/each}
			<g filter="url(#{uid}-glow)">
				{#if pulse && pulse.glow}
					<circle class="pulse" cx={lx(pulse.x)} cy={ly(pulse.y)} r={mine ? 1.2 : lay.gap * 0.16} />
				{/if}
			</g>
			{#each rings as r, j (j)}
				<circle class="ring" cx={lx(r.p.x)} cy={ly(r.p.y)} r={mine ? 1.6 : r.r} style:stroke={ink(r.tone)} opacity={r.o} stroke-width={mine ? 0.5 : 0.18} />
			{/each}
			{#if now?.cursor && view.now.part === 2 && line <= 73}
				{@const c = socket(now.cursor.x, now.cursor.y)}
				<rect class="cursor" x={lx(c.x) - lay.gap * 0.5} y={ly(c.y) - lay.gap * 0.5} width={lay.gap} height={lay.gap} stroke-width={mine ? 0.5 : 0.16} />
			{/if}
			{#each checks as c, j (j)}
				{#if c.t > 0}
					{@const s = lay.gap * 0.5}
					{#if c.ok}
						<circle class="hit" cx={lx(c.x)} cy={ly(c.y)} r={lay.gap * (0.5 + 1.2 * easeOut(c.t))} opacity={1 - c.t} />
						<rect class="hit-core" x={lx(c.x) - s * 0.6} y={ly(c.y) - s * 0.6} width={s * 1.2} height={s * 1.2} opacity={Math.min(1, c.t * 3)} />
					{:else}
						<path class="miss" d="M{lx(c.x) - s} {ly(c.y) - s}L{lx(c.x) + s} {ly(c.y) + s}M{lx(c.x) + s} {ly(c.y) - s}L{lx(c.x) - s} {ly(c.y) + s}" opacity={Math.min(1, c.t * 3)} />
					{/if}
				{/if}
			{/each}
			{#if rulers}
				{#if rulers.k > 0}
					<line class="ruler" x1={lx(rulers.p.x)} y1={ly(rulers.vFrom)} x2={lx(rulers.p.x)} y2={ly(rulers.vFrom + (rulers.vTo - rulers.vFrom) * rulers.k)} />
					<line class="ruler" x1={lx(rulers.hFrom)} y1={ly(rulers.p.y)} x2={lx(rulers.hFrom + (rulers.hTo - rulers.hFrom) * rulers.k)} y2={ly(rulers.p.y)} />
				{/if}
			{/if}
			{#snippet overlay({ cellBox, scale })}
				<!-- The world carries a CSS scale that steps with the whole px cell size: type is sized against it, so it keeps its px. -->
				{@const px = font / scale}				{#if !mine}
					<!-- Each lamp a square bulb with its number tag, lit in its tone; dark in the heap. -->
					{#each lamps as l (l.i)}
						{@const glow = glowSweep >= 0 && now?.kind[l.i] === GRID ? clamp01(1 - Math.abs(glowSweep * 2 * (m.size - 1) - (now.a[l.i] + now.b[l.i])) / 1.5) : 0}
						{@const tone = glow > 0.5 ? '--warm-a' : l.tone}
						<span class="slot" style={cellBox({ x: l.x + (l.i === now?.focus ? shake : 0), y: l.y })} style:opacity={l.alpha}>
							<span
								class="bulb"
								class:dark={tone === '--dim'}
								style:width="{lay.gap * 60}%"
								style:--tone={ink(tone)}
								style:font-size="{numberPx / scale}px"><span class="number" style:opacity={numbers}>{numbers > 0 ? m.keys[l.i] : ''}</span></span
							>
						</span>
					{/each}
				{/if}
				<!-- Tags take their text's own size, centred on their point (or starting at it), so none overflows a cell's box. -->
				{#if count}
					<span class="tag" style={at(cellBox, count.p.x + lay.gap * 0.7, count.p.y - lay.gap * 0.7)} style:font-size="{px}px">{count.n}</span>
				{/if}
				{#each bandTags as bt (bt.d)}
					<span class="tag band-tag" style={at(cellBox, lay.rulerX, bt.y, 'start')} style:font-size="{px}px" style:color={ink(bandTone(bt.d, m.deepest))} style:opacity={bt.o}>{`${words ? 'depth ' : ''}${bt.d}`}</span>
				{/each}
				{#if padsOn}
					{#each padTags as pt, j (j)}
						<span class="tag pad-tag" style={at(cellBox, pt.x, pt.y, pt.d)} style:font-size="{px}px" style:opacity={Math.min(1, padStrike * 2) * (1 - pt.hide)}>{pt.a.light}</span>
					{/each}
				{/if}
				{#if rulers && rulers.ink > 0}
					<span class="tag rule" style={at(cellBox, rulers.xTag.x, rulers.xTag.y, { x: 0, y: rulers.dy })} style:font-size="{px}px" style:opacity={rulers.ink}>x {rulers.x}</span>
					<span class="tag rule" style={at(cellBox, rulers.yTag.x, rulers.yTag.y, { x: rulers.dx, y: 0 })} style:font-size="{px}px" style:opacity={rulers.ink}>y {rulers.y}</span>
				{/if}
			{/snippet}
		</Grid2D>
	</div>
</div>

<style>
	.field {
		position: absolute;
		inset: 0;
	}
	.body {
		position: absolute;
		left: 0;
		right: 0;
		display: grid;
		place-items: center;
		overflow: hidden;
	}
	/*
	 * The board fills the body (it has the body's shape), so its cells fit the whole box. It stands in
	 * the body, not in a grid track: a track sizes to its content, so the board's own px size (its last
	 * fit) held the track open after the body shrank (a tray arriving), and the board kept the bigger
	 * cells and spilled past the body's edges.
	 */
	.body > :global(.grid2d) {
		position: absolute;
		left: 0;
		top: 0;
		width: 100%;
		height: 100%;
		max-height: none;
	}
	/* Low cloud over the tarmac: two soft banks under everything, drifting slowly across the field on
	   the wind and back, a quiet secondary motion. Larger than the body, so a bank never shows an edge. */
	.fog {
		position: absolute;
		inset: -10%;
		background:
			radial-gradient(ellipse 36% 27% at 30% 68%, color-mix(in srgb, var(--cool-c) 10%, transparent), transparent),
			radial-gradient(ellipse 32% 23% at 70% 32%, color-mix(in srgb, var(--cool-c) 8%, transparent), transparent);
		pointer-events: none;
		animation: drift 46s ease-in-out infinite alternate;
	}
	@keyframes drift {
		from {
			transform: translateX(-4%);
		}
		to {
			transform: translateX(4%);
		}
	}
	.runway {
		stroke: var(--line);
		stroke-width: 0.3;
		stroke-dasharray: 2 2;
		opacity: 0.6;
	}
	.socket {
		fill: none;
		stroke: var(--line);
		stroke-width: 0.12;
	}
	.pad {
		fill: color-mix(in srgb, var(--violet-a) 25%, transparent);
		stroke: var(--violet-a);
		stroke-width: 0.18;
		shape-rendering: crispEdges;
	}
	.band {
		fill: none;
		stroke-width: 0.25;
	}
	.ghost rect,
	.ghost line {
		fill: none;
		stroke: var(--cool-b);
		stroke-width: 0.2;
		stroke-dasharray: 0.8 0.6;
	}
	.ghost line {
		stroke: var(--warm-a);
		stroke-dasharray: none;
		stroke-width: 0.35;
	}
	.aim {
		stroke: var(--violet-a);
		stroke-width: 0.25;
		stroke-dasharray: 0.8 0.6;
	}
	.wire {
		fill: none;
		stroke-linecap: round;
	}
	.slack {
		stroke: var(--line);
		stroke-width: 0.14;
	}
	.taut {
		stroke: var(--cool-mid);
		stroke-width: 0.16;
	}
	.spoke {
		stroke-linecap: round;
	}
	.spoke.dashed {
		stroke-dasharray: 0.5 0.4;
	}
	.pulse {
		fill: var(--warm-a);
	}
	.ring {
		fill: none;
	}
	.cursor {
		fill: none;
		stroke: var(--warm-a);
		shape-rendering: crispEdges;
	}
	.hit {
		fill: none;
		stroke: var(--violet-a);
		stroke-width: 0.2;
	}
	.hit-core {
		fill: var(--violet-a);
	}
	.miss {
		stroke: var(--red-a);
		stroke-width: 0.3;
		fill: none;
	}
	.ruler {
		stroke: var(--warm-a);
		stroke-width: 0.15;
		stroke-dasharray: 0.6 0.4;
	}
	/* A slot is one world cell; its bulb is wider. The number keeps its size and fades on a small bulb. */
	.slot {
		display: grid;
		place-items: center;
		overflow: visible;
	}
	.bulb {
		display: grid;
		place-items: center;
		flex: none;
		aspect-ratio: 1;
		min-height: 0;
		overflow: visible;
		box-sizing: border-box;
		font-family: var(--pixel);
		line-height: 1;
		color: var(--bg);
		background: var(--tone);
		box-shadow: 0 0 8px color-mix(in srgb, var(--tone) 55%, transparent);
		transition:
			background 220ms var(--ease-out),
			box-shadow 220ms var(--ease-out);
	}
	/* A lamp in the heap is dark: an outline, its number readable on the tarmac. */
	.bulb.dark {
		color: var(--text);
		background: var(--bg);
		border: 1px solid var(--dim);
		box-shadow: none;
	}
	.tag {
		display: grid;
		place-items: center;
		overflow: visible;
		white-space: nowrap;
		font-family: var(--pixel);
		line-height: 1;
	}
	.tag {
		color: var(--cool-b);
	}
	.pad-tag {
		color: var(--violet-a);
	}
	.rule,
	.find {
		color: var(--warm-a);
	}
	@media (prefers-reduced-motion: reduce) {
		.bulb {
			transition: none;
		}
		.fog {
			animation: none;
		}
	}
</style>

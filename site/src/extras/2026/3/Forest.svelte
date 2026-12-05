<script lang="ts">
	import { prefersReducedMotion } from 'svelte/motion';
	import { Counter, Grid2D, Highlight, Path, Sprite, arc, easeIn, easeInOut, easeOut, ghostLevel, glowLevel, type CellPainter } from '#lib/replay/index.js';
	import { CameraTween } from '#lib/replay/space/camera.svelte.js';
	import { SizeTween } from '#lib/replay/motion/size.svelte.js';
	import { cameraTransform, type Camera } from '#lib/replay/space/grid.js';
	import type { ActorView } from '#lib/replay/stage/index.js';
	import { BAND, FLIGHT, QUICK, canFly, lerp, mapBox, textBox, within } from './layout';
	import { LIT, TREE } from './sprites';
	import { LINES, blockSweep, corners, featured, mapOf, survey, sweepPose, swing, type Frame, type Peg, type Pos, type Survey } from './survey';

	/**
	 * `grid`, the tree map in fog, and the surveyor working on it. The map is born from the input
	 * letter by letter; the trees glow as `findAll` lifts them out; then for each tree a pin goes in, a
	 * cord frame grows size by size (part 1) or swings round the pin (part 2), pegs go on the corners
	 * the code checks and hold on a tree or sink into the fog (or fall into the void off the map), and a
	 * square that closes flares on its four trees. A sweep takes the frame through every square the
	 * code tries, in its order, flashing only on each that closes. On the developer's input the map is 8 by 8
	 * blocks tinted by how many trees they hold, never a tree of its own; while the surveyor works the
	 * view closes in on the pinned tree's block, so a sweep reads at block scale.
	 */
	let { view, version }: { view: ActorView; version: number } = $props();

	const part = $derived((view.leaving ? view.prev.part : view.now.part) ?? 1);
	const lines = $derived(LINES[version][part]);
	const map = $derived(mapOf(view.actor.value));
	const blocks = $derived(map?.blocks ?? null);
	const w = $derived(blocks ? (blocks[0]?.length ?? 1) : (map?.w ?? 1));
	const h = $derived(blocks ? blocks.length : (map?.h ?? 1));
	const cols = $derived(w + 2 * BAND);
	const rows = $derived(h + BAND);
	/** Laid out for the box it is headed to, scaled to the box shown, so a glide never steps the cell size. */
	const board = $derived(mapBox(w, h, view.rect));
	const scale = $derived(Math.min(view.size.w / Math.max(1, view.rect.w), view.size.h / Math.max(1, view.rect.h)));

	const index = $derived(view.leaving ? view.prev.index : view.now.index);
	const step = $derived(view.steps[index]);
	const t = $derived(view.leaving ? 1 : view.t);
	/** A quick step's own time: it plays out in the first part of the move, so it ends before a step at the pace floor does. */
	const quick = $derived(within(t, 0, QUICK));
	const ownStep = $derived(!!step && step.part === part);
	const parsing = $derived(ownStep && step.line === lines.parse);
	const finding = $derived(ownStep && step.line === lines.find && !('sumOf { ... }' in step.data));
	const summing = $derived(ownStep && 'sumOf { ... }' in step.data);
	/** The squares chapter is the third of each part in both scripts. */
	const working = $derived(!view.leaving && view.now.phase % 4 === 2);

	/** Cells read so far (examples), the newest landing on this step. */
	const cells = $derived.by(() => {
		if (!map?.rows) return [];
		const n = map.n ?? map.w * map.h;
		const out: { x: number; y: number; tree: boolean }[] = [];
		for (let i = 0; i < n; i++) {
			const x = i % map.w;
			const y = Math.floor(i / map.w);
			out.push({ x, y, tree: map.rows[y]?.[x] === '#' });
		}
		return out;
	});
	const newest = $derived(parsing && cells.length ? cells.length - 1 : -1);
	/** A flight's own time: most of the move, so a letter crosses the stage at a pace the eye follows. */
	const fly = $derived(within(t, 0, FLIGHT));

	/** Trees found so far: the newest one glows as its chip lifts off. */
	const found = $derived.by(() => {
		const list = view.now.vars['grid.findAll(Place.Tree)'];
		return Array.isArray(list) ? (list as Pos[]) : [];
	});

	// The surveyor: on this step and the one before (any tree), and the one before when it was the same tree.
	const cur = $derived(survey(view.steps, index, version));
	/** The few sweeps per part that play square by square; the rest skim past (see `featured`). */
	const full = $derived(featured(view.steps));
	const before = $derived(survey(view.steps, index - 1, version));
	const was = $derived(before.tree === cur.tree && cur.tree >= 0 ? before : null);
	/** The pin before this tree's: it hops from there. */
	const lastPin = $derived(cur.tree > 0 && cur.tree === index ? before.pin : null);

	const c = (p: Pos) => ({ x: p.x + BAND + 0.5, y: p.y + 0.5 });
	const inMap = (p: Pos) => p.x >= 0 && p.y >= 0 && p.x < w && p.y < h;
	const isTree = (p: Pos) => (map?.rows ? map.rows[p.y]?.[p.x] === '#' : false);
	const fkey = (f: Frame) => `${f.main},${f.cross}`;

	const same = (a: Frame | null, b: Frame | null) => !!a && !!b && a.main === b.main && a.cross === b.cross;
	const pts = (pin: Pos, f: Frame) => corners(pin, f).map(c);
	const poly = (ps: { x: number; y: number }[]) => ps.map((p) => `${+p.x.toFixed(3)},${+p.y.toFixed(3)}`).join(' ');

	/**
	 * On the developer's map the view closes in on the pinned tree's block while the surveyor works,
	 * pans from tree to tree with the pin, and opens out again for the sum. The kit's camera glides to
	 * each new view from the one on screen, so a step shorter than the glide bends it, never restarts it.
	 */
	const ZOOM = 2.4;
	const aim = $derived.by((): Camera => {
		const phase = view.leaving ? view.prev.phase : view.now.phase;
		return blocks && phase % 4 === 2 && cur.pin ? { x: cur.pin.x + BAND + 0.5, y: cur.pin.y + 0.5, zoom: ZOOM } : { x: cols / 2, y: rows / 2, zoom: 1 };
	});
	const glide = new CameraTween(
		() => aim,
		() => cols,
		() => rows,
		() => 800
	);
	const camera = $derived(blocks ? glide.value : undefined);
	/** Where a board point (local cells) stands in the actor's box, through the camera. */
	function screen(p: { x: number; y: number }) {
		const v = cameraTransform(camera ?? { x: cols / 2, y: rows / 2, zoom: 1 }, cols, rows);
		return { x: board.x0 + (p.x - v.x) * v.scale * board.cell, y: board.y0 + (p.y - v.y) * v.scale * board.cell, cell: board.cell * v.scale };
	}

	/**
	 * A drop under gravity: it speeds up evenly and hits the ground at a speed it had a frame before.
	 * (`easeIn` ends with an upright tangent, so its last frame would snap the rest of the way.)
	 */
	const fall = (u: number) => u * u;

	/**
	 * How long a pin needs to travel to the next tree at a pace the eye follows: at least 200 ms, and
	 * 2 ms per px of its way on screen (a hop across the map takes longer than one to the next cell).
	 * A move shorter than that (the middle of a fast ramp) would cross the map in a frame or two, so the
	 * pin glides there instead over that time, carrying on from where it stands when the next tree comes
	 * before it lands.
	 */
	const HOP_MS = 200;
	const HOP_MS_PER_PX = 2;
	const pinTarget = $derived(cur.pin ? c(cur.pin) : null);
	const hopMs = $derived.by(() => {
		if (!lastPin || !cur.pin) return HOP_MS;
		const [a, b] = [screen(c(lastPin)), screen(c(cur.pin))];
		return Math.max(HOP_MS, HOP_MS_PER_PX * Math.hypot(b.x - a.x, b.y - a.y));
	});
	const pinX = new SizeTween(() => pinTarget?.x ?? null, () => hopMs, { min: 0.01 });
	const pinY = new SizeTween(() => pinTarget?.y ?? null, () => hopMs, { min: 0.01 });

	const pin = $derived.by(() => {
		if (!cur.pin) return null;
		const hop = lastPin && cur.tree === index;
		if (hop && view.ms >= hopMs && t < 1) return arc(c(lastPin), c(cur.pin), easeInOut(t), 1.4);
		if (!lastPin && cur.tree === index && t < 1) {
			const to = c(cur.pin);
			return { x: to.x, y: to.y - 1.2 * (1 - fall(within(t, 0, 0.6))) };
		}
		// Landed, or gliding after a short hop (the glide has caught up with the pin once it lands).
		return { x: pinX.value, y: pinY.value };
	});

	/** How many blocks a sweep on the developer's map grows to. */
	const reach = $derived(part === 1 ? 3 : 4);
	/**
	 * The frame shown: tweened from the last pose on this tree, folding into the pin once returned, or
	 * when the code leaves the pose before it tries the next (v2's size line, ahead of its clamped fan).
	 * A pose after a fold grows out of the pin along its own tilt, so the frame never turns through a
	 * tilt the code does not try.
	 */
	const frame = $derived.by((): Frame | null => {
		if (cur.sweep !== null) return null;
		if (cur.done || !cur.frame) {
			// After a sweep on the developer's map the frame folds from the block scale pose it ended on.
			const last = was?.frame ?? (was && typeof was.sweep === 'number' && cur.pin ? blockSweep(version, part, cur.pin, w, h, reach, 1).frame : null);
			if (!last || (was?.done ?? false)) return null;
			const k = 1 - easeIn(t);
			return k > 0.01 ? { main: last.main * k, cross: last.cross * k } : null;
		}
		if (!cur.frame) return null;
		if (same(was?.frame ?? null, cur.frame)) return cur.frame;
		return swing(was?.frame ?? null, cur.frame, easeInOut(t));
	});
	const solid = $derived(cur.hit ? glowLevel(t) : 0);
	/** A closed square's trees flare and fade like phosphor; still under reduced motion, as the kit's Ghost. */
	const flare = $derived(cur.hit ? ghostLevel(t, prefersReducedMotion.current) : 0);

	/**
	 * A sweep in one step. On an example the frame takes every square the code tries, in its order,
	 * from the pose on screen (`sweepPose`): it rests on each try, swings between tries of one size and
	 * fades across a size change, and only a square that closed flashes, while the frame rests on it,
	 * and stays as a ghost. On the developer's input only the number of closed squares is known: the
	 * frame grows to a few blocks and swings (`blockSweep`, inside v2's clamped fan), never turning
	 * solid; each closed square is a spark on the pin instead.
	 */
	const sweepAt = $derived.by(() => {
		if (cur.sweep === null || !cur.pin) return null;
		const u = within(t, 0.06, 0.88);
		if (Array.isArray(cur.sweep) && cur.order?.length && !full.has(index)) {
			// A skimmed sweep: the run flies past it, so the frame does not visit each square. The pose on
			// screen dissolves into the last square it tries (never turning through a tilt the code skips)
			// and the squares it closed light together as it arrives.
			const k = easeInOut(u);
			const prior = was && !was.done ? was.frame : null;
			const last = cur.order[cur.order.length - 1];
			const poses = [...(prior && !same(prior, last) && k < 1 ? [{ frame: prior, opacity: 1 - k, key: -1 }] : []), { frame: prior ? last : swing(null, last, k), opacity: prior && !same(prior, last) ? k : 1, key: cur.order.length - 1 }];
			return { poses, flash: 0, passed: cur.sweep, passedK: k, own: cur.sweep.length, spark: 0, stops: null, size: 0, skim: true };
		}
		if (Array.isArray(cur.sweep) && cur.order?.length) {
			const closed = new Set(cur.sweep.map(fkey));
			const at = sweepPose(was && !was.done ? was.frame : null, cur.order, closed, u);
			return { poses: at.poses, flash: at.flash, passed: cur.order.slice(0, at.passed).filter((f) => closed.has(fkey(f))), passedK: 1, own: cur.sweep.length, spark: 0, stops: null, size: 0, skim: false };
		}
		const n = Array.isArray(cur.sweep) ? cur.sweep.length : cur.sweep;
		const at = blockSweep(version, part, cur.pin, w, h, reach, easeInOut(u));
		const shown = Math.min(n, full.has(index) ? 12 : 1);
		const beat = (i: number) => 0.2 + (0.65 * (i + 0.5)) / Math.max(1, shown);
		let spark = 0;
		// Each spark swells and settles softly, so its peak never turns back at speed.
		for (let i = 0; i < shown; i++) {
			const k = 1 - Math.min(1, Math.abs(t - beat(i)) / Math.min(0.12, 0.3 / Math.max(1, shown)));
			spark = Math.max(spark, k * k * (3 - 2 * k));
		}
		return { poses: [{ frame: at.frame, opacity: 1, key: 0 }], flash: 0, passed: [] as Frame[], passedK: 1, own: 0, spark, stops: at.stops, size: at.size, skim: false };
	});
	/** Squares closed on this tree before this step: a sweep's own appear as the frame reaches them. */
	const closedBefore = $derived(sweepAt ? cur.closed.slice(0, cur.closed.length - sweepAt.own) : cur.closed);

	/**
	 * Whether a peg's drop, sink or lift has time to be seen: in the fast middle of a ramp the step is
	 * over in a frame or two, so a peg only fades and changes colour there instead of jumping in place.
	 */
	const PEG_MOVE_MS = 250;
	const pegMoves = $derived(view.ms >= PEG_MOVE_MS);

	/** How each peg shows now: it stands where it is, and a changed state plays its move on this step. */
	function pegPose(peg: Peg, i: number): { x: number; y: number; opacity: number; puff: number; tone: string; ring: boolean } {
		const prior = was?.pegs[i];
		const m = pegMoves ? 1 : 0;
		const fresh = !prior || prior.at.x !== peg.at.x || prior.at.y !== peg.at.y;
		const changed = fresh || prior.state !== peg.state;
		const k = changed ? t : 1;
		const at = c(peg.at);
		const off = !inMap(peg.at);
		const base = { x: Math.max(0.35, Math.min(cols - 0.35, at.x)), y: Math.min(rows - 0.35, at.y) };
		if (peg.state === 'hollow') {
			// A hollow peg drops in from just above, hard, no squash.
			const y = fresh ? base.y - m * 0.7 * (1 - fall(within(k, 0, 0.7))) : base.y;
			return { ...base, y, opacity: fresh ? within(k, 0, 0.3) : 1, puff: 0, tone: 'var(--cool-b)', ring: true };
		}
		if (peg.state === 'held') {
			const y = fresh ? base.y - m * 0.7 * (1 - fall(within(k, 0, 0.5))) : base.y;
			return { ...base, y, opacity: 1, puff: 0, tone: 'var(--warm-b)', ring: false };
		}
		if (peg.state === 'dropped') {
			// It does not hold: it sinks into the fog, which closes over it in a puff (on the map), or
			// falls into the void off the map; either way it is gone by the end of the step.
			const enter = fresh ? within(k, 0, 0.3) : 1;
			const sink = easeIn(within(k, fresh ? 0.3 : 0, 0.55));
			const depth = off ? 1.2 : 0.75;
			const y = base.y - (fresh ? m * 0.7 * (1 - easeOut(enter)) : 0) + m * depth * sink;
			return { ...base, y, opacity: (1 - sink) * enter, puff: off || !changed ? 0 : within(k, 0.5, 0.5), tone: 'var(--red-b)', ring: false };
		}
		// Pulled out unchecked: it lifts a little and greys.
		const lift = easeOut(within(k, 0, 0.8));
		return { ...base, y: base.y - m * 0.3 * lift, opacity: 1 - 0.65 * lift, puff: 0, tone: 'var(--dim)', ring: true };
	}

	/** Tapes measured, the newest drawn by the beam over this step. */
	function tapeProgress(i: number, tape: Pos[]): number {
		const prior = was?.tapes[i];
		if (!prior) return easeOut(t);
		if (prior.length === tape.length) return 1;
		const len = (ps: Pos[]) => ps.slice(1).reduce((s, p, j) => s + Math.hypot(p.x - ps[j].x, p.y - ps[j].y), 0);
		const from = len(prior) / Math.max(1e-6, len(tape));
		return from + (1 - from) * easeOut(t);
	}

	/**
	 * The squares closed in this part so far, for the finish: they light once more, one after another,
	 * each fading out again as the next comes, so at most a few glow at once and the sum is left alone.
	 * A part that closed many (a map of trees only) lights an even sample of `FINISH_MAX` of them, in
	 * order, so the finish stays a few squares passing, never a mesh.
	 */
	const FINISH_MAX = 12;
	const allClosed = $derived.by(() => {
		if (!summing || blocks) return [];
		const out: { pin: Pos; frame: Frame }[] = [];
		for (let i = 0; i < index; i++) {
			const s = view.steps[i];
			if (s.part !== part) continue;
			if (s.data.hit === true || 'sweep' in s.data) {
				const at: Survey = survey(view.steps, i, version);
				if (!at.pin) continue;
				if (s.data.hit === true && at.closed.length) out.push({ pin: at.pin, frame: at.closed[at.closed.length - 1] });
				else if (Array.isArray(at.sweep)) for (const f of at.sweep) out.push({ pin: at.pin, frame: f });
			}
		}
		if (out.length <= FINISH_MAX) return out;
		return Array.from({ length: FINISH_MAX }, (_, j) => out[Math.round((j * (out.length - 1)) / (FINISH_MAX - 1))]);
	});

	/** Where the input text stands, to fly the letter being read into its cell. */
	const source = $derived.by(() => {
		const input = view.now.actors.find((a) => a.kind === 'input');
		if (!input || !map?.rows) return null;
		const rect = view.place(input.id);
		if (!rect) return null;
		const cols = Math.max(...map.rows.map((r) => r.length));
		return { rect, box: textBox(cols, map.rows.length, rect) };
	});
	/** The letter's way from the input to its cell; it flies only when the move is long enough for it. */
	const route = $derived.by(() => {
		if (newest < 0 || !source || !map?.rows) return null;
		const cell = cells[newest];
		const from = source.box.at(cell.x, cell.y);
		const start = { x: source.rect.x - view.rect.x + from.x, y: source.rect.y - view.rect.y + from.y };
		const end = board.at(cell);
		return { cell, start, end, flies: canFly(view.ms, FLIGHT * 0.7, Math.hypot(end.x - start.x, end.y - start.y)) };
	});
	/** The newest cell lands while its letter arrives; in place over the quick share when no letter flies. */
	const landed = $derived(route?.flies ? within(fly, 0.6, 0.4) : quick);
	/**
	 * A planted tree's height as it lands (0 to 1). With room for it, it springs up past its size and
	 * settles; in a fast stretch the overshoot would turn back within a frame or two (a stutter), so it
	 * only grows in.
	 */
	const PLANT_BOUNCE_MS = 300;
	const plant = (k: number) => 0.4 + 0.6 * easeOut(k) + (view.ms >= PLANT_BOUNCE_MS ? 0.25 * Math.sin(Math.PI * k) : 0);
	const flight = $derived.by(() => {
		if (!route?.flies || fly >= 1 || !map?.rows) return null;
		const { cell, start, end } = route;
		const k = easeInOut(within(fly, 0, 0.7));
		const p = arc(start, end, k, Math.min(60, board.cell * 1.5));
		return { ...p, i: newest, ch: map.rows[cell.y][cell.x], opacity: 1 - within(fly, 0.62, 0.38), size: lerp(source!.box.size, board.cell * 0.8, k) };
	});

	/** On the developer's map: rows parsed so far, as block rows, the newest drawn by the beam. */
	const parsedBlocks = $derived(blocks ? Math.ceil((map?.parsedRows ?? 0) / (map?.block ?? 8)) : 0);
	const prevParsed = $derived.by(() => {
		if (!blocks || !parsing) return parsedBlocks;
		const prior = view.steps[index - 1];
		const m = prior && prior.part === part && prior.line === lines.parse ? mapOf(prior.data.grid) : null;
		return m ? Math.ceil((m.parsedRows ?? 0) / (m.block ?? 8)) : 0;
	});
	const beamRow = $derived(blocks && parsing && t < 1 ? lerp(prevParsed, parsedBlocks, easeOut(t)) : null);
	const findShare = $derived.by(() => {
		if (!blocks || !finding) return null;
		const n = Number(step.data['grid.findAll(Place.Tree)'] ?? 0);
		const prior = view.steps[index - 1];
		const m = prior && prior.line === lines.find && prior.part === part ? Number(prior.data['grid.findAll(Place.Tree)'] ?? 0) : 0;
		const total = Number(view.steps.filter((s) => s.part === part && s.line === lines.find && typeof s.data['grid.findAll(Place.Tree)'] === 'number').at(-1)?.data['grid.findAll(Place.Tree)'] ?? 1);
		return lerp(m / total, n / total, easeOut(t));
	});

	/**
	 * On the developer's map, the blocks of the trees the trace sampled in this part so far: each gets
	 * a deep blue outline as the pin reaches it, so the blocks the surveyor worked in stand apart from
	 * the green of how many trees a block holds.
	 */
	const sampled = $derived.by(() => {
		if (!blocks || !(working || summing)) return [];
		const out: { at: Pos; i: number }[] = [];
		for (let i = 0; i <= index; i++) {
			const s = view.steps[i];
			if (s.part !== part || !('startPoint' in s.data)) continue;
			const at = survey(view.steps, i, version).pin;
			if (at && !out.some((o) => o.at.x === at.x && o.at.y === at.y)) out.push({ at, i });
		}
		return out;
	});

	const TONES = [0.07, 0.18, 0.32, 0.5];
	function paint(p: CellPainter) {
		if (blocks) {
			const shown = beamRow ?? parsedBlocks;
			for (let y = 0; y < blocks.length; y++) {
				const k = Math.max(0, Math.min(1, shown - y));
				if (k <= 0) continue;
				for (let x = 0; x < blocks[y].length; x++) {
					p.alpha(TONES[blocks[y][x]] * k);
					p.cell(x, y, '--cool-a');
				}
			}
			return;
		}
		cells.forEach((cell, i) => {
			const k = i === newest ? landed : 1;
			if (k <= 0) return;
			p.alpha(0.1 * k);
			p.cell(cell.x, cell.y, '--cool-mid');
		});
	}

	/** Trees lit by a peg that holds on them. */
	const litAt = $derived.by(() => {
		const lit = new Set<string>();
		if (summing || cur.done) return lit;
		for (const peg of cur.pegs) if (peg.state === 'held') lit.add(`${peg.at.x},${peg.at.y}`);
		return lit;
	});

	/** v2's fan: each ray turns from where it pointed for the last size to where it points now; new rays grow out of the pin. */
	const fanRays = $derived.by(() => {
		const fan = cur.fan;
		if (!fan || !cur.pin) return [];
		const old = was?.fan ?? null;
		const at = cur.pin;
		const p = c(at);
		const k = old?.size === fan.size ? 1 : easeOut(t);
		const isOut = (f: typeof fan | null, r: number) => !!f && ((f.lo !== null && r < f.lo) || (f.hi !== null && r > f.hi));
		return Array.from({ length: fan.size }, (_, r) => {
			const end = c({ x: at.x + fan.size - r, y: at.y + r });
			const from = old && r < old.size ? c({ x: at.x + old.size - r, y: at.y + r }) : p;
			const out = isOut(fan, r);
			const fresh = out && !(old?.size === fan.size && isOut(old, r));
			return { r, x1: p.x, y1: p.y, x2: lerp(from.x, end.x, k), y2: lerp(from.y, end.y, k), end, out, fresh };
		});
	});

	const enter = $derived(view.entering ? easeOut(within(t, 0, 0.7)) : 1);
	const off = $derived(view.leaving ? view.t : 0);
	const sy = $derived(view.leaving ? 1 - 0.97 * easeIn(within(off, 0, 0.45)) : 1);
	const sx = $derived(view.leaving ? 1 - 0.97 * easeIn(within(off, 0.45, 0.3)) : 1);
	const fade = $derived(view.leaving ? 1 - easeOut(within(off, 0.7, 0.3)) : 1);
	const border = $derived([
		{ x: -0.5, y: -0.5 },
		{ x: w - 0.5, y: -0.5 },
		{ x: w - 0.5, y: h - 0.5 },
		{ x: -0.5, y: h - 0.5 },
		{ x: -0.5, y: -0.5 }
	]);
	const badge = $derived.by(() => {
		if (!cur.done || !cur.pin || summing) return null;
		const at = screen(c(cur.pin));
		return { at, n: cur.count, k: easeOut(within(t, 0.3, 0.5)) };
	});
	/** Squares tried so far in this part, as last traced: a count on an example, a whole percent of the part's total on the developer's input. */
	const tries = $derived.by(() => {
		for (let i = index; i >= 0 && view.steps[i]?.part === part; i--) if (typeof view.steps[i].data.tries === 'number') return view.steps[i].data.tries as number;
		return 0;
	});
	const maskId = $derived(`void-${view.actor.id}-${version}`);
</script>

<div class="forest" style:opacity={fade}>
	<!-- The type folds away where the tries tally needs the room. -->
	<span class="label">grid<span class="type" class:hide={view.size.w < 380}>: Grid&lt;Place&gt;</span></span>
	<span class="tries" style:opacity={tries > 0 ? 1 : 0}
		><span class="name">tries</span><Counter value={tries} size={16} tone="ice" />{#if view.mine}<span class="pct">%</span>{/if}</span
	>
	<div
		class="board"
		style:left="{board.x0}px"
		style:top="{board.y0}px"
		style:width="{board.width}px"
		style:height="{board.height}px"
		style:transform="translate({(view.size.w - view.rect.w) / 2}px, {(view.size.h - view.rect.h) / 2}px) scale({scale * sx}, {scale * sy})"
		style:transform-origin="{view.rect.w / 2 - board.x0}px {view.rect.h / 2 - board.y0}px"
		style:opacity={enter}
	>
		<Grid2D bounds={{ minX: -BAND, minY: 0, maxX: w - 1 + BAND, maxY: h - 1 + BAND }} maxCell={96} glow fade="cells" label="The tree map" {camera} {paint}>
			<defs>
				<pattern id="{maskId}-hatch" width="0.5" height="0.5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
					<line x1="0" y1="0" x2="0" y2="0.5" stroke="var(--line)" stroke-width="0.08" />
				</pattern>
				<filter id="{maskId}-soft" x="-0.2" y="-0.2" width="1.4" height="1.4"><feGaussianBlur stdDeviation="0.25" /></filter>
				<!-- A tree's flare: warm light that fades out all round, so trees side by side never make a hard-edged slab. -->
				<!-- Its core is the one white point: the light is hottest on the tree itself. -->
				<radialGradient id="{maskId}-flare">
					<stop offset="0" stop-color="var(--spark)" stop-opacity="0.9" />
					<stop offset="0.1" stop-color="var(--warm-a)" stop-opacity="0.75" />
					<stop offset="0.45" stop-color="var(--warm-a)" stop-opacity="0.35" />
					<stop offset="1" stop-color="var(--warm-a)" stop-opacity="0" />
				</radialGradient>
				<!-- A found tree's glow as its chip lifts off: warm light fading out all round, no white core. -->
				<radialGradient id="{maskId}-found">
					<stop offset="0" stop-color="var(--warm-a)" stop-opacity="0.55" />
					<stop offset="0.5" stop-color="var(--warm-a)" stop-opacity="0.25" />
					<stop offset="1" stop-color="var(--warm-a)" stop-opacity="0" />
				</radialGradient>
				<mask id={maskId} maskUnits="userSpaceOnUse" x="-20" y="-20" width={cols + 40} height={rows + 40}>
					<rect x="0.1" y="-20" width={cols - 0.2} height={rows + 19.9} fill="white" filter="url(#{maskId}-soft)" />
				</mask>
			</defs>
			<!-- The void off the map: hatched, so a peg that falls there falls into nothing. -->
			<rect class="void" x="0" y="0" width={BAND} height={rows} fill="url(#{maskId}-hatch)" />
			<rect class="void" x={BAND + w} y="0" width={BAND} height={rows} fill="url(#{maskId}-hatch)" />
			<rect class="void" x={BAND} y={h} width={w} height={BAND} fill="url(#{maskId}-hatch)" />
			{#each sampled as b (`${b.at.x},${b.at.y}`)}
				{@const k = b.i === index && cur.tree === index ? easeOut(within(t, 0.4, 0.6)) : 1}
				<rect class="sampled" class:now={cur.pin?.x === b.at.x && cur.pin?.y === b.at.y && !summing} x={b.at.x + BAND + 0.04} y={b.at.y + 0.04} width="0.92" height="0.92" opacity={k} />
			{/each}
			<!-- The map's edge draws in as quiet scenery: no bright beam head, which would flash white in its corner. -->
			<Path points={border} progress={view.entering && !view.leaving ? easeOut(within(t, 0, 0.8)) : 1} tone="line" width={0.06} head={false} />

			{#if finding && !blocks && found.length}
				{@const p = found[found.length - 1]}
				<!-- One glow per tree, keyed by it: the next tree's light is a new light, not this one blinking back. -->
				{#key `${p.x},${p.y}`}
					<!-- Round light behind the tree, not a flat cell: a glow that stops at a square's edge reads as a slab. It swells in, never pops on. -->
					<circle cx={p.x + BAND + 0.5} cy={p.y + 0.5} r="0.85" fill="url(#{maskId}-found)" opacity={Math.min(within(quick, 0, 0.12), 1.4 * ghostLevel(quick, prefersReducedMotion.current))} />
				{/key}
			{/if}
			{#if !blocks}
				{#each cells as cell, i (i)}
					{@const k = i === newest ? landed : 1}
					{#if k > 0}
						{#if cell.tree}
							{@const lit = litAt.has(`${cell.x},${cell.y}`)}
							<Sprite sprite={lit ? LIT : TREE} at={cell} size={0.86} squash={i === newest && k < 1 ? plant(k) : 1} />
						{:else}
							<rect class="fog" x={cell.x + BAND + 0.44} y={cell.y + 0.44} width="0.12" height="0.12" opacity={k} />
						{/if}
					{/if}
				{/each}
			{/if}

			{#if beamRow !== null}
				<rect class="beam" x={BAND} y={beamRow - 0.06} width={w} height="0.12" />
			{/if}
			{#if findShare !== null}
				<rect class="beam warm" x={BAND} y={findShare * h - 0.05} width={w} height="0.1" />
			{/if}

			<g mask="url(#{maskId})">
				{#each allClosed as sq, i (i)}
					{@const n = Math.max(1, allClosed.length)}
					{@const k = within(t, (0.6 * i) / n, Math.min(0.35, 1.8 / n))}
					{#if k > 0 && k < 1}
						<polygon class="closed" points={poly(pts(sq.pin, sq.frame))} opacity={0.6 * Math.sin(Math.PI * k)} />
					{/if}
				{/each}

				{#if cur.pin && !summing}
					<!-- The bound: how far this tree's squares may grow. -->
					{#if cur.bound !== null}
						{@const b = cur.bound * (was?.bound === cur.bound ? 1 : easeOut(t))}
						{@const p = c(cur.pin)}
						{#if part === 1}
							<rect class="bound" x={p.x} y={p.y} width={b} height={b} />
						{:else}
							<line class="bound" x1={p.x} y1={p.y} x2={p.x} y2={p.y + b} />
							{#if version === 1}<line class="bound" x1={p.x} y1={p.y} x2={p.x + b} y2={p.y} />{/if}
						{/if}
					{/if}

					<!-- v2's fan of tilts for this size, clamped at both ends before the loop. -->
					{#if cur.fan}
						{@const fan = cur.fan}
						{@const p = c(cur.pin)}
						{#each fanRays as ray (ray.r)}
							<line class="ray" class:out={ray.out} x1={ray.x1} y1={ray.y1} x2={ray.x2} y2={ray.y2} opacity={ray.out ? (ray.fresh ? 0.8 - 0.4 * easeOut(t) : 0.4) : 0.8} />
							{#if ray.out}<rect class="hatch" x={ray.end.x - 0.18} y={ray.end.y - 0.18} width="0.36" height="0.36" opacity={ray.fresh ? easeOut(t) : 1} />{/if}
						{/each}
						{#each [fan.lo, fan.hi] as stop, j (j)}
							{#if stop !== null}
								{@const e = c({ x: cur.pin.x + fan.size - stop, y: cur.pin.y + stop })}
								<line class="stop" x1={lerp(p.x, e.x, 0.75)} y1={lerp(p.y, e.y, 0.75)} x2={lerp(p.x, e.x, 1.08)} y2={lerp(p.y, e.y, 1.08)} />
							{/if}
						{/each}
					{/if}

					{#each closedBefore as f, i (i)}
						{#if !(cur.hit && i === cur.closed.length - 1)}
							<polygon class="closed" points={poly(pts(cur.pin, f))} opacity={cur.done ? 0.5 * (1 - easeIn(t)) : 0.5} />
						{/if}
					{/each}

					<!-- The cross step's mark: it fades in on its line, and fades out as the first tape draws over its path. -->
					{#if cur.crossMark && frame && (cur.tapes.length === 0 || (cur.tapes.length === 1 && !!was?.crossMark && was.tapes.length === 0))}
						{@const p = c(cur.pin)}
						<polyline
							class="cross"
							points="{p.x},{p.y} {p.x + frame.main},{p.y} {p.x + frame.main},{p.y + frame.cross}"
							opacity={cur.tapes.length ? 1 - easeOut(t) : was?.crossMark ? 1 : easeOut(t)}
						/>
					{/if}

					{#if frame}
						<polygon class="frame" class:solid={cur.hit} points={poly(pts(cur.pin, frame))} style:--glow-k={solid} />
					{/if}
					{#if sweepAt}
						{@const s = sweepAt}
						{#each s.passed as f, i (i)}
							<polygon class="closed" points={poly(pts(cur.pin, f))} opacity={0.5 * s.passedK} />
						{/each}
						{#each s.poses as pose (pose.key)}
							<polygon class="frame" class:solid={s.flash > 0} class:wide={!!blocks} class:skim={s.skim} points={poly(pts(cur.pin, pose.frame))} opacity={pose.opacity} style:--glow-k={s.flash} />
						{/each}
						{#if s.stops}
							<!-- v2's two stops, at block scale: the fan is clamped at both ends before the loop, and the frame swings between them. -->
							<!-- They stand at the size the frame grows to, appear as it grows and fade before the count. -->
							{@const p = c(cur.pin)}
							{#each s.stops as stop, j (j)}
								{@const e = { x: p.x + s.size - stop, y: p.y + stop }}
								<line class="stop wide" x1={lerp(p.x, e.x, 0.8)} y1={lerp(p.y, e.y, 0.8)} x2={lerp(p.x, e.x, 1.12)} y2={lerp(p.y, e.y, 1.12)} opacity={easeOut(within(t, 0.06, 0.25)) * (1 - easeIn(within(t, 0.88, 0.12)))} />
							{/each}
						{/if}
						{#if s.spark > 0}
							<!-- On the developer's map a closed square is only a number: each one sparks on the pin. -->
							{@const p = c(cur.pin)}
							{@const r = 0.35 + 0.2 * s.spark}
							<rect class="spark" x={p.x - r} y={p.y - r} width={2 * r} height={2 * r} opacity={s.spark} />
						{/if}
					{/if}

					{#each cur.tapes as tape, i (i)}
						<!-- The beam's head only where the tape draws slowly enough to follow it, not in a ramp's fast middle. -->
						<Path points={tape} progress={tapeProgress(i, tape)} tone="ice" width={0.07} head={view.ms >= 400} />
					{/each}

					{#if cur.hit && flare > 0}
						<!-- The four trees flare together and the light dies out like phosphor. -->
						{#each corners(cur.pin, cur.frame ?? { main: 0, cross: 0 }) as q, i (i)}
							{@const p = c(q)}
							<circle cx={p.x} cy={p.y} r="0.8" fill="url(#{maskId}-flare)" opacity={flare} />
						{/each}
					{/if}

					{#if cur.tray && cur.pegs.length < 4 && !cur.done}
						{@const p = c(cur.pin)}
						{#each Array.from({ length: 4 - cur.pegs.length }, (_, i) => i) as i (i)}
							<rect class="slot" x={p.x - 0.9 + i * 0.3} y={p.y - 0.95} width="0.18" height="0.3" opacity={was && !was.tray ? easeOut(t) : 1} />
						{/each}
					{/if}

					{#if !cur.done}
						{#each cur.pegs as peg, i (i)}
							{@const pose = pegPose(peg, i)}
							{#if pose.puff > 0 && pose.puff < 1}
								<!-- The fog closing over a peg that sank: a ring of mist that spreads and thins. -->
								{@const at = c(peg.at)}
								{@const r = 0.18 + 0.32 * easeOut(pose.puff)}
								<rect class="puff" x={at.x - r} y={at.y - r} width={2 * r} height={2 * r} opacity={0.7 * (1 - pose.puff)} />
							{/if}
							<g class="peg" transform="translate({pose.x} {pose.y})" opacity={pose.opacity} style:--ink={pose.tone}>
								<rect x="-0.09" y="-0.5" width="0.18" height="0.42" class:ring={pose.ring} />
								<rect x="-0.16" y="-0.58" width="0.32" height="0.1" class:ring={pose.ring} />
							</g>
							{#if !inMap(peg.at) && (Math.abs(c(peg.at).x - pose.x) > 0.01 || Math.abs(c(peg.at).y - pose.y) > 0.4)}
								{@const dir = c(peg.at).x < pose.x ? -1 : c(peg.at).x > pose.x ? 1 : 0}
								<path class="arrow" d={dir ? `M${pose.x + dir * 0.25} ${pose.y - 0.15}l${dir * 0.2} 0.15l${-dir * 0.2} 0.15z` : `M${pose.x - 0.15} ${pose.y + 0.2}l0.15 0.2l0.15 -0.2z`} opacity={pose.opacity} />
							{/if}
						{/each}
					{/if}
				{/if}
			</g>

			{#if cur.driving && !cur.done}
				<Highlight cells={[cur.driving]} {t} tone={isTree(cur.driving) ? 'warm' : 'ice'} />
			{/if}

			{#if pin && !summing && working}
				<!-- The pin stands at the tree's upper left, clear of the peg the code may drive on the tree itself. -->
				<g class="pin" transform="translate({pin.x - 0.32} {pin.y - 0.05})">
					<rect x="-0.05" y="-0.55" width="0.1" height="0.55" />
					<rect x="-0.05" y="-0.62" width="0.32" height="0.2" class="flag" />
				</g>
			{/if}
		</Grid2D>
	</div>
	{#if flight}
		{#key flight.i}
			<span class="flying" class:tree={flight.ch === '#'} style:left="{flight.x}px" style:top="{flight.y}px" style:font-size="{flight.size}px" style:opacity={flight.opacity}>{flight.ch}</span>
		{/key}
	{/if}
	{#if badge && badge.k > 0}
		{@const p = badge.at}
		<span class="badge" class:none={badge.n === 0} style:left="{p.x + p.cell * 0.4}px" style:top="{p.y - p.cell * 0.55}px" style:opacity={badge.k}>×{badge.n}</span>
	{/if}
</div>

<style>
	.forest {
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
	.type {
		display: inline-block;
		vertical-align: bottom;
		overflow: hidden;
		max-width: 16ch;
		color: var(--cool-mid);
		transition:
			max-width 320ms var(--ease-out),
			opacity 320ms var(--ease-out);
	}
	.type.hide {
		max-width: 0;
		opacity: 0;
	}
	.tries {
		position: absolute;
		right: 8px;
		top: 0;
		display: inline-flex;
		align-items: center;
		gap: 6px;
		transition: opacity 300ms var(--ease-out);
	}
	.tries .name {
		font-family: var(--mono);
		font-size: 12px;
		color: var(--cool-mid);
	}
	.pct {
		font-family: var(--pixel);
		font-size: 16px;
		color: var(--cool-b);
		margin-left: -3px;
	}
	.board {
		position: absolute;
	}
	.void {
		opacity: 0.55;
	}
	.sampled {
		fill: none;
		stroke: var(--cool-c);
		stroke-width: 0.04;
		stroke-opacity: 0.7;
		shape-rendering: crispEdges;
	}
	.sampled.now {
		stroke-width: 0.07;
	}
	.fog {
		fill: var(--dim);
		shape-rendering: crispEdges;
	}
	.beam {
		fill: var(--cool-b);
		opacity: 0.8;
	}
	.beam.warm {
		fill: var(--warm-a);
	}
	.bound {
		fill: none;
		stroke: var(--line);
		stroke-width: 0.05;
		stroke-dasharray: 0.12 0.12;
	}
	.ray {
		stroke: var(--cool-mid);
		stroke-width: 0.04;
	}
	.ray.out {
		stroke: var(--dim);
		stroke-dasharray: 0.08 0.08;
	}
	.hatch {
		fill: none;
		stroke: var(--dim);
		stroke-width: 0.05;
	}
	.stop {
		stroke: var(--warm-b);
		stroke-width: 0.1;
		stroke-linecap: square;
	}
	.stop.wide {
		stroke-width: 0.16;
	}
	.spark {
		fill: none;
		stroke: var(--violet-a);
		stroke-width: 0.12;
	}
	.closed {
		fill: none;
		stroke: var(--violet-a);
		stroke-width: 0.06;
	}
	.cross {
		fill: none;
		stroke: var(--cool-b);
		stroke-width: 0.05;
		stroke-dasharray: 0.06 0.08;
	}
	.frame {
		fill: none;
		stroke: var(--cool-b);
		stroke-width: 0.08;
		stroke-dasharray: 0.22 0.12;
		stroke-linejoin: miter;
	}
	.frame.wide {
		stroke-width: 0.13;
	}
	/* A skimmed sweep: the run flies past it, so its frame is teal and thin, apart from a sweep shown square by square. */
	.frame.skim {
		stroke: var(--cool-mid);
		stroke-width: 0.06;
		stroke-dasharray: 0.1 0.14;
	}
	/* A closed square: the cord pulls taut and warm, brighter while it flares. */
	.frame.solid {
		stroke: var(--warm-a);
		stroke-dasharray: none;
		stroke-width: calc(0.08px + 0.04px * var(--glow-k));
	}
	.slot {
		fill: none;
		stroke: var(--cool-b);
		stroke-width: 0.04;
		shape-rendering: crispEdges;
	}
	.peg rect {
		fill: var(--ink);
		stroke: var(--bg);
		stroke-width: 0.04;
		shape-rendering: crispEdges;
	}
	.peg rect.ring {
		fill: var(--bg);
		stroke: var(--ink);
		stroke-width: 0.05;
	}
	.puff {
		fill: none;
		stroke: var(--cool-mid);
		stroke-width: 0.06;
		stroke-dasharray: 0.08 0.1;
		shape-rendering: crispEdges;
	}
	.arrow {
		fill: var(--dim);
	}
	.pin rect {
		fill: var(--cool-b);
		shape-rendering: crispEdges;
	}
	.pin .flag {
		fill: var(--warm-a);
	}
	.flying {
		position: absolute;
		transform: translate(-50%, -50%);
		font-family: var(--pixel);
		line-height: 1;
		color: var(--warm-a);
		text-shadow: 0 0 8px rgba(255, 226, 122, 0.6);
		pointer-events: none;
	}
	.badge {
		position: absolute;
		transform: translate(0, -50%);
		font-family: var(--pixel);
		font-size: 20px;
		line-height: 1;
		color: var(--violet-a);
		text-shadow: 0 0 8px color-mix(in srgb, var(--violet-a) 50%, transparent);
		white-space: nowrap;
	}
	.badge.none {
		color: var(--cool-mid);
		text-shadow: none;
	}
	@media (prefers-reduced-motion: reduce) {
		.type,
		.tries {
			transition: none;
		}
	}
</style>

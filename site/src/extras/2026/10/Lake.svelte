<script lang="ts">
	import { Counter, Grid2D, Path, easeInOut, easeOut, glowLevel, shutOff, within, type CellPainter } from '#lib/replay/index.js';
	import { token } from '#lib/replay/mark/tone.js';
	import { SizeTween } from '#lib/replay/motion/size.svelte.js';
	import { CameraTween } from '#lib/replay/space/camera.svelte.js';
	import { viewRect, type Camera } from '#lib/replay/space/grid.js';
	import { ActorTitle, TITLE, Tag, slotRects, titled, wave, type ActorView } from '#lib/replay/stage/index.js';
	import { hatchesOf, pack, regionsOf, same, tileKey, worldAt, type XY } from './model';
	import script, { eventOf } from './staging';

	/**
	 * `lake`, the parsed regions: one pane of ice per region, the crystal maze showing through it. Part 1
	 * lights each robot's search ring by ring along the corridors and draws the beam back from the hatch
	 * it touched. Part 2 cracks light out from every hatch, leaving each tile its distance home as heat,
	 * tries the radio's first broadcast robot by robot, shows each popped state as ghost robots, and plays
	 * the winning broadcast back until every hatch lights. On the developer's input each pane is frosted:
	 * its size shows, never a wall, a robot or a hatch.
	 */
	let { view }: { view: ActorView } = $props();

	const steps = $derived(view.steps);
	const regions = $derived(regionsOf(steps));
	const mine = $derived(view.mine || regions.some((r) => !r.rows));
	const box = $derived(titled(view.size));
	/**
	 * The regions are packed once, for the room the lake has beside the ledger, where it does most of its
	 * work, so the panes never reflow as neighbours come and go; with the input or a result above it (it
	 * never has both those and the ledger) the board only scales.
	 */
	const room = $derived.by(() => {
		const r = slotRects(script.slots, ['tray', 'main'], view.stage.w, view.stage.h).main;
		return { w: Math.max(1, r.w), h: Math.max(1, r.h - TITLE - 4) };
	});
	const board = $derived(pack(regions, room.w, room.h));
	/**
	 * The field the camera looks at: the board centred in open ice of the room's own shape, so leaning in
	 * on one pane fills the body at the body's shape, whether the panes stand in a row or a stack.
	 */
	const field = $derived.by(() => {
		// Two tiles of open ice on every side at the least, so leaning in on a pane by the lake's edge
		// (where the camera stops) leaves room for its glow and the margin's fade, never a cut.
		const cell = Math.min(room.w / (board.w + 4), room.h / (board.h + 4));
		const w = Math.max(board.w + 4, Math.floor(room.w / cell + 1e-6));
		const h = Math.max(board.h + 4, Math.floor(room.h / cell + 1e-6));
		return { w, h, ox: Math.floor((w - board.w) / 2), oy: Math.floor((h - board.h) / 2) };
	});
	/** The field's drawn size: as large as the body allows at its own shape. */
	const cellIn = (body: { w: number; h: number }) => Math.max(1, Math.min(body.w / field.w, (body.h - 4) / field.h, 40));
	const cellPx = $derived(cellIn(box.body));
	/** The whole px per tile Grid2D draws at; a scale makes up the rest. */
	const base = $derived(Math.max(1, Math.floor(cellPx + 1e-6)));
	const world = $derived(worldAt(steps, regions, view.now.index));
	const before = $derived(worldAt(steps, regions, view.prev.index));
	const step = $derived(steps[view.now.index]);
	const ev = $derived(step ? eventOf(step) : 'row');
	/** How far through this step's move; a merged beat plays its steps' change as one move. */
	const t = $derived(view.entering ? within(view.t, 0.3, 1) : view.t);
	const off = $derived(shutOff(view.leaving ? view.t : 0));
	const forward = $derived(view.prev.index < view.now.index);
	const at = (r: number) => {
		const a = board.at[r] ?? { x: 0, y: 0 };
		return { x: field.ox + a.x, y: field.oy + a.y };
	};
	/** A region's tile on the field. */
	const tb = (r: number, p: XY) => ({ x: at(r).x + p[0], y: at(r).y + p[1] });

	/**
	 * The camera leans in on the region at work when the lake holds several. For each parse and return it
	 * opens out to the whole lake, unless that would draw the tiles under `TILE` px (a phone): then it
	 * stays on the region the parse reads, or the one worked last, so the tiles always read.
	 */
	const TILE = 8;
	const aim = $derived.by((): Camera => {
		const whole = { x: field.w / 2, y: field.h / 2, zoom: 1 };
		const opens = !step || step.line === 23 || step.line === 36 || step.line === 91;
		// Judged on the box the lake is headed for this step, so a glide between slots never flips it midway.
		if (regions.length < 2 || (opens && (mine || Math.floor(cellIn(titled(view.rect).body)) >= TILE))) return whole;
		const r = regions[world.active];
		if (!r) return whole;
		// A frosted pane (the developer's input) has no maze to read: it leans in only as far as tiles of
		// `TILE` px, so the panes around it stay in view instead of standing cut at the window's edges.
		const most = mine ? Math.max(1, TILE / cellPx) : Infinity;
		const zoom = Math.max(1, Math.min(field.w / (r.w + 2), field.h / (r.h + 2), most));
		return { x: at(r.id).x + r.w / 2, y: at(r.id).y + r.h / 2, zoom };
	});
	const leaning = $derived(aim.zoom > 1);
	const glide = new CameraTween(
		() => aim,
		() => field.w,
		() => field.h,
		() => 800
	);
	/**
	 * Leaned in, the open ice beside the pane at work fades out toward the lake's edges, so the panes
	 * around it melt into the margin instead of standing as hard slices cut by the window. Per axis, in
	 * screen px: the free room between the pane and each side of the view the camera heads for (clamped
	 * to the lake, so a pane by the lake's edge has less on that side), less a little so the pane itself
	 * stays whole. Each side glides, never jumping when the work moves on: it opens faster than the
	 * camera closes in (so it is there before the window cuts a neighbour) and closes at the camera's pace.
	 */
	const margins = $derived.by(() => {
		const r = regions[world.active];
		if (!leaning || !r) return [0, 0, 0, 0];
		const v = viewRect(aim, field.w, field.h);
		const px = cellPx / v.span;
		const o = at(r.id);
		const room = [o.x - v.left, v.left + field.w * v.span - (o.x + r.w), o.y - v.top, v.top + field.h * v.span - (o.y + r.h)];
		return room.map((c) => Math.max(0, (c - 0.35) * px));
	});
	const fade: SizeTween[] = [0, 1, 2, 3].map((i) => new SizeTween(() => margins[i], () => (margins[i] > (fade[i]?.value ?? 0) ? 300 : 800)));

	const C = {
		floor: token('line'),
		wall: token('violet'),
		glint: token('orchid'),
		cool: token('cool'),
		mid: token('mid'),
		ice: token('ice'),
		deep: token('deep'),
		dim: token('dim'),
		warm: token('warm'),
		hot: token('hot'),
		spark: token('spark')
	};
	/** A fixed hash per tile, for the glitter in the crystal and the frost on a hidden pane. */
	const hash = (x: number, y: number) => {
		let h = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
		h = (h ^ (h >>> 13)) * 1274126177;
		return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
	};

	/** The step's new rings or flood rings strike bright and settle, like phosphor. */
	const strike = $derived(glowLevel(t));
	/** The flare of the crystals once every hatch is lit. */
	const flare = $derived(ev === 'stop' || (ev === 'herd' && step?.data.stopDistance != null) ? glowLevel(within(t, 0.5, 1)) : 0);
	const heatMax = $derived(Math.max(1, ...world.heat.values()));

	function paint(p: CellPainter) {
		const parsing = step?.line === 23;
		for (const r of regions) {
			const o = at(r.id);
			const stamped = world.stamped[r.id] ?? 0;
			const was = world.part === before.part ? (before.stamped[r.id] ?? 0) : 0;
			if (!r.rows) {
				// A hidden pane: frost, brighter as the parse stamps it and while a search works in it.
				const shown = parsing && world.part === 1 ? (stamped > was ? t : stamped > 0 ? 1 : 0) : 1;
				const busy = r.id === world.active && step?.line !== 23 ? 0.25 : 0;
				for (let y = 0; y < r.h; y++)
					for (let x = 0; x < r.w; x++) {
						const h = hash(x + o.x, y + o.y);
						p.alpha(shown * (0.35 + h * 0.3 + busy));
						p.cell(o.x + x, o.y + y, h > 0.82 ? C.dim : C.floor);
					}
				p.alpha(1);
				continue;
			}
			for (let y = 0; y < r.h; y++) {
				const row = r.rows[y] ?? '';
				// Part 1's parse stamps each row as it reads it, left to right; part 2's re-stamps them in place.
				const fresh = parsing && y >= was && y < stamped;
				const unread = parsing && y >= stamped;
				if (unread && world.part === 1) {
					p.alpha(0.18);
					for (let x = 0; x < r.w; x++) p.cell(o.x + x, o.y + y, C.floor);
					p.alpha(1);
					continue;
				}
				for (let x = 0; x < row.length; x++) {
					const wave = fresh ? Math.max(0, Math.min(1, t * 1.6 - (x / row.length) * 0.6)) : 1;
					const ch = row[x];
					if (ch === '#') {
						// Crystal seen through the ice: violet, a few facets catching the light in orchid.
						const g = hash(o.x + x, o.y + y);
						p.alpha(wave);
						p.cell(o.x + x, o.y + y, C.floor);
						p.alpha(wave * (g > 0.92 ? 0.62 : 0.4 + g * 0.12));
						p.cell(o.x + x, o.y + y, g > 0.92 ? C.glint : C.wall);
						if (flare > 0) {
							p.alpha(flare * (0.25 + g * 0.35));
							p.cell(o.x + x, o.y + y, C.glint);
						}
					} else {
						p.alpha(wave);
						p.cell(o.x + x, o.y + y, C.floor);
					}
					if (fresh && wave > 0 && wave < 1) {
						p.alpha((1 - wave) * 0.8);
						p.cell(o.x + x, o.y + y, C.ice);
					}
				}
				p.alpha(1);
			}
		}
		if (mine) return paintMine(p);
		// Part 1: the trails of earlier searches, then the search at work.
		for (const k of world.trails) {
			const [r, xy] = k.split(':');
			const [x, y] = xy.split(',').map(Number);
			const b = tb(Number(r), [x, y]);
			p.alpha(0.3);
			p.cell(b.x, b.y, C.deep);
		}
		const s = world.search;
		if (s) {
			const fresh = before.search && before.search.robot && s.robot && same(before.search.robot, s.robot) ? before.search.rings.length : 0;
			s.rings.forEach((ring, d) => {
				const newest = d >= fresh && forward;
				for (const q of ring) {
					const b = tb(s.region, q);
					if (newest) {
						p.alpha(1);
						p.cell(b.x, b.y, C.mid);
						p.alpha(Math.min(1, strike));
						p.cell(b.x, b.y, C.cool);
					} else {
						p.alpha(d === s.rings.length - 1 ? 0.9 : 0.6);
						p.cell(b.x, b.y, C.mid);
					}
				}
			});
			for (const q of s.queued) {
				const b = tb(s.region, q);
				p.alpha(0.3);
				p.cell(b.x, b.y, C.cool);
			}
		}
		// Part 2: the heat each tile holds, then the crack running out from the hatch at work.
		for (const [k, d] of world.heat) {
			const [r, xy] = k.split(':');
			const [x, y] = xy.split(',').map(Number);
			const b = tb(Number(r), [x, y]);
			const share = d / heatMax;
			const tone = share < 0.34 ? C.ice : share < 0.67 ? C.mid : C.cool;
			const landing = ev === 'merge' && step?.data.point && same(step.data.point as XY, [x, y]) && Number(r) === world.active ? easeOut(t) : 1;
			p.alpha((0.85 - share * 0.5) * landing);
			p.cell(b.x, b.y, tone);
		}
		const f = world.flood;
		if (f && f.rings.length) {
			const reach = ev === 'crack' && step?.data.region === f.region ? t * f.rings.length : f.rings.length;
			f.rings.forEach((ring, d) => {
				if (d > reach) return;
				const front = reach - d < 1.2 && ev === 'crack';
				for (const q of ring) {
					if (world.heat.has(tileKey(f.region, q))) continue;
					const b = tb(f.region, q);
					p.alpha(front ? 0.9 : 0.4);
					p.cell(b.x, b.y, front ? C.ice : C.cool);
				}
			});
		}
		p.alpha(1);
	}

	/** How warm a hidden pane's heat stands once `n` of its hatches have merged their distances in. */
	const heatOf = (n: number) => (n > 0 ? Math.min(0.42, 0.1 + 0.08 * n) : 0);
	const FLOOD = new Set(['hatch', 'crack', 'merged', 'heat']);

	/**
	 * The developer's input: a search glows over its pane; each hatch's crack sweeps out over the pane
	 * from its middle (where the hatch is stays hidden) and settles into heat that deepens hatch by hatch;
	 * a broadcast home flares it.
	 */
	function paintMine(p: CellPainter) {
		// The heat of every finished map stays under the ice through part 2's search.
		if (world.part === 2)
			for (const r of regions) {
				if (world.mapped[r.id] === null || (r.id === world.active && FLOOD.has(ev))) continue;
				fillPane(p, r.id, 0.14, C.mid);
			}
		const r = regions[world.active];
		if (!r || !step) return;
		const now = world.floodDone[r.id] ?? 0;
		const was = before.part === world.part ? (before.floodDone[r.id] ?? 0) : 0;
		if (ev === 'probe') fillPane(p, r.id, 0.45 * (1 - Math.abs(1 - 2 * t)), C.cool);
		// `findAll` reading the pane for robots (line 25): a warm band runs down it row by row, as the
		// code reads it, and leaves the rows it read faintly warm. No robot's place shows.
		if (ev === 'robots' && forward) scan(p, r.id, t);
		if (ev === 'hatch') {
			fillPane(p, r.id, heatOf(now), C.mid);
			fillPane(p, r.id, 0.22 * Math.sin(Math.PI * t), C.hot);
			// A hatch found: a beacon rings out from the pane's middle, twice over the hold (where the
			// hatch really is stays hidden, as with the crack).
			if (forward) for (const k of [t * 1.6, t * 1.6 - 0.6]) beacon(p, r.id, k);
		}
		if (ev === 'crack') {
			fillPane(p, r.id, heatOf(now), C.mid);
			sweep(p, r.id, t * 1.25);
		}
		if (ev === 'merged') {
			fillPane(p, r.id, heatOf(was) + (heatOf(now) - heatOf(was)) * easeOut(t), C.mid);
			fillPane(p, r.id, 0.24 * (1 - easeOut(t)), C.cool);
		}
		if (ev === 'heat') fillPane(p, r.id, heatOf(now) + 0.16 * Math.sin(Math.PI * t), C.mid);
		if (ev === 'stop') fillPane(p, r.id, 0.5 * flare, C.hot);
		p.alpha(1);
	}

	/** One pane washed in a tone, the frost's grain showing through. */
	function fillPane(p: CellPainter, id: number, k: number, tone: string) {
		const r = regions[id];
		if (!r || k <= 0) return;
		const o = at(id);
		for (let y = 0; y < r.h; y++)
			for (let x = 0; x < r.w; x++) {
				p.alpha(k * (0.6 + hash(x, y) * 0.4));
				p.cell(o.x + x, o.y + y, tone);
			}
	}

	/** A reading band `k` (0 to 1) of the way down a pane: bright on the row read, the rows above it warm and settling. */
	function scan(p: CellPainter, id: number, k: number) {
		const r = regions[id];
		if (!r) return;
		const o = at(id);
		const row = easeInOut(k) * (r.h + 2) - 1;
		// The band brightens in as it starts and fades as it ends, so it never stands full strength on
		// the pane's top or bottom edge (a glow cut off by a straight line).
		const band = Math.max(0, Math.min(1, row / 3, (r.h - 1 - row) / 3));
		for (let y = 0; y < r.h; y++) {
			const d = row - y;
			if (d < -1) continue;
			const a = d < 1 ? (0.5 * (1 - Math.abs(d)) + 0.1) * band + 0.04 : 0.12 * Math.max(0.4, 1 - d / r.h);
			for (let x = 0; x < r.w; x++) {
				p.alpha(a * (0.7 + hash(x, y) * 0.3));
				p.cell(o.x + x, o.y + y, d < 1 ? C.warm : C.hot);
			}
		}
	}

	/** A square ring of warm light `k` (0 to 1) of the way out from a pane's middle to its edge, fading as it goes. */
	function beacon(p: CellPainter, id: number, k: number) {
		const r = regions[id];
		if (!r || k <= 0 || k >= 1) return;
		const o = at(id);
		const cx = (r.w - 1) / 2;
		const cy = (r.h - 1) / 2;
		const reach = easeOut(k) * Math.max(cx, cy) + 0.5;
		for (let y = 0; y < r.h; y++)
			for (let x = 0; x < r.w; x++) {
				// Square rings, stretched to the pane's shape, so the light reaches every edge together.
				const d = Math.max((Math.abs(x - cx) / Math.max(cx, 1)) * Math.max(cx, cy), (Math.abs(y - cy) / Math.max(cy, 1)) * Math.max(cx, cy));
				const off = Math.abs(d - reach);
				if (off > 1.2) continue;
				p.alpha((1 - off / 1.2) * 0.6 * (1 - k));
				p.cell(o.x + x, o.y + y, C.warm);
			}
	}

	/** A crack of light running out from a pane's middle to its edges: lit behind its front, bright on it. */
	function sweep(p: CellPainter, id: number, front: number) {
		const r = regions[id];
		if (!r) return;
		const o = at(id);
		for (let y = 0; y < r.h; y++)
			for (let x = 0; x < r.w; x++) {
				const d = Math.max(Math.abs(x + 0.5 - r.w / 2) / (r.w / 2), Math.abs(y + 0.5 - r.h / 2) / (r.h / 2)) * 0.85 + hash(x, y) * 0.15;
				if (d > front) continue;
				const edge = front - d < 0.18;
				p.alpha(edge ? 0.5 : 0.22);
				p.cell(o.x + x, o.y + y, edge ? C.ice : C.cool);
			}
	}

	/** How far a row of a region has been stamped by part 1's parse: robots and hatches unfold with their row. */
	function rowShown(region: number, y: number): number {
		if (world.part !== 1 || step?.line !== 23) return 1;
		const stamped = world.stamped[region] ?? 0;
		const was = before.part === 1 ? (before.stamped[region] ?? 0) : 0;
		if (y < was) return 1;
		if (y < stamped) return easeOut(t);
		return 0;
	}

	const DIRS: Record<string, XY> = { Up: [0, -1], Right: [1, 0], Down: [0, 1], Left: [-1, 0] };
	const ARROW: Record<string, string> = { Up: '↑', Right: '→', Down: '↓', Left: '←' };

	/** The robots to draw: where each stands, where it came from this step, and whether it bumps a wall. */
	const robots = $derived.by(() => {
		const out: { region: number; i: number; n: number; at: XY; from: XY | null; bump: XY | null; lit: boolean }[] = [];
		if (mine) return out;
		const dir = typeof step?.data.direction === 'string' ? DIRS[step.data.direction] : null;
		for (const r of regions) {
			const now = world.part === 2 && world.shown[r.id] ? world.shown[r.id] : world.robots[r.id];
			const prev = before.part === world.part && (world.part === 2 ? before.shown[r.id] : before.robots[r.id]);
			// The model keeps each robot at its place in the list (`align`), so robot `i` glides from where robot `i` stood.
			const from = now.map((_, i) => (prev && prev.length === now.length ? prev[i] : null));
			const herding = ev === 'herd' && r.id === world.active && Array.isArray(step?.data.from);
			const was = herding ? (step!.data.from as XY[]) : null;
			now.forEach((q, i) => {
				const stayed = was && was.some((w) => same(w, q));
				const searching = world.search && world.search.region === r.id && world.search.robot && same(world.search.robot, q);
				out.push({ region: r.id, i, n: now.length, at: q, from: from[i] && !same(from[i]!, q) ? from[i] : null, bump: stayed && dir ? dir : null, lit: !!searching });
			});
		}
		return out;
	});

	/** How far a bump leans into the wall, in tiles, at its deepest: past real, so it reads when small. */
	const LEAN = 0.42;

	/** A robot's place in cells now: gliding in from where it was, or leaning into a wall and back. */
	function place(r: { region: number; at: XY; from: XY | null; bump: XY | null }) {
		const a = tb(r.region, r.at);
		if (r.from) {
			const f = tb(r.region, r.from);
			const k = easeInOut(t);
			return { x: f.x + (a.x - f.x) * k, y: f.y + (a.y - f.y) * k, squash: 0 };
		}
		if (r.bump) {
			const k = Math.sin(Math.PI * Math.min(1, t * 1.4)) * LEAN;
			return { x: a.x + r.bump[0] * k, y: a.y + r.bump[1] * k, squash: k };
		}
		return { x: a.x, y: a.y, squash: 0 };
	}

	/**
	 * A robot's flash this step: the robots of a region blink in reading order as `findAll` lists them
	 * (line 25), and gather into the start state together (line 53).
	 */
	function blink(r: { region: number; i: number; n: number }): number {
		if (!step || r.region !== world.active || !forward) return 0;
		if (ev === 'robots') return Math.sin(Math.PI * wave(t, r.i, r.n, { flight: 0.45 }));
		return 0;
	}
	/**
	 * How far a robot's ping has spread this step (0 when none), as line 25 finds the robots: in part 2
	 * that line opens the search chapter and holds while the ledger enters, so each robot's ring takes
	 * its own share of the whole hold instead of one quick blink.
	 */
	function ping(r: { region: number; i: number; n: number }): number {
		if (!step || ev !== 'robots' || world.part !== 2 || r.region !== world.active || !forward) return 0;
		const k = wave(t, r.i, r.n, { flight: 0.45, gap: 1 });
		return k > 0 && k < 1 ? easeOut(k) : 0;
	}

	const hatches = $derived(mine ? [] : regions.flatMap((r) => hatchesOf(r).map((h) => ({ region: r.id, at: h }))));
	function hatchLit(h: { region: number; at: XY }) {
		if (world.home.has(h.region)) return 1;
		if (world.lit.has(tileKey(h.region, h.at)) && world.part === 2 && step && [41, 42, 43].includes(step.line) && world.flood?.shelter && same(world.flood.shelter, h.at)) return 0.7;
		const shown = world.part === 2 ? world.shown[h.region] : [];
		if (shown?.some((q) => same(q, h.at))) return 0.8;
		if (world.search?.stoppedAt && world.search.region === h.region && same(world.search.stoppedAt, h.at)) return 1;
		return 0;
	}

	/** The radio's first broadcast tried in full: the command, each robot's aim, and where it was put. */
	const trial = $derived(world.trial);
	const beam = $derived(ev === 'beam' && world.beams.length ? world.beams[world.beams.length - 1] : null);
	const ghosts = $derived(world.ghosts);
	const radio = $derived.by(() => {
		if (mine || !step) return null;
		const d = trial?.direction ?? (ev === 'herd' ? String(step.data.direction ?? '') : '');
		if (!d) return null;
		return `${ARROW[d] ?? ''} ${d}`;
	});
	/** `changed` as a lamp on the radio: off until a robot moves (line 84), lighting up and dimming as a glow does. */
	const lamp = $derived.by(() => {
		if (!trial) return null;
		const on = trial.changed;
		const was = before.trial && before.trial.direction === trial.direction ? before.trial.changed : false;
		if (on === was) return on ? 1 : 0;
		return on ? glowLevel(t) : 1 - easeOut(t);
	});
	const camera = $derived(glide.value);
	/** The ping ring's line in tiles: a tenth of one, and never under 2 px on screen (a phone's tiles are small). */
	const pingStroke = $derived(Math.max(0.1, 2 / Math.max(1, cellPx * camera.zoom)));

	/** The start state on line 53: a dashed box closes in on each robot, gathering them into one state. */
	const gather = $derived(ev === 'start' && forward ? easeInOut(t) : null);

	/**
	 * The distances the crack leaves floating over the ice, until each tile's merge sinks its number in:
	 * they float up as the crack passes, and the tile merging now sinks as it turns to heat.
	 */
	const floating = $derived.by(() => {
		const f = world.flood;
		if (mine || !f || !f.rings.length) return [];
		const reach = ev === 'crack' && step?.data.region === f.region ? t * f.rings.length : f.rings.length;
		const sinking = ev === 'merge' && Array.isArray(step?.data.point) ? (step.data.point as XY) : null;
		const out: { key: string; at: { x: number; y: number }; d: number; k: number }[] = [];
		f.rings.forEach((ring, d) => {
			if (d > reach) return;
			for (const q of ring) {
				const sinks = sinking && same(sinking, q);
				if (world.heat.has(tileKey(f.region, q)) && !sinks) continue;
				const rise = ev === 'crack' ? Math.min(1, (reach - d) * 1.5) : 1;
				out.push({ key: tileKey(f.region, q), at: tb(f.region, q), d, k: sinks ? 1 - easeOut(t) : rise });
			}
		});
		return out;
	});

	/** On the developer's input, the flood's count for the pane at work: hatches flooded and the tiles they reached. */
	const reach = $derived.by(() => {
		if (!mine || world.part !== 2) return null;
		const r = world.active;
		if (!(world.floods[r] > 0)) return null;
		return { region: r, hatch: world.floods[r], tiles: world.mapped[r] ?? world.reached[r] ?? 0, mapped: world.mapped[r] !== null };
	});
</script>

<div class="lake" style:transform={off.transform} style:filter={off.filter} style:opacity={off.fade}>
	<ActorTitle name="lake" type="List<Grid<Spot>>" note={regions.length > 1 ? `${regions.length} regions` : undefined} />
	<div class="body" style:top="{box.body.y}px" style:height="{box.body.h}px">
		<div class="board" class:zoomed={camera.zoom > 1} style:width="{field.w * cellPx}px" style:height="{field.h * cellPx}px" style:--fl="{fade[0].value}px" style:--fr="{fade[1].value}px" style:--ft="{fade[2].value}px" style:--fb="{fade[3].value}px">
		<!-- Grid2D draws whole px per tile; the rest of the room is made up by a scale, so a lake of
		     1.8 px tiles fills its box instead of drawing at 1 px (and leaning in at half the size). -->
		<div class="fit" style:width="{field.w * base}px" style:height="{field.h * base}px" style:transform="scale({cellPx / base})">
		<Grid2D bounds={{ minX: 0, minY: 0, maxX: field.w - 1, maxY: field.h - 1 }} maxCell={40} glow {camera} {paint} overlay={sizes} label="The frozen lake: each region a maze of crystal under the ice">
			{#each world.beams as b, i (i)}
				{@const pts = b.path.map((q) => tb(b.region, q))}
				{#if b === beam}
					<Path points={pts} progress={easeInOut(t)} tone="warm" width={0.22} />
				{:else}
					<g opacity="0.35"><Path points={pts} tone="warm" width={0.14} head={false} /></g>
				{/if}
			{/each}
			{#each hatches as h (`${h.region}:${h.at}`)}
				{@const b = tb(h.region, h.at)}
				{@const lit = hatchLit(h)}
				<rect class="hatch" x={b.x + 0.12} y={b.y + 0.12} width="0.76" height="0.76" opacity={rowShown(h.region, h.at[1])} style:fill-opacity={lit * (world.home.has(h.region) && flare ? 0.6 + 0.4 * flare : 0.85)} />
			{/each}
			{#each world.tried as state, s (s)}
				{#each state as q, i (i)}
					{@const b = tb(0, q)}
					<rect class="ghost" x={b.x + 0.28} y={b.y + 0.28} width="0.44" height="0.44" opacity="0.45" />
				{/each}
			{/each}
			{#each ghosts as g, gi (`${g.region}:${g.popped}`)}
				{@const newest = gi === ghosts.length - 1}
				{#each g.states as state, si (si)}
					{#each state as q, i (i)}
						{@const b = tb(g.region, q)}
						<rect class="ghost" x={b.x + 0.25} y={b.y + 0.25} width="0.5" height="0.5" opacity={newest ? (0.25 + 0.55 * ((si + 1) / g.states.length)) * (forward ? easeOut(t) : 1) : 0.12 + 0.12 * gi} />
					{/each}
				{/each}
			{/each}
			{#if trial}
				{#each trial.start as q, i (i)}
					{@const b = tb(0, q)}
					{@const put = trial.placed[i]}
					{#if trial.robot === i && trial.nextSpot && (ev === 'aim' || ev === 'check')}
						{@const n = tb(0, trial.nextSpot)}
						<line class="aim" x1={b.x + 0.5} y1={b.y + 0.5} x2={b.x + 0.5 + (n.x - b.x) * (ev === 'aim' ? easeOut(t) : 1) * 0.8} y2={b.y + 0.5 + (n.y - b.y) * (ev === 'aim' ? easeOut(t) : 1) * 0.8} />
					{/if}
					{#if trial.outlined}
						<!-- `newRobots` as an empty outline per robot; the loop fills each one where it puts that robot. -->
						{@const p = tb(0, put ?? q)}
						{@const k = ev === 'glide' && trial.robot === i ? easeInOut(t) : 1}
						{@const grow = ev === 'outline' && step?.line === 70 && forward ? easeOut(t) : 1}
						{@const gone = trial.ended === 86 ? easeOut(t) : 0}
						{@const s = 0.64 * grow * (1 - gone)}
						<rect class="outline" class:filled={put !== null} class:left={trial.ended === 87} x={b.x + (p.x - b.x) * k + 0.5 - s / 2} y={b.y + (p.y - b.y) * k + 0.5 - s / 2} width={s} height={s} />
					{/if}
				{/each}
			{/if}
			{#each robots as r, i (i)}
				{@const q = place(r)}
				{@const bumping = trial && trial.robot >= 0 && ev === 'bump' && same(trial.start[trial.robot], r.at)}
				{@const lean = bumping && trial?.nextSpot ? Math.sin(Math.PI * t) * LEAN : 0}
				{@const dx = bumping && trial?.nextSpot ? (trial.nextSpot[0] - r.at[0]) * lean : 0}
				{@const dy = bumping && trial?.nextSpot ? (trial.nextSpot[1] - r.at[1]) * lean : 0}
				{@const hit = Math.min(1, (q.squash + lean) / LEAN)}
				{@const unfold = rowShown(r.region, r.at[1])}
				{@const flash = blink(r)}
				<g class="robot" class:lit={r.lit} transform="translate({q.x + dx + 0.5} {q.y + dy + 0.5}) scale({(1 - (q.squash + lean) * 0.5) * unfold} {(1 + (q.squash + lean) * 0.3) * unfold})">
					<rect class="body" x="-0.34" y="-0.3" width="0.68" height="0.6" />
					<!-- The bump's rose rises and fades with the lean, as a glow does, never in one frame. -->
					{#if hit > 0}<rect class="flush" x="-0.34" y="-0.3" width="0.68" height="0.6" opacity={hit} />{/if}
					{#if flash > 0}<rect class="flash" x="-0.34" y="-0.3" width="0.68" height="0.6" opacity={flash * 0.85} />{/if}
					<rect class="eye" x="-0.2" y="-0.12" width="0.12" height="0.12" />
					<rect class="eye" x="0.08" y="-0.12" width="0.12" height="0.12" />
					<rect class="tread" x="-0.38" y="0.26" width="0.76" height="0.1" />
				</g>
				{#if ping(r) > 0}
					<!-- `findAll` finding each robot: a ring pings out from it, one robot after another in reading order. -->
					{@const k = ping(r)}
					{@const s = 0.9 + k * 1.6}
					<rect class="ping" x={q.x + 0.5 - s / 2} y={q.y + 0.5 - s / 2} width={s} height={s} opacity={Math.sin(Math.PI * k) * 0.9} style:stroke-width={pingStroke} />
				{/if}
				{#if gather !== null && r.region === world.active}
					{@const s = 0.82 + (1 - gather) * 1.4}
					<rect class="gather" x={q.x + 0.5 - s / 2} y={q.y + 0.5 - s / 2} width={s} height={s} opacity={Math.min(1, gather * 2.5) * (1 - gather * 0.4)} />
				{/if}
			{/each}
		</Grid2D>
		</div>
		</div>
		{#snippet sizes({ cellBox, scale: zoomed }: { cellBox: (p: { x: number; y: number }) => string; scale: number })}
			<!-- The text keeps its px size through Grid2D's own scale and the board's fit scale both. -->
			{@const scale = (zoomed * cellPx) / base}
			{#each floating as n (n.key)}
				<span class="cellbox" style={cellBox(n.at)}>
					<span class="num" style:font-size="{11 / scale}px" style:opacity={n.k} style:transform="translateY({(1 - n.k) * 30}%)">{n.d}</span>
				</span>
			{/each}
			{#if mine}{#each regions as r (r.id)}
				<span class="cellbox" style={cellBox({ x: at(r.id).x + Math.floor(r.w / 2), y: at(r.id).y + Math.floor(r.h / 2) })}>
					<span class="label" style:opacity={leaning && r.id !== world.active ? 0 : 1}>
						<span class="size" class:active={r.id === world.active} style:font-size="{15 / scale}px">{r.w}×{r.h}</span>
						{#if reach && reach.region === r.id}
							<span class="reach" style:font-size="{13 / scale}px" title={reach.mapped ? 'stepsToShelter.size' : 'tiles the hatches’ searches reached'}>
								{#if !reach.mapped}<span class="dim">hatch</span> <Counter value={reach.hatch} size={13 / scale} tone="warm" />{/if}
								<Counter value={reach.tiles} size={13 / scale} tone="ice" /> <span class="dim">{reach.mapped ? 'mapped' : 'tiles'}</span>
							</span>
						{/if}
					</span>
				</span>
			{/each}{/if}
		{/snippet}
		{#if radio}
			<Tag x={view.size.w / 2} y={14} within={{ w: view.size.w, h: box.body.h }} tone="var(--warm-a)" size={14} glow={1 + 0.5 * glowLevel(Math.min(1, t * 2)) * (ev === 'radio' || ev === 'herd' ? 1 : 0)}
				>{radio}{#if lamp !== null}<span class="lamp" style:--k={lamp} title="changed">&nbsp;changed</span>{/if}</Tag
			>
		{/if}
	</div>
</div>

<style>
	.lake {
		position: absolute;
		inset: 0;
		transform-origin: 50% 55%;
	}
	.body {
		position: absolute;
		left: 0;
		right: 0;
		display: grid;
		place-items: center;
	}
	/*
	 * A block, not a grid: as a grid item the board's Grid2D could not shrink below the width it last
	 * drew at (an item's min-width is its content's), so a lake whose box shrinks kept its old size and
	 * spilled out of its box.
	 */
	.board {
		position: relative;
		display: block;
	}
	/*
	 * The open ice margin while leaned in (`--fl`, `--fr`, `--ft`, `--fb`). Only while zoomed, when
	 * Grid2D clips its window to this box anyway, so the mask never cuts a glow past the board at rest.
	 */
	.board.zoomed {
		mask-image:
			linear-gradient(to right, transparent, #000 var(--fl), #000 calc(100% - var(--fr)), transparent),
			linear-gradient(to bottom, transparent, #000 var(--ft), #000 calc(100% - var(--fb)), transparent);
		mask-composite: intersect;
	}
	.fit {
		transform-origin: 0 0;
	}
	.hatch {
		fill: var(--warm-b);
		stroke: var(--warm-a);
		stroke-width: 0.08;
		shape-rendering: crispEdges;
	}
	.ghost {
		fill: var(--cool-c);
		shape-rendering: crispEdges;
	}
	.outline {
		fill: none;
		stroke: var(--warm-a);
		stroke-width: 0.08;
		stroke-dasharray: 0.16 0.08;
		shape-rendering: crispEdges;
	}
	.outline.filled {
		stroke-dasharray: none;
	}
	.outline.left {
		stroke: var(--cool-c);
	}
	.gather {
		fill: none;
		stroke: var(--warm-a);
		stroke-width: 0.07;
		stroke-dasharray: 0.16 0.08;
		shape-rendering: crispEdges;
	}
	/* A ring of light: it glows in its own warm, so its light fades off instead of stopping at its straight sides. */
	.ping {
		fill: none;
		stroke: var(--warm-a);
		shape-rendering: crispEdges;
		filter: drop-shadow(0 0 2px color-mix(in srgb, var(--warm-a) 60%, transparent)) drop-shadow(0 0 6px color-mix(in srgb, var(--warm-a) 45%, transparent));
	}
	.aim {
		stroke: var(--warm-a);
		stroke-width: 0.1;
		stroke-linecap: square;
	}
	.robot .body {
		fill: var(--warm-a);
	}
	.robot .flush {
		fill: var(--red-b);
	}
	.robot .flash {
		fill: var(--warm-b);
	}
	.robot .eye {
		fill: var(--bg);
	}
	.robot .tread {
		fill: var(--warm-b);
	}
	.robot.lit .body {
		fill: var(--warm-b);
	}
	.robot rect {
		shape-rendering: crispEdges;
	}
	.cellbox {
		display: grid;
		place-items: center;
		overflow: visible;
	}
	.num {
		font-family: var(--pixel);
		line-height: 1;
		color: var(--cool-b);
	}
	.label {
		display: grid;
		justify-items: center;
		gap: 0.2em;
		transition: opacity 300ms var(--ease-out);
	}
	.size,
	.reach {
		font-family: var(--pixel);
		line-height: 1;
		white-space: nowrap;
		color: var(--dim);
		background: color-mix(in srgb, var(--bg) 70%, transparent);
		padding: 0 0.3em;
	}
	.reach {
		display: inline-flex;
		align-items: center;
		gap: 0.3em;
		color: var(--text);
	}
	.reach .dim {
		color: var(--dim);
	}
	.size.active {
		color: var(--text);
	}
	/* `changed` on the radio: dim while false, lit warm while true, stepping between as a glow. */
	.lamp {
		color: color-mix(in srgb, var(--warm-a) calc(var(--k) * 100%), var(--dim));
	}
	@media (prefers-reduced-motion: reduce) {
		.label {
			transition: none;
		}
	}
</style>

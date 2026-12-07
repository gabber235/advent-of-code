<script lang="ts">
	import { Crossing, Dot, Line, Plane, arc, easeIn, easeInOut, easeOut, glowLevel, lerp, shutOff, within } from '#lib/replay/index.js';
	import { wave, type ActorView } from '#lib/replay/stage/index.js';
	import { chainLayout, flies } from './chain';
	import { fieldBox, knotAt, knotOrder, labelTry, mixBox, placeLabels, union, viewAround, webOf, type Box, type Offset } from './field';
	import Icon from './Icon.svelte';
	import { world, type Key, type Pin, type XY } from './model';

	/**
	 * The grey ash field at the foot of the volcano, in the note's own coordinates (cells of a 100 by 100
	 * grid on the developer's input), its view fixed for each part to every spot the part places.
	 *
	 * Part 1: as each call of `position` returns, its spot lands. A coordinate drives in a stake; a step
	 * from another spot shoots an `ice` arrow out of that spot; a midpoint pulls a `violet` string
	 * between its two spots (tied to the first as it returns, pulled across to the second) and drops a
	 * bead halfway along it. The returning call's tag flies down from the chain onto its pin as its
	 * label. Once the shovel's pin lands, the rocks over it roll aside.
	 *
	 * Part 2: part 1's pins stay as ghosts. Each clue's names drop into a slack web beside the field as
	 * knots, and its two equations tie a strand between them, dashed while only `_x` is written: a stake
	 * mark for a coordinate, a rod for a step, a string with the knot hanging in its middle for a
	 * midpoint. `solver.check()` pulls the web tight: every knot the clues fix glides out onto its place,
	 * the free ones stay slack, and two guides drop at `px` and `py` until the X strikes where they cross.
	 */
	let { view }: { view: ActorView } = $props();

	const index = $derived(view.now.index);
	const prevIndex = $derived(view.prev.index);
	const kf = $derived(world(view.steps));
	const w = $derived(kf.at(index));
	const was = $derived(kf.at(prevIndex));
	const step = $derived(view.steps[index]);
	const line = $derived(step?.line ?? 0);
	/** Moving forward into this step: one step, or a merged beat of several, which plays their changes together. */
	const stepping = $derived(prevIndex < index && view.t < 1);
	const t = $derived(stepping ? view.t : 1);
	const part = $derived(view.now.part ?? 1);

	// The view: part 1's box, then part 2's with the web beside it. On the developer's input the field
	// lives through both parts, so the view widens once, over part 2's first step.
	const aspect = $derived(view.size.w / Math.max(1, view.size.h));
	const box1 = $derived(fieldBox(view.steps, 1));
	const box2 = $derived(fieldBox(view.steps, 2));
	const web = $derived(webOf(box2, aspect));
	const v1 = $derived(viewAround(box1, aspect));
	const v2 = $derived(viewAround(union(box2, { x: web.cx - web.r, y: web.cy - web.r, w: 2 * web.r, h: 2 * web.r }), aspect, 0.06));
	const firstOf2 = $derived(view.steps.findIndex((s) => s.part === 2));
	const hadPart1 = $derived(view.steps.some((s) => s.part === 1));
	const opening2 = $derived(index === firstOf2 && stepping && hadPart1);
	const vb = $derived(part === 1 ? v1 : opening2 ? mixBox(v1, v2, easeInOut(within(view.t, 0, 0.8))) : v2);
	/** The plane's own unit (its `Dot` and `Line` marks are sized in it). */
	const u = $derived(Math.max(vb.w, vb.h) / 64);
	const scale = $derived(view.size.w / Math.max(1e-9, vb.w));
	/** A pin's size (in the plane's unit, for its `Dot`), a web knot's (smaller among the developer's hundreds), and a label's type, never under 14 px on screen. */
	const PIN = 1.6;
	const pin = $derived(u * PIN);
	const knot = $derived(view.mine ? u * 0.6 : u * 1.3);
	const fs = $derived(Math.max(2.8 * u, 14 / scale));
	/** The room kept between a spot and its label. */
	const gap = $derived(pin * 0.5 + fs * 0.25);
	/**
	 * The same sizes on the layout the actor is headed for (`view.rect`): label places are chosen there, so
	 * while the field glides to a new slot its labels keep their places instead of hopping as the view's
	 * shape passes through other choices.
	 */
	const geoOf = (rect: { w: number; h: number }) => {
		const a = rect.w / Math.max(1, rect.h);
		const wb = webOf(box2, a);
		const box = part === 1 ? viewAround(box1, a) : viewAround(union(box2, { x: wb.cx - wb.r, y: wb.cy - wb.r, w: 2 * wb.r, h: 2 * wb.r }), a, 0.06);
		const du = Math.max(box.w, box.h) / 64;
		const dfs = Math.max(2.8 * du, 14 / (rect.w / Math.max(1e-9, box.w)));
		return { web: wb, vb: box, u: du, pin: du * PIN, knot: view.mine ? du * 0.6 : du * 1.3, fs: dfs, gap: du * PIN * 0.5 + dfs * 0.25 };
	};
	type Geo = ReturnType<typeof geoOf>;
	/** The layout headed for, and the one the field glides from this step (the same when its box stays). */
	const dest = $derived(geoOf(view.rect));
	const from = $derived(view.glide ? geoOf(view.glide.from) : dest);
	const glideK = $derived(view.glide?.k ?? 1);
	const toPx = (p: XY) => ({ x: (p[0] - vb.x) * scale, y: (p[1] - vb.y) * scale });
	const pt = (p: XY) => ({ x: p[0], y: p[1] });

	const rects = (pts: readonly XY[], s: number) => sized(pts.map((p) => [p, s] as const));
	/** Squares, each of its own size (a knot growing in as it drops), in one path. */
	const sized = (list: readonly (readonly [XY, number])[]) =>
		list
			.filter(([, s]) => s > 0)
			.map(([[x, y], s]) => `M${x - s / 2} ${y - s / 2}h${s}v${s}h${-s}z`)
			.join('');
	const segs = (list: readonly (readonly [XY, XY])[]) => list.map(([a, b]) => `M${a[0]} ${a[1]}L${b[0]} ${b[1]}`).join('');
	const toward = (a: XY, b: XY, k: number): XY => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
	const mid = (a: XY, b: XY): XY => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

	// ---- Part 1 ----

	const shovelKey = $derived((view.steps.find((s) => s.part === 1 && s.line === 82 && !('found' in (s.data ?? {})))?.data?.spot as Key | undefined) ?? null);
	const pins = $derived([...w.pins.values()]);
	/** The pins that land in this move (one, or several in a merged beat, one after another), with each one's own time. */
	const landings = $derived.by(() => {
		if (part !== 1 || !stepping) return [];
		const list = pins.filter((p) => p.step > prevIndex && p.step <= index).sort((a, b) => a.step - b.step);
		return list.map((p, j) => ({ p, t: list.length > 1 ? wave(t, j, list.length, { flight: 0.6 }) : t }));
	});
	const landingSet = $derived(new Set(landings.map((l) => l.p)));
	const settled = $derived(pins.filter((p) => !landingSet.has(p)));
	const ghosts = $derived(part === 2);
	/** Part 1's pins dim to ghosts over part 2's first step (only the developer's input has both parts). */
	const ghostK = $derived(!ghosts ? 0 : opening2 ? easeInOut(within(view.t, 0, 0.6)) : 1);
	const STAKE = 1.6;
	const arrowSegs = (list: readonly Pin[]) => list.filter((p) => p.how === 'from' && p.from).map((p) => [p.from!, p.at] as const);
	const stringSegs = (list: readonly Pin[]) => list.filter((p) => p.how === 'between' && p.a && p.b).map((p) => [p.a!, p.b!] as const);
	const stakeSegs = (list: readonly Pin[]) => list.filter((p) => p.how === 'at').map((p) => [[p.at[0], p.at[1] - STAKE * u] as XY, p.at] as const);
	const arrows = $derived(segs(arrowSegs(settled)));
	const strings = $derived(segs(stringSegs(settled)));
	const stakes = $derived(segs(stakeSegs(settled)));
	/**
	 * An arrow's head: a filled wedge pointing along `from` to `to`, its tip just short of the pin it
	 * lands on, so an arrow paced out from a known spot reads as a direction, not a string.
	 */
	function head(from: XY, to: XY, back = pin * 0.55): string {
		const dx = to[0] - from[0];
		const dy = to[1] - from[1];
		const len = Math.hypot(dx, dy);
		if (len < 1e-9) return '';
		const [ux, uy] = [dx / len, dy / len];
		const s = Math.min(1.5 * u, len * 0.45);
		const tip: XY = [to[0] - ux * back, to[1] - uy * back];
		const base: XY = [tip[0] - ux * s, tip[1] - uy * s];
		const wx = -uy * s * 0.55;
		const wy = ux * s * 0.55;
		return `M${tip[0]} ${tip[1]}L${base[0] + wx} ${base[1] + wy}L${base[0] - wx} ${base[1] - wy}Z`;
	}
	const heads = $derived(arrowSegs(settled).map(([a, b]) => head(a, b)).join(''));

	// The call running now, and the strings of the calls still open on the chain.
	const top = $derived(w.chain.at(-1) ?? null);
	const open = $derived(part === 1 ? w.chain.filter((c) => c.a) : []);
	const tying = $derived(part === 1 && line === 73 && stepping);
	const pulling = $derived(part === 1 && line === 74 && stepping);

	/**
	 * The returning call's tag, flying from the chain onto its pin as its label (when one call returns in
	 * the move and it lasts long enough to see it fly; else the chain drops the tag off its cord). On the
	 * developer's input the tag carries its clue's kind, never a name, and lands on the pin.
	 */
	const flight = $derived.by(() => {
		const landing = landings.length === 1 ? landings[0].p : null;
		if (!landing || !flies(view)) return null;
		const chain = view.place('chain');
		const field = view.place('field');
		if (!chain || !field) return null;
		const lay = chainLayout({ w: chain.w, h: chain.h }, was.chain.length);
		const i = was.chain.length - 1;
		const from = { x: chain.x + lay.x(i) - field.x, y: chain.y + lay.y - field.y };
		const off = view.mine ? ([0, 0] as Offset) : offsetOf(pinPlaces, landing.key, landing.name ?? '');
		const p = toPx([landing.at[0] + off[0], landing.at[1] + off[1] - fs * 0.35]);
		const k = within(t, 0, 0.85);
		return { pin: landing, k, at: arc(from, p, easeInOut(k), 40), name: view.mine ? null : (landing.name ?? ''), kind: landing.how };
	});
	const labelShown = (p: Pin) => !flight || flight.pin !== p || flight.k >= 1;

	const found = $derived(part === 1 && w.found);
	const finding = $derived(found && line === 82 && stepping);
	const shovelPin = $derived(shovelKey !== null ? (w.pins.get(shovelKey) ?? null) : null);
	const ROCKS: readonly [number, number][] = [
		[-1, -0.4],
		[1.1, -0.2],
		[0.1, 0.9]
	];
	/** Where a rock rests once it has rolled aside from the shovel's pin at `s` (in unit `uu`, the plane's by default). */
	const rockRest = (s: XY, [dx, dy]: readonly [number, number], uu = u): XY => [s[0] + dx * uu * 3.2, s[1] + dy * uu * 2 + uu];
	const SHOVEL = ['..##..', '..##..', '..##..', '..##..', '..##..', '.####.', '######', '######', '.####.', '..##..'];
	/** The shovel stands beside its pin, to the right, its blade at the pin's height. */
	const shovelAt = (s: XY, uu = u): XY => [s[0] + uu * 2.4, s[1] + uu * 1.2];
	const shovelPx = $derived(u * 0.32);
	const shovelBox = (s: XY, uu: number): Box => {
		const [x, y] = shovelAt(s, uu);
		const px = uu * 0.32;
		return { x: x - 3 * px, y: y - 10 * px, w: 6 * px, h: 10 * px };
	};
	const shovelPath = (x: number, y: number, s: number) =>
		SHOVEL.flatMap((r, j) => [...r].map((c, i) => (c === '#' ? `M${x + (i - 3) * s} ${y + (j - 10) * s}h${s}v${s}h${-s}z` : ''))).join('');

	/**
	 * Every pin's label place, from part 1's whole run (every pin, arrow, string and stake, the shovel and
	 * its rocks), so a label stands clear of each line from the step its pin lands and never hops when a
	 * later line is drawn.
	 */
	function pinPlacesOn(geo: Geo): Map<Key, number> {
		if (view.mine || part !== 1) return new Map<Key, number>();
		const last = view.steps.findLastIndex((s) => s.part === 1);
		if (last < 0) return new Map<Key, number>();
		const { u: du, pin: dp, fs: dfs, gap: dg } = geo;
		const all = [...kf.at(last).pins.values()];
		const boxes: Box[] = all.map((p) => ({ x: p.at[0] - dp / 2, y: p.at[1] - dp / 2, w: dp, h: dp }));
		const shovel = shovelKey !== null ? all.find((p) => p.key === shovelKey) : undefined;
		if (shovel) {
			boxes.push(shovelBox(shovel.at, du));
			for (const r of ROCKS) {
				const [x, y] = rockRest(shovel.at, r, du);
				boxes.push({ x: x - du * 0.6, y: y - du * 0.45, w: du * 1.2, h: du * 0.9 });
			}
		}
		const stakesAt = all.filter((p) => p.how === 'at').map((p) => [[p.at[0], p.at[1] - STAKE * du] as XY, p.at] as const);
		const lines = [...arrowSegs(all), ...stringSegs(all), ...stakesAt];
		return placeLabels(
			all.map((p) => ({ key: p.key, name: p.name ?? '', p: p.at })),
			{ segs: lines, boxes },
			dfs,
			dg
		);
	}
	const pinPlaces = $derived({ to: pinPlacesOn(dest), from: view.glide ? pinPlacesOn(from) : null });
	type Places = { to: Map<Key, number>; from: Map<Key, number> | null };
	/**
	 * Where a label stands from its spot on the layout shown: at the place chosen for it on the layout
	 * headed for, moving there from the place it had on the layout left behind as the field glides.
	 */
	const offsetOf = (places: Places, key: Key, name: string): Offset => {
		const to = labelTry(name, places.to.get(key) ?? 0, fs, gap);
		if (!places.from || glideK >= 1) return to;
		const was = labelTry(name, places.from.get(key) ?? 0, fs, gap);
		return [lerp(was[0], to[0], glideK), lerp(was[1], to[1], glideK)];
	};
	const labelAt = (p: Pin) => {
		const o = offsetOf(pinPlaces, p.key, p.name ?? '');
		return { x: p.at[0] + o[0], y: p.at[1] + o[1] };
	};

	// ---- Part 2 ----

	const order = $derived(knotOrder(view.steps));
	const total = $derived(order.size);
	const fixedRank = $derived(w.fixed ? new Map([...w.fixed.keys()].map((k, i) => [k, i])) : null);
	const solving = $derived(part === 2 && line === 121 && stepping);
	/** How far a fixed knot has glided from its home in the web to its place (0 to 1). */
	function glideOf(k: Key): number {
		if (!w.fixed?.has(k)) return 0;
		return solving ? easeInOut(wave(within(view.t, 0.05, 0.8), fixedRank!.get(k) ?? 0, fixedRank!.size, { flight: 0.35 })) : 1;
	}
	function knotPos(k: Key): XY {
		const home = knotAt(web, order.get(k) ?? 0, total);
		const target = w.fixed?.get(k);
		if (!target) return home;
		return toward(home, target, glideOf(k));
	}
	/** A knot dropping into the web on this step falls in from above and squashes a little as it lands. */
	const dropping = $derived(part === 2 && stepping ? w.knots.filter((k) => (w.knotStep.get(k) ?? -1) > prevIndex) : []);
	function drop(k: Key): number {
		const j = dropping.indexOf(k);
		if (j < 0) return 1;
		return wave(within(view.t, 0, 0.55), j, dropping.length, { flight: 0.5 });
	}
	const knotsAt = $derived(part === 2 ? w.knots.map((k) => ({ k, p: knotPos(k), d: drop(k) })) : []);
	const posOf = $derived(new Map(knotsAt.map((n) => [n.k, [n.p[0], n.p[1] - (1 - easeIn(n.d)) * 5 * u] as XY])));
	const holding = $derived(new Set(w.holding));
	const solved = $derived(w.fixed !== null);

	/** The strand the loop holds now (lit `warm`), in a world: the last one tied, while its clue's knots are held. */
	const warmOf = (x: typeof w) => {
		const s = x.strands.at(-1);
		const held = new Set(x.holding);
		return x.fixed === null && s && s.keys.length > 0 && s.keys.every((k) => held.has(k)) ? s : null;
	};
	const warmNow = $derived(part === 2 ? warmOf(w) : null);
	/** The strand lit a step before, fading back to `dim` as the loop moves on (a tone change fades, never pops). */
	const warmWas = $derived(part === 2 && stepping && was.part === 2 && warmOf(was) && warmOf(was)!.clue !== warmNow?.clue ? warmOf(was) : null);

	/**
	 * The strands, batched by look into a fixed set of paths (so none comes and goes as the looks in use
	 * change): every strand in `dim` (dashed while only `_x` is written, faint once the web is pulled
	 * tight and it still ties a free knot), the strands pulled tight again in their kind's tone over them,
	 * fading in as the solve pulls, and the clue held now in `warm`.
	 */
	const STYLES = ['dim', 'dim:dash', 'dim:solid', 'dim:slack', 'at', 'from', 'between', 'warm', 'warm:dash', 'warm:solid', 'warm:was', 'warm:was:dash'] as const;
	const strands = $derived.by(() => {
		const out: Record<string, (readonly [XY, XY])[]> = Object.fromEntries(STYLES.map((s) => [s, []]));
		if (part !== 2) return out;
		const newOnes = w.strands.filter((s) => s.step > prevIndex && s.step <= index && stepping);
		const draw = (style: string, s: (typeof w.strands)[number], p: number) => {
			const ps = s.keys.map((k) => posOf.get(k));
			if (ps.some((q) => !q) || p <= 0) return;
			const [id, ...rest] = ps as XY[];
			if (s.kind === 'at') out[style].push([id, [id[0], id[1] + STAKE * u * p]]);
			else for (const o of rest) out[style].push([id, toward(id, o, p)]);
		};
		for (const s of w.strands) {
			const j = newOnes.indexOf(s);
			// A strand tied in this move grows out of its clue's own knot; several in a merged beat, one after another.
			const p = j >= 0 ? (newOnes.length > 1 ? wave(within(view.t, 0.2, 0.8), j, newOnes.length, { flight: 0.4 }) : within(view.t, 0.35, 0.55)) : 1;
			const tight = solved && s.keys.every((k) => w.fixed!.has(k));
			// The `_y` equation written in this move: the dashed strand stays and the solid one fades in over it.
			const solidifying = stepping && s.axes === 2 && s === w.strands.at(-1) && [106, 111, 116].includes(line);
			draw(solved && !tight ? 'dim:slack' : s.axes === 1 || solidifying ? 'dim:dash' : 'dim', s, p);
			if (solidifying) draw('dim:solid', s, p);
			if (tight) draw(s.kind, s, p);
			if (s === warmNow) draw(s.axes === 1 || solidifying ? 'warm:dash' : 'warm', s, p);
			if (s === warmNow && solidifying) draw('warm:solid', s, p);
		}
		if (warmWas) draw(warmWas.axes === 1 ? 'warm:was:dash' : 'warm:was', warmWas, 1);
		return out;
	});
	const TONE: Record<string, string> = { dim: 'var(--dim)', warm: 'var(--warm-a)', at: 'var(--cool-mid)', from: 'var(--cool-b)', between: 'var(--violet-a)' };
	/** How strong each batch of strands shows now: the tight ones fade in over the pull, the slack ones fade back, the held clue fades in and its predecessor out. */
	function strandOpacity(style: string): number {
		const [tone, ...marks] = style.split(':');
		if (marks.includes('slack')) return solving ? 1 - 0.75 * within(view.t, 0.3, 0.6) : 0.25;
		if (marks.includes('was')) return 1 - within(view.t, 0, 0.35);
		if (marks.includes('solid')) return within(view.t, 0.1, 0.5);
		if (tone === 'warm') return stepping && warmNow && warmNow.clue !== warmOf(was)?.clue ? within(view.t, 0, 0.35) : 1;
		if (tone !== 'dim') return solving ? within(view.t, 0.3, 0.5) : 1;
		return 1;
	}

	/** The knots the loop holds now and held a step before, lit `warm`, fading in and out as the loop moves on. */
	const holdingWas = $derived(new Set(part === 2 && stepping && was.part === 2 && was.fixed === null ? was.holding : []));
	const holdFade = $derived(stepping ? within(view.t, 0, 0.35) : 1);

	/**
	 * The knots' label places, worked out twice from whole stretches of the run so a label never hops:
	 * once for the slack web (every knot at home, every strand tied by the end of the loop) and once for
	 * the web pulled tight (the fixed knots on their places, the X and its guides). Over the solve each
	 * label glides from its slack place to its tight one with its knot, so where several knots meet on one
	 * place (the X, `Q` and `R`) their labels fan out as they arrive instead of regrouping in jumps.
	 */
	function knotPlacesOn(geo: Geo): { slack: Map<Key, number>; tight: Map<Key, number> } {
		const none = { slack: new Map<Key, number>(), tight: new Map<Key, number>() };
		if (view.mine || part !== 2) return none;
		const solveAt = view.steps.findIndex((s) => s.part === 2 && s.line === 121);
		const loopEnd = solveAt > 0 ? solveAt - 1 : view.steps.findLastIndex((s) => s.part === 2);
		if (loopEnd < 0) return none;
		// Worked out on the layout the field is headed for (`dest`), in its sizes.
		const { web, vb, u, knot, fs, gap } = geo;
		const home = (k: Key) => knotAt(web, order.get(k) ?? 0, total);
		const box = (p: XY, s: number): Box => ({ x: p[0] - s / 2, y: p[1] - s / 2, w: s, h: s });
		const strandSegs = (list: readonly { kind: string; keys: readonly Key[] }[], at: (k: Key) => XY) =>
			list.flatMap((s) => {
				const [a, ...rest] = s.keys.map(at);
				if (!a) return [];
				return s.kind === 'at' ? [[a, [a[0], a[1] + STAKE * u] as XY] as const] : rest.map((b) => [a, b] as const);
			});
		const slackW = kf.at(loopEnd);
		const slack = placeLabels(
			slackW.knots.map((k) => ({ key: k, name: String(k), p: home(k) })),
			{ segs: strandSegs(slackW.strands, home), boxes: slackW.knots.map((k) => box(home(k), knot * 1.3)) },
			fs,
			gap
		);
		if (solveAt < 0) return { slack, tight: slack };
		const lastW = kf.at(view.steps.findLastIndex((s) => s.part === 2));
		const at = (k: Key) => lastW.fixed?.get(k) ?? home(k);
		const boxes = lastW.knots.map((k) => box(at(k), knot * 1.3));
		const segsTight = strandSegs(lastW.strands, at);
		if (lastW.px !== null && lastW.py !== null) {
			const a = 2.6 * u;
			boxes.push({ x: lastW.px - a, y: lastW.py - a, w: 2 * a, h: 2 * a });
			segsTight.push([[lastW.px, vb.y], [lastW.px, vb.y + vb.h]] as const, [[vb.x, lastW.py], [vb.x + vb.w, lastW.py]] as const);
		}
		boxes.push({ x: web.cx - fs, y: web.cy - web.r - fs * 1.2, w: 2 * fs, h: fs });
		const tight = placeLabels(
			lastW.knots.map((k) => ({ key: k, name: String(k), p: at(k) })),
			{ segs: segsTight, boxes },
			fs,
			gap
		);
		return { slack, tight };
	}
	const knotPlaces = $derived.by(() => {
		const to = knotPlacesOn(dest);
		const was = view.glide ? knotPlacesOn(from) : null;
		return { slack: { to: to.slack, from: was?.slack ?? null }, tight: { to: to.tight, from: was?.tight ?? null } };
	});

	const pinLabels = $derived(view.mine || part !== 1 ? [] : settled.filter(labelShown).map((p) => ({ key: p.key, name: p.name ?? '', ...labelAt(p) })));
	const knotLabels = $derived.by(() => {
		if (view.mine || part !== 2) return [];
		return knotsAt
			.filter((n) => n.d > 0)
			.map((n) => {
				const p = posOf.get(n.k)!;
				const s = offsetOf(knotPlaces.slack, n.k, String(n.k));
				const tgt = w.fixed?.has(n.k) ? offsetOf(knotPlaces.tight, n.k, String(n.k)) : s;
				const g = w.fixed?.has(n.k) ? glideOf(n.k) : 0;
				return { key: n.k, name: String(n.k), x: p[0] + lerp(s[0], tgt[0], g), y: p[1] + lerp(s[1], tgt[1], g) };
			});
	});

	const guideX = $derived(part === 2 && w.px !== null ? (line === 122 && stepping ? within(view.t, 0, 0.7) : 1) : 0);
	const guideY = $derived(part === 2 && w.py !== null ? (line === 123 && stepping ? within(view.t, 0, 0.5) : 1) : 0);
	const strike = $derived(part === 2 && w.py !== null ? (line === 123 && stepping ? within(view.t, 0.45, 0.4) : 1) : 0);
	const spark = $derived(line === 123 && stepping ? glowLevel(within(view.t, 0.55, 0.3)) * (1 - within(view.t, 0.8, 0.2)) : 0);
	const X = $derived<XY | null>(w.px !== null ? [w.px, w.py ?? vb.y] : null);

	const on = $derived(view.entering ? shutOff(1 - view.t) : null);
</script>

<div class="field" style:transform={on?.transform} style:filter={on?.filter} style:opacity={on?.fade}>
	<!-- No graticule on the developer's input: its cells start at 0, where the plane would draw an axis that means nothing there. -->
	<Plane view={vb} graticule={!view.mine} label="the ash field: each spot the code places">
		<!-- Part 1: the history of every placed spot (stakes, arrows paced out, strings) under the pins, then the pins. -->
		<g opacity={ghosts ? 1 - ghostK * 0.75 : 1}>
			<!-- A string is a thin violet thread; an arrow a thicker ice shaft with a head at the pin it paced out to. -->
			<path d={stakes} stroke={ghosts ? 'var(--dim)' : 'var(--cool-mid)'} stroke-width={u * 0.25} />
			<path d={strings} stroke="var(--violet-a)" stroke-width={u * 0.1} stroke-dasharray="{u * 0.5} {u * 0.35}" opacity={0.75} />
			<path d={arrows} stroke="var(--cool-b)" stroke-width={u * 0.26} opacity={0.85} />
			<path d={heads} fill="var(--cool-b)" opacity={0.85} />
			<path d={rects(settled.map((p) => p.at), pin)} fill={ghostK >= 1 ? 'var(--dim)' : 'var(--cool-mid)'} />
		</g>
		{#each pinLabels as l (l.key)}
			<text class="label" x={l.x} y={l.y} font-size={fs}>{l.name}</text>
		{/each}

		{#if part === 1}
			<!-- Strings still being tied: tied to `a` as it returns, pulled across to `b`. -->
			{#each open as c, i (i)}
				{#if c.a && c.b && !(pulling && c === top)}
					<line class="string" x1={c.a[0]} y1={c.a[1]} x2={c.b[0]} y2={c.b[1]} stroke-width={u * 0.22} />
				{/if}
				{#if c.a}
					{@const g = tying && c === top ? glowLevel(within(t, 0, 0.6)) : 1}
					<rect class="knot" x={c.a[0] - u * 0.75} y={c.a[1] - u * 0.75} width={u * 1.5} height={u * 1.5} stroke-width={u * 0.2 * Math.max(0.6, g)} />
				{/if}
			{/each}
			{#if pulling && top?.a && top.b}
				<Line from={pt(top.a)} to={pt(top.b)} progress={within(t, 0, 0.8)} tone="violet" width={0.22} />
			{/if}

			{#each landings as { p: landing, t: lt } (landing.key)}
				{#if landing.how === 'at'}
					{@const d = easeIn(within(lt, 0, 0.4))}
					<line class="stake" x1={landing.at[0]} y1={landing.at[1] - STAKE * u - (1 - d) * 7 * u} x2={landing.at[0]} y2={landing.at[1] - (1 - d) * 7 * u} stroke-width={u * 0.25} />
					<Dot at={pt(landing.at)} t={within(lt, 0.4, 0.6)} tone="mid" size={PIN} />
				{:else if landing.how === 'from' && landing.from}
					{@const k = within(lt, 0, 0.6)}
					<Line from={pt(landing.from)} to={pt(landing.at)} progress={k} tone="ice" width={0.26} />
					{#if k >= 1}<path d={head(landing.from, landing.at)} fill="var(--cool-b)" opacity={0.85} />{/if}
					<Dot at={pt(landing.at)} t={within(lt, 0.55, 0.45)} tone="mid" size={PIN} />
				{:else if landing.a && landing.b}
					{@const m = mid(landing.a, landing.b)}
					{@const b = toward(landing.a, m, easeInOut(within(lt, 0, 0.55)))}
					<line class="string" x1={landing.a[0]} y1={landing.a[1]} x2={landing.b[0]} y2={landing.b[1]} stroke-width={u * 0.1} stroke-dasharray="{u * 0.5} {u * 0.35}" />
					{#if within(lt, 0, 0.55) < 1}<circle class="bead" cx={b[0]} cy={b[1]} r={u * 0.55} />{/if}
					<Dot at={pt(landing.at)} t={within(lt, 0.55, 0.45)} tone="mid" size={PIN} />
				{/if}
				{#if labelShown(landing) && !view.mine}
					{@const l = labelAt(landing)}
					<text class="label" x={l.x} y={l.y} font-size={fs} opacity={flight?.pin === landing ? 1 : within(lt, 0.5, 0.4)}>{landing.name}</text>
				{/if}
			{/each}

			{#if found && shovelPin}
				{@const s = shovelPin.at}
				{@const roll = finding ? easeOut(within(t, 0, 0.5)) : 1}
				{@const rise = finding ? easeOut(within(t, 0.3, 0.45)) : 1}
				{@const sh = shovelAt(s)}
				{#each ROCKS as r, i (i)}
					{@const rest = rockRest(s, r)}
					{@const at = arc({ x: s[0] + r[0] * u * 0.9, y: s[1] + r[1] * u * 0.9 }, { x: rest[0], y: rest[1] }, roll, u * 1.4)}
					<rect class="rock" x={at.x - u * 0.6} y={at.y - u * 0.45} width={u * 1.2} height={u * 0.9} />
				{/each}
				<path d={shovelPath(sh[0], sh[1] + (1 - rise) * u * 2, shovelPx)} fill="var(--warm-b)" opacity={rise} />
				<Dot at={pt(s)} t={finding ? within(t, 0.3, 0.6) : 1} tone="hot" size={PIN * 0.85} />
			{/if}
		{/if}

		{#if part === 2}
			{#each STYLES as style (style)}
				{@const [tone, ...marks] = style.split(':')}
				<path
					d={segs(strands[style])}
					stroke={TONE[tone]}
					stroke-width={u * (tone === 'dim' ? 0.12 : 0.2)}
					stroke-dasharray={marks.includes('dash') ? `${u * 0.6} ${u * 0.5}` : undefined}
					opacity={strandOpacity(style)}
					fill="none"
				/>
			{/each}
			<!-- Every knot in `dim`, growing in as it drops; over them the fixed ones in `mid`, fading in as they glide out, and the held ones in `warm`. -->
			<path d={sized(knotsAt.filter((n) => n.d > 0).map((n) => [posOf.get(n.k)!, knot * easeOut(n.d)] as const))} fill="var(--dim)" />
			<path d={rects(knotsAt.filter((n) => solved && w.fixed?.has(n.k)).map((n) => posOf.get(n.k)!), knot * 1.15)} fill="var(--cool-mid)" opacity={solving ? within(view.t, 0.05, 0.4) : 1} />
			<path d={sized(knotsAt.filter((n) => n.d > 0 && holding.has(n.k) && !solved).map((n) => [posOf.get(n.k)!, knot * 1.3 * easeOut(n.d)] as const))} fill="var(--warm-a)" opacity={holdFade} />
			<path d={rects(knotsAt.filter((n) => holdingWas.has(n.k) && !holding.has(n.k)).map((n) => posOf.get(n.k)!), knot * 1.3)} fill="var(--warm-a)" opacity={1 - holdFade} />
			{#each knotLabels as l (l.key)}
				<text class="label" x={l.x} y={l.y} font-size={fs}>{l.name}</text>
			{/each}
			{#if solved && (w.free?.size ?? 0) > 0}
				<text class="free" x={web.cx} y={web.cy - web.r - fs * 0.6} font-size={fs} opacity={solving ? within(view.t, 0.7, 0.3) : 1}>free</text>
			{/if}
			{#if X && guideX > 0}
				<Line from={{ x: X[0], y: vb.y }} to={{ x: X[0], y: vb.y + vb.h }} progress={guideX} tone="hot" width={0.14} dashed />
			{/if}
			{#if X && guideY > 0 && w.py !== null}
				<Line from={{ x: vb.x, y: X[1] }} to={{ x: vb.x + vb.w, y: X[1] }} progress={guideY} tone="hot" width={0.14} dashed />
			{/if}
			{#if X && strike > 0 && w.py !== null}
				{@const a = 2.6 * u}
				<Line from={{ x: X[0] - a, y: X[1] - a }} to={{ x: X[0] + a, y: X[1] + a }} progress={strike} tone="hot" width={0.5} />
				<Line from={{ x: X[0] + a, y: X[1] - a }} to={{ x: X[0] - a, y: X[1] + a }} progress={within(strike, 0.2, 0.8)} tone="hot" width={0.5} />
				<Crossing at={pt(X)} t={within(strike, 0.5, 0.5)} tone="hot" />
				{#if spark > 0}<rect x={X[0] - u * 0.35} y={X[1] - u * 0.35} width={u * 0.7} height={u * 0.7} fill="var(--spark)" opacity={Math.min(1, spark)} />{/if}
			{/if}
		{/if}
	</Plane>
	{#if flight && flight.k < 1}
		<span class="tag" style:transform="translate({flight.at.x}px, {flight.at.y}px) translate(-50%, -50%)">
			{#if flight.name}{flight.name}{:else}<Icon kind={flight.kind} size={11} tone="currentColor" />{/if}
		</span>
	{/if}
</div>

<style>
	.field {
		position: absolute;
		inset: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		transform-origin: 50% 50%;
	}
	.field :global(svg.plane) {
		width: 100%;
		height: 100%;
	}
	path,
	line {
		shape-rendering: crispEdges;
		stroke-linecap: square;
	}
	.label {
		fill: var(--text);
		font-family: var(--pixel);
		text-anchor: middle;
	}
	.free {
		fill: var(--dim);
		font-family: var(--pixel);
		text-anchor: middle;
	}
	.string {
		stroke: var(--violet-a);
	}
	.stake {
		stroke: var(--cool-mid);
	}
	.knot {
		fill: none;
		stroke: var(--violet-a);
	}
	.bead {
		fill: var(--violet-b);
	}
	.rock {
		fill: var(--dim);
		stroke: var(--line);
	}
	.tag {
		position: absolute;
		left: 0;
		top: 0;
		font-family: var(--pixel);
		font-size: 16px;
		line-height: 1;
		padding: 2px 5px;
		color: var(--warm-a);
		border: 1px solid var(--warm-a);
		background: var(--panel, #04110d);
		pointer-events: none;
		white-space: nowrap;
	}
</style>

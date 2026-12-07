<script lang="ts">
	import { Crossing, Dot, Line, Plane, arc, easeIn, easeInOut, easeOut, glowLevel, lerp, shutOff, within } from '#lib/replay/index.js';
	import { wave, type ActorView } from '#lib/replay/stage/index.js';
	import { chainLayout } from './chain';
	import { fieldBox, knotAt, knotOrder, mixBox, union, viewAround, webOf } from './field';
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
	const stepping = $derived(prevIndex === index - 1 && view.t < 1);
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
	const u = $derived(Math.max(vb.w, vb.h) / 64);
	const scale = $derived(view.size.w / Math.max(1e-9, vb.w));
	/** A pin's size, a web knot's (smaller among the developer's hundreds), and a label's type, never under 13 px on screen. */
	const pin = $derived(u * 1.1);
	const knot = $derived(view.mine ? u * 0.6 : u * 0.9);
	const fs = $derived(Math.max(2.4 * u, 13 / scale));
	const lift = $derived(fs * 0.55 + pin);
	const toPx = (p: XY) => ({ x: (p[0] - vb.x) * scale, y: (p[1] - vb.y) * scale });
	const pt = (p: XY) => ({ x: p[0], y: p[1] });

	const rects = (pts: readonly XY[], s: number) => pts.map(([x, y]) => `M${x - s / 2} ${y - s / 2}h${s}v${s}h${-s}z`).join('');
	const segs = (list: readonly (readonly [XY, XY])[]) => list.map(([a, b]) => `M${a[0]} ${a[1]}L${b[0]} ${b[1]}`).join('');
	const toward = (a: XY, b: XY, k: number): XY => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
	const mid = (a: XY, b: XY): XY => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

	// ---- Part 1 ----

	const shovelKey = $derived((view.steps.find((s) => s.part === 1 && s.line === 82 && !('found' in (s.data ?? {})))?.data?.spot as Key | undefined) ?? null);
	const pins = $derived([...w.pins.values()]);
	/** The pin that lands on this step, while its move plays. */
	const landing = $derived<Pin | null>(part === 1 && stepping ? (pins.find((p) => p.step === index) ?? null) : null);
	const settled = $derived(pins.filter((p) => p !== landing));
	const ghosts = $derived(part === 2);
	/** Part 1's pins dim to ghosts over part 2's first step (only the developer's input has both parts). */
	const ghostK = $derived(!ghosts ? 0 : opening2 ? easeInOut(within(view.t, 0, 0.6)) : 1);
	const arrows = $derived(segs(settled.filter((p) => p.how === 'from' && p.from).map((p) => [p.from!, p.at] as const)));
	const strings = $derived(segs(settled.filter((p) => p.how === 'between' && p.a && p.b).map((p) => [p.a!, p.b!] as const)));
	const stakes = $derived(segs(settled.filter((p) => p.how === 'at').map((p) => [[p.at[0], p.at[1] - 1.4 * u], p.at] as const)));

	// The call running now, and the strings of the calls still open on the chain.
	const top = $derived(w.chain.at(-1) ?? null);
	const open = $derived(part === 1 ? w.chain.filter((c) => c.a) : []);
	const tying = $derived(part === 1 && line === 73 && stepping);
	const pulling = $derived(part === 1 && line === 74 && stepping);

	/** The returning call's tag, flying from the chain onto its pin (when the step is long enough to see it fly). */
	const flight = $derived.by(() => {
		if (!landing || view.ms < 320 || view.mine) return null;
		const chain = view.place('chain');
		const field = view.place('field');
		if (!chain || !field) return null;
		const lay = chainLayout({ w: chain.w, h: chain.h }, was.chain.length);
		const i = was.chain.length - 1;
		const from = { x: chain.x + lay.x(i) - field.x, y: chain.y + lay.y - field.y };
		const p = toPx(landing.at);
		const to = { x: p.x, y: p.y - 2.2 * u * scale };
		const k = within(t, 0, 0.85);
		return { k, at: arc(from, to, easeInOut(k), 40), name: landing.name ?? '' };
	});
	const labelShown = (p: Pin) => p !== landing || !flight || flight.k >= 1;

	const found = $derived(part === 1 && w.found);
	const finding = $derived(found && line === 82 && stepping);
	const shovelPin = $derived(shovelKey !== null ? (w.pins.get(shovelKey) ?? null) : null);
	const ROCKS: readonly [number, number][] = [
		[-1, -0.4],
		[1.1, -0.2],
		[0.1, 0.9]
	];
	const SHOVEL = ['..##..', '..##..', '..##..', '..##..', '..##..', '.####.', '######', '######', '.####.', '..##..'];
	const shovelPath = (x: number, y: number, s: number) =>
		SHOVEL.flatMap((r, j) => [...r].map((c, i) => (c === '#' ? `M${x + (i - 3) * s} ${y + (j - 10) * s}h${s}v${s}h${-s}z` : ''))).join('');

	// ---- Part 2 ----

	const order = $derived(knotOrder(view.steps));
	const total = $derived(order.size);
	const fixedRank = $derived(w.fixed ? new Map([...w.fixed.keys()].map((k, i) => [k, i])) : null);
	const solving = $derived(part === 2 && line === 121 && stepping);
	function knotPos(k: Key): XY {
		const home = knotAt(web, order.get(k) ?? 0, total);
		const target = w.fixed?.get(k);
		if (!target) return home;
		const g = solving ? easeInOut(wave(within(view.t, 0.05, 0.8), fixedRank!.get(k) ?? 0, fixedRank!.size, { flight: 0.35 })) : 1;
		return toward(home, target, g);
	}
	/** A knot dropping into the web on this step falls in from above and squashes a little as it lands. */
	const dropping = $derived(part === 2 && stepping ? w.knots.filter((k) => w.knotStep.get(k) === index) : []);
	function drop(k: Key): number {
		const j = dropping.indexOf(k);
		if (j < 0) return 1;
		return wave(within(view.t, 0, 0.55), j, dropping.length, { flight: 0.5 });
	}
	const knotsAt = $derived(part === 2 ? w.knots.map((k) => ({ k, p: knotPos(k), d: drop(k) })) : []);
	const posOf = $derived(new Map(knotsAt.map((n) => [n.k, [n.p[0], n.p[1] - (1 - easeIn(n.d)) * 5 * u] as XY])));
	const holding = $derived(new Set(w.holding));
	const solved = $derived(w.fixed !== null);

	/** The strands, batched by look: slack (`dim`), the clue held now (`warm`), and pulled tight (their kind's tone). */
	const strands = $derived.by(() => {
		const out: Record<string, (readonly [XY, XY])[]> = {};
		const add = (style: string, a: XY, b: XY) => (out[style] ??= []).push([a, b]);
		if (part !== 2) return out;
		const newOnes = w.strands.filter((s) => s.step === index && stepping);
		for (const s of w.strands) {
			const ps = s.keys.map((k) => posOf.get(k));
			if (ps.some((p) => !p)) continue;
			const fresh = newOnes.includes(s);
			const j = newOnes.indexOf(s);
			const p = fresh ? (newOnes.length > 1 ? wave(within(view.t, 0.2, 0.8), j, newOnes.length, { flight: 0.4 }) : within(view.t, 0.35, 0.55)) : 1;
			if (p <= 0) continue;
			const tight = solved && s.keys.every((k) => w.fixed!.has(k));
			const warm = !solved && s.keys.length > 0 && s.keys.every((k) => holding.has(k)) && s === w.strands.at(-1);
			const tone = tight ? s.kind : warm ? 'warm' : 'dim';
			// Once the web is pulled tight, a strand still tied to a free knot hangs slack and faint.
			const style = `${tone}${s.axes === 1 ? ':dash' : ''}${solved && !tight ? ':slack' : ''}`;
			const [id, ...rest] = ps as XY[];
			if (s.kind === 'at') add(style, id, [id[0], id[1] + 1.4 * u * p]);
			else for (const o of rest) add(style, id, toward(id, o, p));
		}
		return out;
	});
	const TONE: Record<string, string> = { dim: 'var(--dim)', warm: 'var(--warm-a)', at: 'var(--cool-mid)', from: 'var(--cool-b)', between: 'var(--violet-a)' };

	/** Labels on an example, fanned out where several spots share a place (the X, `Q` and `R` on one pin). */
	function fan(items: { name: string; p: XY }[]): { name: string; x: number; y: number }[] {
		const groups = new Map<string, number>();
		const counts = new Map<string, number>();
		for (const it of items) {
			const g = `${Math.round(it.p[0] / u)}:${Math.round(it.p[1] / u)}`;
			counts.set(g, (counts.get(g) ?? 0) + 1);
		}
		return items.map((it) => {
			const g = `${Math.round(it.p[0] / u)}:${Math.round(it.p[1] / u)}`;
			const i = groups.get(g) ?? 0;
			groups.set(g, i + 1);
			const n = counts.get(g)!;
			return { name: it.name, x: it.p[0] + (i - (n - 1) / 2) * fs * 1.1, y: it.p[1] - lift };
		});
	}
	const pinLabels = $derived(view.mine || part !== 1 ? [] : fan(settled.filter(labelShown).map((p) => ({ name: p.name ?? '', p: p.at }))));
	const knotLabels = $derived(view.mine || part !== 2 ? [] : fan(knotsAt.filter((n) => n.d > 0).map((n) => ({ name: String(n.k), p: posOf.get(n.k)! }))));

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
			<path d={stakes} stroke={ghosts ? 'var(--dim)' : 'var(--cool-mid)'} stroke-width={u * 0.25} />
			<path d={arrows} stroke="var(--cool-b)" stroke-width={u * 0.16} opacity={0.45} />
			<path d={strings} stroke="var(--violet-a)" stroke-width={u * 0.16} opacity={0.45} />
			<path d={rects(settled.map((p) => p.at), pin)} fill={ghostK >= 1 ? 'var(--dim)' : 'var(--cool-mid)'} />
		</g>
		{#each pinLabels as l, i (i)}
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

			{#if landing}
				{#if landing.how === 'at'}
					{@const d = easeIn(within(t, 0, 0.4))}
					<line class="stake" x1={landing.at[0]} y1={landing.at[1] - 1.4 * u - (1 - d) * 7 * u} x2={landing.at[0]} y2={landing.at[1] - (1 - d) * 7 * u} stroke-width={u * 0.25} />
					<Dot at={pt(landing.at)} t={within(t, 0.4, 0.6)} tone="mid" size={1.1} />
				{:else if landing.how === 'from' && landing.from}
					<Line from={pt(landing.from)} to={pt(landing.at)} progress={within(t, 0, 0.6)} tone="ice" width={0.2} />
					<Dot at={pt(landing.at)} t={within(t, 0.55, 0.45)} tone="mid" size={1.1} />
				{:else if landing.a && landing.b}
					{@const m = mid(landing.a, landing.b)}
					{@const b = toward(landing.a, m, easeInOut(within(t, 0, 0.55)))}
					<line class="string" x1={landing.a[0]} y1={landing.a[1]} x2={landing.b[0]} y2={landing.b[1]} stroke-width={u * 0.22} />
					{#if within(t, 0, 0.55) < 1}<circle class="bead" cx={b[0]} cy={b[1]} r={u * 0.55} />{/if}
					<Dot at={pt(landing.at)} t={within(t, 0.55, 0.45)} tone="mid" size={1.1} />
				{/if}
				{#if labelShown(landing) && !view.mine}
					<text class="label" x={landing.at[0]} y={landing.at[1] - lift} font-size={fs}>{landing.name}</text>
				{/if}
			{/if}

			{#if found && shovelPin}
				{@const s = shovelPin.at}
				{@const roll = finding ? easeOut(within(t, 0, 0.5)) : 1}
				{@const rise = finding ? easeOut(within(t, 0.3, 0.45)) : 1}
				{#each ROCKS as [dx, dy], i (i)}
					{@const r = arc({ x: s[0] + dx * u * 0.9, y: s[1] + dy * u * 0.9 }, { x: s[0] + dx * u * 3.2, y: s[1] + dy * u * 2 + u }, roll, u * 1.4)}
					<rect class="rock" x={r.x - u * 0.6} y={r.y - u * 0.45} width={u * 1.2} height={u * 0.9} />
				{/each}
				<path d={shovelPath(s[0] + u * 1.6, s[1] - u * 0.6 + (1 - rise) * u * 2, u * 0.32)} fill="var(--warm-b)" opacity={rise} />
				<Dot at={pt(s)} t={finding ? within(t, 0.3, 0.6) : 1} tone="hot" size={0.9} />
			{/if}
		{/if}

		{#if part === 2}
			{#each Object.entries(strands) as [style, list] (style)}
				{@const [tone, ...marks] = style.split(':')}
				{@const slack = marks.includes('slack')}
				<path
					d={segs(list)}
					stroke={TONE[tone]}
					stroke-width={u * (tone === 'dim' ? 0.12 : 0.2)}
					stroke-dasharray={marks.includes('dash') ? `${u * 0.6} ${u * 0.5}` : undefined}
					opacity={slack ? (solving ? 1 - 0.75 * within(view.t, 0.3, 0.6) : 0.25) : 1}
					fill="none"
				/>
			{/each}
			<path d={rects(knotsAt.filter((n) => n.d > 0 && !holding.has(n.k) && !(solved && w.fixed?.has(n.k))).map((n) => posOf.get(n.k)!), knot)} fill="var(--dim)" />
			<path d={rects(knotsAt.filter((n) => solved && w.fixed?.has(n.k)).map((n) => posOf.get(n.k)!), knot * 1.15)} fill="var(--cool-mid)" />
			<path d={rects(knotsAt.filter((n) => n.d > 0 && holding.has(n.k) && !solved).map((n) => posOf.get(n.k)!), knot * 1.3)} fill="var(--warm-a)" />
			{#each knotLabels as l, i (i)}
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
	{#if flight && flight.k > 0 && flight.k < 1}
		<span class="tag" style:transform="translate({flight.at.x}px, {flight.at.y}px) translate(-50%, -50%)">{flight.name}</span>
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

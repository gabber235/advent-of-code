<script lang="ts">
	import type { UnwrapProps } from '#lib/extras.js';

	/**
	 * Day 3, Foggy Forest: the code is wrapped in the Elves' folded tree map, held shut by a gold
	 * surveyor's string tied round four trees that make a square. Unwrapping lifts the string off the
	 * trunks and twists it from a square into a diamond (the part 2 tilt); the diamond hangs there slack
	 * for a beat, then drops with its petrichor jar. Freed, the map's two halves swing open toward the
	 * reader on their outer creases like a gatefold and leave past the panel's edges, the fog on them
	 * thinning in the draft, while the code powers on behind.
	 *
	 * Everything is drawn in whole art pixels sized from the panel, so it stays crisp at any width.
	 */
	let { opening, onopened }: UnwrapProps = $props();

	/** The whole scene; every keyframe below is a share of it (ms / 14). */
	const OPEN_MS = 1400;

	$effect(() => {
		if (!opening) return;
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
			onopened();
			return;
		}
		const timer = setTimeout(onopened, OPEN_MS);
		return () => clearTimeout(timer);
	});

	let w = $state(0);
	let h = $state(0);

	/** Pixel trees, light from the left: `a` light side, `b` shade, `t` trunk. */
	const TREE = ['..a..', '.aab.', 'aaabb', '.aab.', 'aaabb', '..t..', '..t..'];
	const CORNER = ['...a...', '..aab..', '.aaabb.', '..aab..', '.aaabb.', 'aaaabbb', '..aab..', 'aaaabbb', '...t...', '...t...'];
	/** The petrichor jar: `l` lid, `n` neck, `g` glass, `m` mist caught inside. */
	const JAR = ['.lllll.', '..nnn..', '.ggggg.', 'g.....g', 'g.m.m.g', 'g.mmm.g', 'g..m..g', 'g.....g', '.ggggg.'];

	type Layers = Record<string, string>;

	/** Unit squares of a picture with its top left at (left, top), one path per key. */
	function pixels(rows: string[], left: number, top: number, u: number, into: Layers) {
		rows.forEach((row, j) =>
			[...row].forEach((key, i) => {
				if (key !== '.') into[key] = (into[key] ?? '') + `M${left + i * u} ${top + j * u}h${u}v${u}h${-u}z`;
			})
		);
	}

	/** A tree with its trunk's upper pixel at (x, y), where the string ties on. */
	function sprite(rows: string[], x: number, y: number, u: number, into: Layers) {
		const trunk = rows[rows.length - 1].indexOf('t');
		pixels(rows, x - trunk * u, y - (rows.length - 2) * u, u, into);
	}

	/** A cheap, stable hash so the forest looks scattered but never changes between renders. */
	const hash = (i: number, j: number) => (((i * 73856093) ^ (j * 19349663)) >>> 0) % 997;

	const scene = $derived.by(() => {
		const m = Math.min(w, h);
		const u = Math.max(2, Math.round(m / 110));
		const cell = 6 * u;
		const seam = Math.round(w / 2);
		const half = Math.max(2, Math.round((0.18 * m) / cell)) * cell;
		const cy = Math.round(0.42 * h);
		// The map lies on the panel with a dark margin above and below, so its top and bottom edges
		// stay on screen as the halves turn: the keystone they draw is what shows the turn in depth.
		const inset = Math.max(2 * u, Math.round((0.05 * h) / u) * u);
		// Trunks are one art pixel wide; their centre sits on the grid line.
		const at = (x: number) => x - Math.floor(u / 2);

		// Ground dots on the grid, lined up with the seam and the square's centre.
		let dots = '';
		const cols: number[] = [];
		const rows: number[] = [];
		for (let x = seam - Math.floor(seam / cell) * cell; x < w; x += cell) cols.push(x);
		for (let y = cy - Math.floor(cy / cell) * cell; y < h; y += cell) rows.push(y);
		for (const x of cols) for (const y of rows) dots += `M${at(x)} ${y}h${u}v${u}h${-u}z`;

		// The neat row: five trees two cells apart in the lower left, where the fog drifts.
		const rowY = cy + half + Math.max(2, Math.round((h - cy - half) / 2 / cell)) * cell;
		const neat = new Set<string>();
		for (let k = 0; k < 5; k++) {
			const x = seam - (2 + 2 * k) * cell;
			if (x > cell && rowY < h - Math.max(cell, inset + 2 * u)) neat.add(`${x},${rowY}`);
		}

		// Scattered trees, kept clear of the square, the jar and tag, the seam and the edges.
		const scattered: Layers = {};
		const clear = (x: number, y: number) =>
			x < cell * 1.5 ||
			x > w - cell * 1.5 ||
			y < Math.max(cell * 2, inset + cell) ||
			y > h - Math.max(cell, inset + 2 * u) ||
			Math.abs(x - seam) < cell * 1.5 ||
			(x > seam - half - 2 * cell && x < seam + half + 6 * cell && y > cy - half - 2 * cell && y < cy + half + 2 * cell);
		for (const x of cols)
			for (const y of rows) {
				const lone = hash(Math.round(x / cell), Math.round(y / cell)) < 80;
				const inRow = neat.has(`${x},${y}`);
				if ((lone && !clear(x, y) && Math.abs(y - rowY) > cell) || inRow) sprite(TREE, at(x), y, u, scattered);
			}

		// The four corner trees, the present's knot. Each leans on its own, pivoting where the string is
		// tied (the middle of its upper trunk pixel), so the knot never leaves the trunk.
		const trees: { key: string; dir: number; x: number; y: number; paths: Layers }[] = [];
		for (const x of [seam - half, seam + half])
			for (const y of [cy - half, cy + half]) {
				const paths: Layers = {};
				sprite(CORNER, at(x), y, u, paths);
				trees.push({ key: `${x},${y}`, dir: x < seam ? 1 : -1, x: at(x) + u / 2, y: y + u / 2, paths });
			}

		const jar: Layers = {};
		pixels(JAR, 0, 0, u, jar);

		return {
			u,
			inset,
			seam,
			half,
			cy,
			loop: slackLoop(half),
			/** The square's centre, on the trunks' centres, where the string's sides run. */
			rx: at(seam) + u / 2,
			ry: cy + u / 2,
			dots,
			scattered,
			trees,
			jar,
			/**
			 * Far enough down that the whole loop has left the frame: from where its top corner hangs
			 * (lifted RISE above the square's centre, half * sqrt 2 * 1.04 higher still) past the bottom,
			 * with its glow and shadow. The jar and tag hang lower than that corner, so they are gone too.
			 */
			drop: h - cy + Math.round((RISE + 1.5) * half) + 6 * u,
			/** The perspective's depth, and each half's width as a share of it, for the veils' edges. */
			depth: Math.round(w * 1.2),
			kl: (seam + 1) / Math.round(w * 1.2),
			kr: (w - seam) / Math.round(w * 1.2),
			/** One fog tile: the band drifts by exactly this much per loop, so the loop has no seam. */
			tile: Math.max(cell * 8, Math.round(w / 1.6 / cell) * cell),
			fog: fogTile(Math.max(cell * 8, Math.round(w / 1.6 / cell) * cell), u)
		};
	});

	/**
	 * How far the string rises as it is lifted off the trunks, as a share of half the square's side:
	 * up and over the crowns, the way a loop comes off its pegs. Hanging that high, the slack diamond's
	 * sides stay about two art pixels clear of all four corner trees (see slackLoop).
	 */
	const RISE = 0.5;
	/** Pieces each side of the string is drawn in, so it can hang in a curve when it goes slack. */
	const PIECES = 4;
	/** How far the middle of a side sags, as a share of half the square's side. */
	const SAG = 0.34;

	/**
	 * The string as a loop of straight pieces in its own frame (centre at 0, corners at +-half), each
	 * with where its ends are while taut and how far they move when it hangs slack. Slack happens once
	 * the loop has turned 45 deg into a diamond, so the sag runs along the screen's down, which is
	 * (1, 1) / sqrt 2 in the loop's frame: one gravity for every side, the jar's. A side sags most at
	 * its middle (a parabola), so the upper sides dip in toward the centre and the lower sides hang
	 * out below their chords.
	 */
	function slackLoop(half: number) {
		const corners = [
			[-half, -half],
			[half, -half],
			[half, half],
			[-half, half]
		];
		const down = Math.SQRT1_2;
		const point = (side: number, t: number) => {
			const [ax, ay] = corners[side];
			const [bx, by] = corners[(side + 1) % 4];
			const sag = 4 * t * (1 - t) * SAG * half * down;
			return { x: ax + (bx - ax) * t, y: ay + (by - ay) * t, dx: sag, dy: sag };
		};
		const pieces = [];
		for (let side = 0; side < 4; side++)
			for (let k = 0; k < PIECES; k++) {
				const a = point(side, k / PIECES);
				const b = point(side, (k + 1) / PIECES);
				pieces.push({ key: `${side}-${k}`, a, b });
			}
		return pieces;
	}

	/**
	 * A tile of stepped pixel fog: soft blobs whose rows widen toward the middle, three tones from dim
	 * at the edges to ice in the core, drawn twice so a blob crossing the tile's edge wraps round.
	 */
	function fogTile(tile: number, u: number): { tone: string; d: string }[] {
		const step = 2 * u;
		const tones = ['--dim', '--cool-mid', '--cool-b'];
		const out = tones.map((tone) => ({ tone, d: '' }));
		const blobs = [
			{ x: 0.08, w: 0.42, top: 1 },
			{ x: 0.46, w: 0.3, top: 0 },
			{ x: 0.7, w: 0.38, top: 2 }
		];
		for (const blob of blobs) {
			const rows = 7 - blob.top;
			for (let r = 0; r < rows; r++) {
				const mid = (rows - 1) / 2;
				const share = 1 - Math.abs(r - mid) / (mid + 1);
				const width = Math.round((blob.w * tile * share) / step) * step;
				const x0 = Math.round((blob.x * tile + (blob.w * tile - width) / 2) / step) * step;
				const y = (blob.top + r) * step;
				const tone = share > 0.75 ? 2 : share > 0.45 ? 1 : 0;
				for (let t = 0; t <= tone; t++) {
					const inset = t * step * 2;
					const span = width - 2 * inset;
					if (span <= 0) continue;
					for (const shift of [0, -tile])
						out[t].d += `M${x0 + inset + shift} ${y}h${span}v${step}h${-span}z`;
				}
			}
		}
		return out;
	}
</script>

{#snippet half()}
	<svg class="map" width={w} height={h} viewBox="0 0 {w} {h}" aria-hidden="true">
		<path class="dot" d={scene.dots} />
		<path class="tree-a" d={scene.scattered.a} />
		<path class="tree-b" d={scene.scattered.b} />
		<path class="tree-t" d={scene.scattered.t} />
		{#each scene.trees as tree (tree.key)}
			<g class="ct" style:--dir={tree.dir} style:transform-origin="{tree.x}px {tree.y}px">
				<path class="corner-a" d={tree.paths.a} />
				<path class="corner-b" d={tree.paths.b} />
				<path class="corner-t" d={tree.paths.t} />
				<g class="hot">
					<path class="hot-a" d={tree.paths.a} />
					<path class="hot-b" d={tree.paths.b} />
				</g>
				<g class="flare">
					<path class="flare-a" d={tree.paths.a} />
					<path class="flare-b" d={tree.paths.b} />
					<path class="flare-t" d={tree.paths.t} />
				</g>
			</g>
		{/each}
		<!-- The thin lighter edge each half shows along the fold. -->
		<rect class="edge" x={scene.seam - scene.u} y="0" width={scene.u} height={h} />
		<rect class="edge" x={scene.seam} y="0" width={scene.u} height={h} />
	</svg>
	<!-- Low fog lying on the map: it rides each half as it lifts and thins in the draft. -->
	{#each [0, 1] as band (band)}
		<div class="band band-{band}">
			<div class="drift">
				<svg width={w + scene.tile} height={14 * scene.u} viewBox="0 0 {w + scene.tile} {14 * scene.u}">
					{#each [0, 1, 2] as k (k)}
						<g transform="translate({k * scene.tile} 0)">
							{#each scene.fog as layer (layer.tone)}
								<path d={layer.d} style:fill="var({layer.tone})" />
							{/each}
						</g>
					{/each}
				</svg>
			</div>
		</div>
	{/each}
{/snippet}

<div
	class="unwrap"
	class:opening
	bind:clientWidth={w}
	bind:clientHeight={h}
	style:--u="{scene.u}px"
	style:--m="{scene.inset}px"
	style:--w="{w}px"
	style:--h="{h}px"
	style:--seam="{scene.seam}px"
	style:--half="{scene.half}px"
	style:--rx="{scene.rx}px"
	style:--ry="{scene.ry}px"
	style:--cy="{scene.cy}px"
	style:--drop="{scene.drop}px"
	style:--rise={RISE}
	style:--tile="{scene.tile}px"
	style:--depth="{scene.depth}px"
	style:--kl={scene.kl}
	style:--kr={scene.kr}
	aria-hidden="true"
>
	<div class="stage">
		<!-- The panel under the map; it opens from the seam as the halves lift, so the code shows. -->
		<div class="table"></div>
		<!-- The margins above and below the map stay panel until each half's free edge has passed. -->
		<div class="veil left"></div>
		<div class="veil right"></div>
		<!-- The soft shadow each lifting half casts on the code. -->
		<div class="shadow left"></div>
		<div class="shadow right"></div>
		{#each ['left', 'right'] as side (side)}
			<div class="half {side}">
				<div class="sheet">
					{#if w}{@render half()}{/if}
					<!-- Shading by angle, from one light at the upper left. -->
					<div class="shade"></div>
				</div>
				<!-- The free edge's thickness: folded layers, seen as the half turns. -->
				<div class="rim"></div>
			</div>
		{/each}
	</div>

	{#if w}
		<div class="rig">
			<div class="string">
				<!-- Each side is a few straight pieces, so the string can hang in a curve when it goes slack. -->
				<span class="loop">
					{#each scene.loop as piece (piece.key)}
						<span
							class="seg"
							style:--ax="{piece.a.x}px"
							style:--ay="{piece.a.y}px"
							style:--adx="{piece.a.dx}px"
							style:--ady="{piece.a.dy}px"
							style:--bx="{piece.b.x}px"
							style:--by="{piece.b.y}px"
							style:--bdx="{piece.b.dx}px"
							style:--bdy="{piece.b.dy}px"
						></span>
					{/each}
				</span>
				<!-- Where the string is tied round a trunk: a ring the trunk shows through. -->
				{#each ['tl', 'tr', 'bl', 'br'] as at (at)}
					<span class="knot {at}"></span>
				{/each}
				<span class="anchor">
					<span class="hang">
						<span class="column">
							<span class="thread"></span>
							<svg class="jar" width={7 * scene.u} height={9 * scene.u} viewBox="0 0 {7 * scene.u} {9 * scene.u}">
								<path class="jar-l" d={scene.jar.l} />
								<path class="jar-n" d={scene.jar.n} />
								<path class="jar-g" d={scene.jar.g} />
								<path class="jar-m" d={scene.jar.m} />
							</svg>
							<span class="thread short"></span>
							<span class="tag"><span class="gt-warm">unwrap the code</span><span class="dim">spoilers inside</span></span>
						</span>
					</span>
				</span>
			</div>
		</div>
	{/if}
</div>

<style>
	/* The halves' opening angle and the string's slack, animated so everything else can follow them. */
	@property --a {
		syntax: '<angle>';
		inherits: true;
		initial-value: 0deg;
	}
	@property --s {
		syntax: '<number>';
		inherits: true;
		initial-value: 0;
	}
	/* How far the halves have slid out past the panel's edges, as a share of its width. */
	@property --o {
		syntax: '<number>';
		inherits: true;
		initial-value: 0;
	}
	.unwrap {
		position: absolute;
		inset: 0;
		overflow: hidden;
		container-type: size;
	}
	svg {
		display: block;
		shape-rendering: crispEdges;
	}

	/*
	 * The map: two halves of one sheet, folded shut along the seam, lying on the panel. Every part of
	 * the swing reads one angle, --a, so the turn, its shading, its edge and its shadow stay together.
	 */
	.stage {
		position: absolute;
		inset: 0;
		perspective: var(--depth);
		perspective-origin: 50% 50%;
	}
	.table {
		position: absolute;
		inset: 0;
		/* The code panel's own colour, so the margin round the map is the panel. */
		background: linear-gradient(rgba(6, 23, 18, 0.55), rgba(6, 23, 18, 0.55)), var(--bg);
	}
	/*
	 * Above and below the map, the code would show past each half's slanting top and bottom edges and
	 * be sliced by them. These veils keep those margins panel up to where the half's free edge is seen
	 * (its turn and slide projected through the perspective, which looks from the middle), so the code
	 * there is uncovered by the same upright edge as the rest of it.
	 */
	.veil {
		position: absolute;
		inset: 0 auto;
		background: linear-gradient(rgba(6, 23, 18, 0.55), rgba(6, 23, 18, 0.55)), var(--bg);
		mask: linear-gradient(#000 0 var(--m), transparent 0 calc(100% - var(--m)), #000 0);
	}
	.veil.left {
		left: 0;
		width: max(
			0px,
			calc(
				var(--w) / 2 +
					((var(--seam) + 1px) * cos(var(--a)) - var(--o) * var(--w) - var(--w) / 2) / (1 - var(--kl) * sin(var(--a)))
			)
		);
	}
	.veil.right {
		right: 0;
		width: max(
			0px,
			calc(
				var(--w) / 2 -
					(var(--w) / 2 - (var(--w) - var(--seam)) * cos(var(--a)) + var(--o) * var(--w)) / (1 - var(--kr) * sin(var(--a)))
			)
		);
	}
	.half {
		position: absolute;
		top: var(--m);
		bottom: var(--m);
		transform-style: preserve-3d;
	}
	.half.left {
		left: 0;
		width: calc(var(--seam) + 1px);
		transform-origin: 0 50%;
		transform: translateX(calc(var(--o) * var(--w) * -1)) rotateY(calc(var(--a) * -1));
	}
	.half.right {
		left: var(--seam);
		right: 0;
		transform-origin: 100% 50%;
		transform: translateX(calc(var(--o) * var(--w))) rotateY(var(--a));
	}
	.sheet {
		position: absolute;
		inset: 0;
		overflow: hidden;
		background: radial-gradient(120% 90% at 50% 45%, #0f3d2e 40%, #0b2f24 100%);
		box-shadow:
			inset 0 1px 0 var(--line),
			inset 0 -1px 0 var(--line);
	}
	/* Both halves draw the whole map at the panel's scale; the right one shifts it so they meet. */
	.map {
		margin-top: calc(var(--m) * -1);
	}
	.right .map,
	.right .band {
		margin-left: calc(var(--seam) * -1);
	}
	/* Light from the upper left: the left half turns toward it and catches a sheen, the right half
	   turns away and darkens. */
	.shade {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}
	.left .shade {
		background: var(--cool-b);
		mix-blend-mode: screen;
		opacity: calc(sin(var(--a)) * 0.1);
	}
	.right .shade {
		background: #020806;
		opacity: calc(sin(var(--a)) * 0.62);
	}
	/*
	 * The free edge, a strip as deep as the folded paper (two layers with a crease line between),
	 * standing back from the face; edge on (and unseen) while the map lies flat, it widens as the half
	 * turns. Two art pixels deep, so near edge on it reads as paper thickness, not a bar, and leaves the
	 * frame a frame or so after the face. The left half's edge faces away from the light, in shade;
	 * the right half's faces it and is lit exactly like the lit face (paper tone plus the same sheen),
	 * never brighter.
	 */
	.rim {
		position: absolute;
		top: 0;
		bottom: 0;
		width: calc(var(--u) * 2);
	}
	.left .rim {
		left: calc(100% - 1px);
		transform-origin: 0 50%;
		transform: rotateY(90deg);
		background: linear-gradient(90deg, #0b2f24 0 calc(50% - 1px), var(--bg) 0 calc(50% + 1px), #0b2f24 0);
	}
	.right .rim {
		right: 100%;
		transform-origin: 100% 50%;
		transform: rotateY(-90deg);
		background: linear-gradient(90deg, #0f3d2e 0 calc(50% - 1px), #0b2f24 0 calc(50% + 1px), #0f3d2e 0);
	}
	.right .rim::after {
		content: '';
		position: absolute;
		inset: 0;
		background: var(--cool-b);
		mix-blend-mode: screen;
		opacity: calc(sin(var(--a)) * 0.1);
	}
	/*
	 * The shadow a half casts on the code, from a light mostly in front and a little to the upper
	 * left: the face's footprint on the panel, stretched away from the light, falling a little lower,
	 * softer and fainter the higher the half lifts. It shows past the half's free edge, because the
	 * half, nearer the eye, looks wider than its footprint.
	 */
	.shadow {
		position: absolute;
		top: var(--m);
		bottom: var(--m);
		background: #020806;
		opacity: calc(0.8 * clamp(0, (0.95 - sin(var(--a))) * 4, 1));
		filter: blur(calc(sin(var(--a)) * var(--u) * 3));
	}
	.shadow.left {
		left: 0;
		width: var(--seam);
		transform-origin: 0 50%;
		transform: translateX(calc(var(--o) * var(--w) * -1)) translateY(calc(sin(var(--a)) * var(--u) * 3))
			scaleX(calc(cos(var(--a)) + 0.1 * sin(var(--a))));
	}
	.shadow.right {
		left: var(--seam);
		right: 0;
		transform-origin: 100% 50%;
		transform: translateX(calc(var(--o) * var(--w))) translateY(calc(sin(var(--a)) * var(--u) * 3))
			scaleX(calc(cos(var(--a)) - 0.1 * sin(var(--a))));
	}
	.dot {
		fill: var(--line);
	}
	.tree-a {
		fill: var(--dim);
	}
	.tree-b {
		fill: var(--line);
	}
	.tree-t {
		fill: var(--bg);
	}
	.ct {
		transform-box: view-box;
	}
	.corner-a {
		fill: var(--cool-mid);
	}
	.corner-b {
		fill: var(--dim);
	}
	.corner-t {
		fill: var(--line);
	}
	.edge {
		fill: var(--line);
	}
	.hot {
		opacity: 0;
	}
	.hot-a {
		fill: var(--cool-a);
	}
	.hot-b {
		fill: var(--cool-mid);
	}
	.flare {
		opacity: 0;
		filter: drop-shadow(0 0 calc(var(--u) * 1.5) rgba(255, 200, 100, 0.7));
	}
	.flare-a {
		fill: var(--warm-a);
	}
	.flare-b,
	.flare-t {
		fill: var(--warm-b);
	}

	/* Fog: two soft bands drifting slowly sideways, one through the square, one low. */
	.band {
		--fog: 0.16;
		position: absolute;
		left: 0;
		width: var(--w);
		height: calc(var(--u) * 14);
		overflow: hidden;
		opacity: var(--fog);
		pointer-events: none;
	}
	.band-0 {
		top: calc(var(--cy) - var(--half) + var(--u) * 8 - var(--m));
	}
	.band-1 {
		--fog: 0.2;
		top: calc(var(--h) * 0.72 - var(--m));
	}
	.drift {
		width: max-content;
		animation: drift 14s linear infinite;
	}
	.band-1 .drift {
		animation-duration: 19s;
		animation-direction: reverse;
	}
	@keyframes drift {
		to {
			transform: translateX(calc(var(--tile) * -1));
		}
	}

	/* The surveyor's string: a gold square through the four trunks, holding both halves shut. */
	.rig {
		position: absolute;
		left: var(--rx);
		top: var(--ry);
		width: 0;
		height: 0;
	}
	.string,
	.loop,
	.anchor,
	.hang {
		position: absolute;
		left: 0;
		top: 0;
		width: 0;
		height: 0;
	}
	/* One outline round the whole loop, so the pieces join without seams, then the gold glow. */
	.loop {
		--t: max(2px, calc(var(--u) * 0.67));
		filter: drop-shadow(1px 0 0 var(--warm-b)) drop-shadow(-1px 0 0 var(--warm-b)) drop-shadow(0 1px 0 var(--warm-b))
			drop-shadow(0 -1px 0 var(--warm-b)) drop-shadow(0 0 calc(var(--u) * 1.5) rgba(255, 200, 100, 0.45));
	}
	/* A piece runs from its end a to its end b, each moved by --s of its sag; it overlaps the next
	   piece by the string's width so the joints stay solid. */
	.seg {
		--x0: calc(var(--ax) + var(--adx) * var(--s));
		--y0: calc(var(--ay) + var(--ady) * var(--s));
		--x1: calc(var(--bx) + var(--bdx) * var(--s));
		--y1: calc(var(--by) + var(--bdy) * var(--s));
		position: absolute;
		left: calc(var(--x0) - var(--t) / 2);
		top: calc(var(--y0) - var(--t) / 2);
		width: calc(hypot(var(--x1) - var(--x0), var(--y1) - var(--y0)) + var(--t));
		height: var(--t);
		transform-origin: calc(var(--t) / 2) 50%;
		rotate: atan2(calc(var(--y1) - var(--y0)), calc(var(--x1) - var(--x0)));
		background: var(--warm-a);
	}
	.knot {
		position: absolute;
		width: calc(var(--u) * 3);
		height: calc(var(--u) * 3);
		margin: calc(var(--u) * -1.5) 0 0 calc(var(--u) * -1.5);
		border: var(--u) solid var(--warm-a);
		box-shadow:
			0 0 0 1px var(--warm-b),
			inset 0 0 0 1px var(--warm-b);
	}
	.tl,
	.bl {
		left: calc(var(--half) * -1);
	}
	.tr,
	.br {
		left: var(--half);
	}
	.tl,
	.tr {
		top: calc(var(--half) * -1);
	}
	.bl,
	.br {
		top: var(--half);
	}
	/* The jar hangs from the top right knot, with the tag hanging from the jar. */
	.anchor {
		left: var(--half);
		top: calc(var(--half) * -1 + var(--u) * 1.5);
	}
	.column {
		position: absolute;
		top: 0;
		left: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		transform: translateX(-50%);
	}
	.thread {
		width: max(1px, calc(var(--u) / 3));
		height: calc(var(--u) * 2);
		background: var(--warm-b);
	}
	.thread.short {
		height: calc(var(--u) * 1.5);
	}
	.jar {
		filter: drop-shadow(0 0 var(--u) rgba(154, 216, 255, 0.35));
	}
	.jar-l {
		fill: var(--warm-b);
	}
	.jar-n {
		fill: var(--warm-a);
	}
	.jar-g {
		fill: var(--cool-b);
	}
	.jar-m {
		fill: var(--cool-mid);
		opacity: 0.8;
	}
	/* Opaque, so the string behind it never runs through the words. */
	.tag {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 1px;
		padding: calc(var(--u) * 1) calc(var(--u) * 2.5);
		font-family: var(--pixel);
		font-size: clamp(15px, 5.2cqmin, 21.6px);
		line-height: 1;
		white-space: nowrap;
		background: var(--bg);
		border: 1px solid var(--warm-b);
		box-shadow: 0 0 calc(var(--u) * 2) rgba(255, 159, 90, 0.25);
	}
	.tag .dim {
		font-size: 0.8em;
	}

	/* Hover: the string pulls, so the four trees lean in on their tied trunks and brighten. */
	@media (prefers-reduced-motion: no-preference) {
		.ct {
			transition: transform 0.2s var(--ease-out);
		}
		.hot {
			transition: opacity 0.2s var(--ease-out);
		}
		:global(.present:hover) .ct {
			transform: skewX(calc(var(--dir) * -5deg));
		}
		:global(.present:hover) .hot {
			opacity: 1;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.drift {
			animation: none;
		}
	}

	/*
	 * The unwrap, 1400 ms; keyframe shares are ms / 14.
	 * Anticipation, all of it inside the first third (0 to 460):
	 *   0 to 150     the four corner trees flare gold (quiet)
	 *   0 to 80      wind up: the string pulls and the trees lean in on their tied trunks
	 *   80 to 140    the string lifts off the trunks (it grows and casts a shadow); the trees spring back
	 *   80 to 280    it rises up and over the crowns, the way a loop comes off its pegs
	 *   110 to 270   it twists to a 45 deg diamond, past to 47 and back
	 *   220 to 320   the diamond hangs above the trees and goes slack, every side sagging under the jar's
	 *                gravity, clear of all four crowns; the jar swings and settles
	 *   320 to 460   the weight takes it: string, jar and tag drop out of the frame, gone before the
	 *                halves move
	 * Main action and follow through:
	 *   460 to 1340  the halves swing open toward the reader (main action), showing their keystone, free
	 *                edge, shading and shadow; from 1200 they slide out past the panel's edges, so face and
	 *                rim leave together
	 *   460 to 640   the panel under the map opens from the seam (quiet)
	 *   500 to 900   the fog on them thins in the draft
	 */
	.opening .flare {
		animation: flare 1.4s var(--ease-out) both;
	}
	@keyframes flare {
		0% {
			opacity: 0;
		}
		10.714%,
		100% {
			opacity: 1;
		}
	}

	/* No 0% frame: the lean starts from wherever hover left it. */
	.opening .ct {
		animation: tug 1.4s var(--ease-out) both;
	}
	@keyframes tug {
		5.714% {
			transform: skewX(calc(var(--dir) * -12deg));
			animation-timing-function: ease-in-out;
		}
		12.143% {
			transform: skewX(calc(var(--dir) * 3deg));
			animation-timing-function: ease-in-out;
		}
		17.857%,
		100% {
			transform: skewX(0deg);
		}
	}

	.opening .string {
		animation:
			lift 1.4s both,
			rise 1.4s both,
			twist 1.4s both;
	}
	@keyframes lift {
		0%,
		5.714% {
			scale: 1;
			filter: drop-shadow(0 0 0 rgba(2, 8, 6, 0));
			animation-timing-function: var(--ease-out);
		}
		10%,
		100% {
			scale: 1.04;
			filter: drop-shadow(calc(var(--u) * 1.5) calc(var(--u) * 2) 0 rgba(2, 8, 6, 0.55));
		}
	}
	/* Up and over the crowns: the loop rises as it comes off, ending high enough to hang clear of them. */
	@keyframes rise {
		0%,
		5.714% {
			translate: 0 0;
			animation-timing-function: var(--ease-out);
		}
		20%,
		100% {
			translate: 0 calc(var(--half) * var(--rise) * -1);
		}
	}
	@keyframes twist {
		0%,
		7.857% {
			rotate: 0deg;
			animation-timing-function: cubic-bezier(0.45, 0, 0.25, 1);
		}
		15.714% {
			rotate: 47deg;
			animation-timing-function: ease-in-out;
		}
		19.286%,
		100% {
			rotate: 45deg;
		}
	}
	/*
	 * The jar keeps hanging: it turns back by what the string turned, plus a lagging swing (it hangs
	 * at 0, 10, 3 and 0 deg, settling without swinging back through the middle). Its frames share the
	 * twist's times and curves, so the two add up smoothly. It also undoes the lift's growth, so the
	 * tag never changes size.
	 */
	.opening .hang {
		animation:
			hang 1.4s both,
			hang-size 1.4s both;
	}
	@keyframes hang {
		0%,
		7.857% {
			rotate: 0deg;
			animation-timing-function: cubic-bezier(0.45, 0, 0.25, 1);
		}
		15.714% {
			rotate: -37deg;
			animation-timing-function: ease-in-out;
		}
		19.286% {
			rotate: -42deg;
			animation-timing-function: ease-in-out;
		}
		21.429%,
		100% {
			rotate: -45deg;
		}
	}
	@keyframes hang-size {
		0%,
		5.714% {
			scale: 1;
			animation-timing-function: var(--ease-out);
		}
		10%,
		100% {
			scale: 0.9615;
		}
	}
	/* Slack: once the diamond lands, every side sags under the jar's gravity (see slackLoop). */
	.opening .loop {
		animation: slack 1.4s both;
	}
	@keyframes slack {
		0%,
		15.714% {
			--s: 0;
			animation-timing-function: var(--ease-out);
		}
		22.143%,
		100% {
			--s: 1;
		}
	}
	/* The whole loop is below the frame at 460, when the halves start to turn. */
	.opening .rig {
		animation: drop 1.4s both;
	}
	@keyframes drop {
		0%,
		22.857% {
			translate: 0 0;
			animation-timing-function: cubic-bezier(0.55, 0, 1, 0.45);
		}
		32.857%,
		100% {
			translate: 0 var(--drop);
		}
	}

	/*
	 * A gatefold opens toward the reader. This curve moves each half's free edge steadily outward, as
	 * seen from the middle, from a slow start, so the readable range takes most of the swing; mid swing
	 * (45 deg) falls at about 1010 ms. From 1200 the halves also slide outward, gathering speed, so the
	 * face's free edge leaves the frame at about 1270 and the rim behind it a frame or so later, instead
	 * of the rim lingering as a bar at the panel's edge.
	 */
	.opening .stage {
		animation:
			swing 1.4s both,
			slide 1.4s both;
	}
	@keyframes swing {
		0%,
		32.857% {
			--a: 0deg;
			animation-timing-function: cubic-bezier(0.3, 0.25, 0.7, 0.9);
		}
		100% {
			--a: 72deg;
		}
	}
	@keyframes slide {
		0%,
		85.714% {
			--o: 0;
			animation-timing-function: cubic-bezier(0.55, 0, 1, 0.45);
		}
		100% {
			--o: 0.3;
		}
	}
	/* The panel under the map opens from the seam just ahead of the halves, as the code powers on. */
	.opening .table {
		animation: table 1.4s both;
	}
	@keyframes table {
		0%,
		32.857% {
			clip-path: inset(0 0 0 0);
			animation-timing-function: cubic-bezier(0.55, 0, 1, 0.45);
		}
		45.714%,
		100% {
			clip-path: inset(0 50% 0 50%);
		}
	}
	.opening .band {
		animation: thin 1.4s both;
	}
	@keyframes thin {
		0%,
		35.714% {
			opacity: var(--fog);
			animation-timing-function: var(--ease-out);
		}
		64.286%,
		100% {
			opacity: 0;
		}
	}
</style>


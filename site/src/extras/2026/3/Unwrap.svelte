<script lang="ts">
	import type { UnwrapProps } from '#lib/extras.js';

	/**
	 * Day 3, Foggy Forest: the code is wrapped in the Elves' folded tree map, held shut by a gold
	 * surveyor's string tied round four trees that make a square, with a petrichor jar and its tag
	 * hanging from the middle of the square's lower side. Unwrapping lifts the string off the trunks and
	 * twists it from a square into a diamond (the part 2 tilt), the jar sliding down to the diamond's
	 * lowest corner; the diamond holds, hangs there slack for a beat, then drops with the jar. Freed, the
	 * map's two halves swing open toward the reader on their outer creases like a gatefold, hold half
	 * open, and leave past the panel's edges, the fog on them thinning in the draft, while the code
	 * powers on behind.
	 *
	 * Everything is drawn in whole art pixels sized from the panel, so it stays crisp at any width.
	 */
	let { opening, onopened, compact = false }: UnwrapProps = $props();

	/**
	 * The string's keyframes are shares of a 3500 ms timeline (ms / 35), the gatefold's of a 2737 ms
	 * one (ms / 27.37); both start together. The map has left the panel by about 2620 ms at both
	 * sizes, so the scene hands over to the code then, with no still tail.
	 */
	const OPEN_MS = 2630;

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
	/** The tag's size as laid out, so the forest keeps clear of the jar and tag below the square. */
	let tagW = $state(0);
	let tagH = $state(0);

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

		// The jar and tag hang straight down from the middle of the square's lower side, centred on
		// the seam: a thread, the jar, a short thread, then the tag (see .column).
		const tagTop = cy + half;
		const tagBottom = tagTop + Math.round(12.5 * u) + tagH;
		const tagHalf = Math.max(4 * u, tagW / 2);
		// A tree (trunk top at x, y) spans 2 art pixels left and 3 right of it, 5 up and 2 down.
		const underTag = (x: number, y: number) =>
			x + 3 * u > seam - tagHalf - cell && x - 2 * u < seam + tagHalf + cell && y + 2 * u > tagTop && y - 5 * u < tagBottom + 2 * u;
		const floor = h - Math.max(cell, inset + 2 * u);
		// The drop column: everything the falling string, jar and tag sweep, from the slack diamond's
		// top corner down out of the frame, as wide as its side corners (lifted, with glow and shadow)
		// or the tag. No resting tree stands in it but the four corner trees, which the string falls
		// behind (see .front).
		const reach = Math.max(Math.ceil(half * 1.04 * Math.SQRT2) + 3 * u, tagHalf + u);
		const dropTop = cy - Math.round((RISE + 1.04 * Math.SQRT2) * half) - 3 * u;
		const inDrop = (x: number, y: number) => x + 3 * u > seam - reach - u && x - 2 * u < seam + reach + u && y + 2 * u > dropTop;

		// The neat row: up to five trees in the lower left, where the fog drifts, beside the drop column
		// and a cell below the tag. Two cells apart where four or more fit, else one, so on a narrow
		// panel it still reads as a row.
		const below = rows.find((y) => y - 5 * u >= tagBottom + cell && y < floor);
		const rowY = below ?? rows.filter((y) => y < floor && y > tagTop).at(-1) ?? floor;
		const first = Math.ceil((reach + 5 * u) / cell);
		// A tree spans 2 art pixels left of its trunk; keep one more clear of the panel's edge.
		const fit = (step: number) => Math.min(5, Math.floor((seam - first * cell - 3 * u) / (step * cell)) + 1);
		const step = fit(2) >= 4 ? 2 : 1;
		const neat = new Set<string>();
		for (let k = 0; k < fit(step); k++) neat.add(`${seam - (first + step * k) * cell},${rowY}`);

		// Scattered trees, kept clear of the square, the jar and tag, the seam and the edges.
		const scattered: Layers = {};
		const clear = (x: number, y: number) =>
			x < cell * 1.5 ||
			x > w - cell * 1.5 ||
			y < Math.max(cell * 2, inset + cell) ||
			y > floor ||
			Math.abs(x - seam) < cell * 1.5 ||
			underTag(x, y) ||
			inDrop(x, y) ||
			(x > seam - half - 2 * cell && x < seam + half + 2 * cell && y > cy - half - 2 * cell && y < cy + half + 2 * cell);
		for (const x of cols)
			for (const y of rows) {
				const lone = hash(Math.round(x / cell), Math.round(y / cell)) < 80;
				const inRow = neat.has(`${x},${y}`);
				if ((lone && !clear(x, y) && Math.abs(y - rowY) > cell) || inRow) sprite(TREE, at(x), y, u, scattered);
			}

		// The four corner trees, the present's knot. Each leans on its own, pivoting where the string is
		// tied (the middle of its upper trunk pixel), so the knot never leaves the trunk.
		const trees: { key: string; dir: number; x: number; y: number; paths: Layers }[] = [];
		const front: Layers = {};
		for (const x of [seam - half, seam + half])
			for (const y of [cy - half, cy + half]) {
				const paths: Layers = {};
				sprite(CORNER, at(x), y, u, paths);
				sprite(CORNER, at(x), y, u, front);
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
			front,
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
							{#if !compact}<span class="tag" bind:offsetWidth={tagW} bind:offsetHeight={tagH}><span class="gt-warm">unwrap the code</span><span class="dim">spoilers inside</span></span>{/if}
						</span>
					</span>
				</span>
			</div>
		</div>
		<!--
			The four corner trees again, flared, in front of the string while it drops: it falls behind
			them, seen dimmed through them, instead of across them. Pixel for pixel the trees on the map,
			so it shows only where the string is.
		-->
		<svg class="front" width={w} height={h} viewBox="0 0 {w} {h}">
			<path class="flare-a" d={scene.front.a} />
			<path class="flare-b" d={scene.front.b} />
			<path class="flare-t" d={scene.front.t} />
		</svg>
	{/if}
</div>

<style>
	/* The halves' opening angle and the string's slack, animated so everything else can follow them. */
	@property --a {
		syntax: '<angle>';
		inherits: true;
		initial-value: 0deg;
	}
	/* The string's twist, read by the string, the jar's hanger and the jar. */
	@property --tw {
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
	/*
	 * The jar hangs from the middle of the square's lower side, on the seam, with the tag hanging from
	 * the jar, like the default present's tag under its knot. Its thread is looped over the string, so
	 * when the square tilts it slides down the lower side to the diamond's lowest corner.
	 */
	.anchor {
		left: 0;
		top: var(--half);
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
	 * The unwrap, 2630 ms. The string's keyframe shares are ms / 35 (a 3500 ms timeline, all of it
	 * done by 1167); the gatefold's are ms / 27.37 (a 2737 ms timeline, cut at the hand over). Each
	 * stage gets its own moment, and the key poses (the taut diamond, the slack diamond, the half open
	 * map) hold long enough to be seen.
	 * Anticipation (0 to 170):
	 *   0 to 200      the four corner trees flare gold (quiet)
	 *   0 to 90       wind up: the string pulls and the trees lean in on their tied trunks
	 * Main action, first part, the release (90 to 1167): the string slips off, its own staged act:
	 *   90 to 170     the string lifts off the trunks (it grows and casts a shadow); the trees spring back
	 *   90 to 320     it rises up and over the crowns, the way a loop comes off its pegs
	 *   110 to 400    rising, it twists to a 45 deg diamond, past to 47 and back; the jar slides down the
	 *                 lower side, staying right under the centre, and reaches the lowest corner
	 *   400 to 640    hold: the taut diamond
	 *   640 to 740    it goes slack, every side sagging under the jar's gravity, clear of all four crowns
	 *   740 to 960    hold: the slack diamond
	 *   960 to 1167   the weight takes it: string, jar and tag drop out of the frame, behind the corner
	 *                 trees (seen dimmed through them), gone before the halves move
	 * The gatefold (1167 to 2630), quicker than the string so the opening reads as one confident move:
	 *   1167 to 1687  the halves swing open toward the reader to 46 deg, the visual midpoint of the swing
	 *   1687 to 1887  hold: half open, drifting on to 50 deg, keystone, free edge, shading and shadow seen
	 *   1887 to 2630  they swing on toward 72 deg, the free edges leaving the frame near the end; from 2465
	 *                 they also slide out past the panel's edges, so face and rim leave together; the map
	 *                 is gone at about 2620 and `onopened` comes at 2630
	 *   1167 to 1367  the panel under the map opens from the seam (quiet)
	 *   1200 to 1855  the fog on them thins in the draft
	 */
	.opening .flare {
		animation: flare 3.5s var(--ease-out) both;
	}
	@keyframes flare {
		0% {
			opacity: 0;
		}
		5.714%,
		100% {
			opacity: 1;
		}
	}

	/* No 0% frame: the lean starts from wherever hover left it. */
	.opening .ct {
		animation: tug 3.5s var(--ease-out) both;
	}
	@keyframes tug {
		2.571% {
			transform: skewX(calc(var(--dir) * -12deg));
			animation-timing-function: ease-in-out;
		}
		5.143% {
			transform: skewX(calc(var(--dir) * 3deg));
			animation-timing-function: ease-in-out;
		}
		7.143%,
		100% {
			transform: skewX(0deg);
		}
	}

	.string {
		rotate: var(--tw);
	}
	.opening .string {
		animation:
			lift 3.5s both,
			rise 3.5s both,
			twist 3.5s both;
	}
	@keyframes lift {
		0%,
		2.571% {
			scale: 1;
			filter: drop-shadow(0 0 0 rgba(2, 8, 6, 0));
			animation-timing-function: var(--ease-out);
		}
		4.857%,
		100% {
			scale: 1.04;
			filter: drop-shadow(calc(var(--u) * 1.5) calc(var(--u) * 2) 0 rgba(2, 8, 6, 0.55));
		}
	}
	/* Up and over the crowns: the loop rises as it comes off, ending high enough to hang clear of them. */
	@keyframes rise {
		0%,
		2.571% {
			translate: 0 0;
			animation-timing-function: var(--ease-out);
		}
		9.143%,
		100% {
			translate: 0 calc(var(--half) * var(--rise) * -1);
		}
	}
	/* The twist turns --tw, so the jar's hanger and the jar itself can follow the string's angle. */
	@keyframes twist {
		0%,
		3.143% {
			--tw: 0deg;
			animation-timing-function: cubic-bezier(0.45, 0, 0.25, 1);
		}
		9.714% {
			--tw: 47deg;
			animation-timing-function: ease-in-out;
		}
		11.429%,
		100% {
			--tw: 45deg;
		}
	}
	/*
	 * The jar keeps hanging straight under the square's centre as it turns: its thread, looped over
	 * the lower side, slides along it by half * tan(angle), which is the point of that side straight
	 * below the centre, and so reaches the corner just as the square becomes a diamond. The jar turns
	 * back by what the string turned, so it stays upright, and it undoes the lift's growth, so the tag
	 * never changes size.
	 */
	.anchor {
		translate: calc(var(--half) * min(1, tan(var(--tw)))) 0;
	}
	.hang {
		rotate: calc(var(--tw) * -1);
	}
	.opening .hang {
		animation: hang-size 3.5s both;
	}
	@keyframes hang-size {
		0%,
		2.571% {
			scale: 1;
			animation-timing-function: var(--ease-out);
		}
		4.857%,
		100% {
			scale: 0.9615;
		}
	}
	/* Slack: after the taut diamond's hold, every side sags under the jar's gravity (see slackLoop). */
	.opening .loop {
		animation: slack 3.5s both;
	}
	@keyframes slack {
		0%,
		18.286% {
			--s: 0;
			animation-timing-function: var(--ease-out);
		}
		21.143%,
		100% {
			--s: 1;
		}
	}
	/* After the slack diamond's hold it falls; the whole loop is below the frame at 1167, when the
	   halves start to turn. */
	.opening .rig {
		animation: drop 3.5s both;
	}
	@keyframes drop {
		0%,
		27.429% {
			translate: 0 0;
			animation-timing-function: cubic-bezier(0.55, 0, 1, 0.45);
		}
		33.333%,
		100% {
			translate: 0 var(--drop);
		}
	}

	.front {
		position: absolute;
		inset: 0;
		opacity: 0;
		pointer-events: none;
	}
	/* Only while the string drops; the switch happens with nothing under the trees, so it is unseen. */
	.opening .front {
		animation: front 3.5s step-end both;
	}
	@keyframes front {
		0% {
			opacity: 0;
		}
		27.429% {
			opacity: 0.6;
		}
		33.333%,
		100% {
			opacity: 0;
		}
	}

	/*
	 * A gatefold opens toward the reader. It starts slowly under the paper's weight and eases into a
	 * hold at the swing's visual midpoint (46 to 50 deg, where each free edge has covered half its way
	 * to the panel's edge, as seen from the middle), so the half open map is seen. Then it swings on;
	 * the free edges leave the frame at about 67 deg. From 2465 the halves also slide outward,
	 * gathering speed, so the rim behind each face leaves a frame or so after it instead of lingering
	 * as a bar at the panel's edge.
	 */
	.opening .stage {
		animation:
			swing 2.737s both,
			slide 2.737s both;
	}
	@keyframes swing {
		0%,
		42.638% {
			--a: 0deg;
			animation-timing-function: cubic-bezier(0.45, 0, 0.3, 1);
		}
		61.637% {
			--a: 46deg;
			animation-timing-function: ease-in-out;
		}
		68.944% {
			--a: 50deg;
			animation-timing-function: cubic-bezier(0.4, 0, 0.9, 0.7);
		}
		100% {
			--a: 72deg;
		}
	}
	@keyframes slide {
		0%,
		90.062% {
			--o: 0;
			animation-timing-function: cubic-bezier(0.55, 0, 1, 0.45);
		}
		100% {
			--o: 0.3;
		}
	}
	/* The panel under the map opens from the seam just ahead of the halves, as the code powers on. */
	.opening .table {
		animation: table 2.737s both;
	}
	@keyframes table {
		0%,
		42.638% {
			clip-path: inset(0 0 0 0);
			animation-timing-function: cubic-bezier(0.55, 0, 1, 0.45);
		}
		49.945%,
		100% {
			clip-path: inset(0 50% 0 50%);
		}
	}
	.opening .band {
		animation: thin 2.737s both;
	}
	@keyframes thin {
		0%,
		43.844% {
			opacity: var(--fog);
			animation-timing-function: var(--ease-out);
		}
		67.775%,
		100% {
			opacity: 0;
		}
	}
</style>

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
			if (x > cell && rowY < h - cell) neat.add(`${x},${rowY}`);
		}

		// Scattered trees, kept clear of the square, the jar and tag, the seam and the edges.
		const scattered: Layers = {};
		const clear = (x: number, y: number) =>
			x < cell * 1.5 ||
			x > w - cell * 1.5 ||
			y < cell * 2 ||
			y > h - cell ||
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
			seam,
			half,
			cy,
			/** The square's centre, on the trunks' centres, where the string's sides run. */
			rx: at(seam) + u / 2,
			ry: cy + u / 2,
			dots,
			scattered,
			trees,
			jar,
			/** Far enough down that the string, jar and tag have left the frame. */
			drop: h - cy + 2 * half + 30 * u,
			/** One fog tile: the band drifts by exactly this much per loop, so the loop has no seam. */
			tile: Math.max(cell * 8, Math.round(w / 1.6 / cell) * cell),
			fog: fogTile(Math.max(cell * 8, Math.round(w / 1.6 / cell) * cell), u)
		};
	});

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
	style:--w="{w}px"
	style:--seam="{scene.seam}px"
	style:--half="{scene.half}px"
	style:--rx="{scene.rx}px"
	style:--ry="{scene.ry}px"
	style:--cy="{scene.cy}px"
	style:--drop="{scene.drop}px"
	style:--tile="{scene.tile}px"
	style:--depth="{Math.round(w * 1.2)}px"
	aria-hidden="true"
>
	<div class="stage">
		<div class="half left">
			<div class="sheet">{#if w}{@render half()}{/if}</div>
		</div>
		<div class="half right">
			<div class="sheet">{#if w}{@render half()}{/if}</div>
		</div>
	</div>

	{#if w}
		<div class="rig">
			<div class="string">
				<!-- Each side is two halves pivoting on the corners, so the string can go slack. -->
				<span class="loop">
					{#each [0, 90, 180, 270] as turn (turn)}
						<span class="side" style:rotate="{turn}deg"><span class="seg a"></span><span class="seg b"></span></span>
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

	/* The map: two halves of one sheet, folded shut along the seam. */
	.stage {
		position: absolute;
		inset: 0;
		perspective: var(--depth);
		perspective-origin: 50% 50%;
	}
	.half {
		position: absolute;
		top: 0;
		bottom: 0;
		overflow: hidden;
	}
	.left {
		left: 0;
		width: calc(var(--seam) + 1px);
		transform-origin: 0 50%;
	}
	.right {
		left: var(--seam);
		right: 0;
		transform-origin: 100% 50%;
	}
	.sheet {
		position: absolute;
		inset: 0;
		background: radial-gradient(120% 90% at 50% 45%, #0f3d2e 40%, #0b2f24 100%);
	}
	/* Both halves draw the whole map; the right one shifts it so the two meet at the seam. */
	.right .map,
	.right .band {
		margin-left: calc(var(--seam) * -1);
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
		top: calc(var(--cy) - var(--half) + var(--u) * 8);
	}
	.band-1 {
		--fog: 0.2;
		top: 72%;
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
	.side,
	.anchor,
	.hang {
		position: absolute;
		left: 0;
		top: 0;
		width: 0;
		height: 0;
	}
	.loop {
		--t: max(2px, calc(var(--u) * 0.67));
		filter: drop-shadow(0 0 calc(var(--u) * 1.5) rgba(255, 200, 100, 0.45));
	}
	.seg {
		position: absolute;
		top: calc(var(--half) * -1 - var(--t) / 2);
		width: calc(var(--half) * 1.03 + var(--t) / 2);
		height: var(--t);
		background: var(--warm-a);
		box-shadow: 0 0 0 1px var(--warm-b);
	}
	.a {
		left: calc(var(--half) * -1 - var(--t) / 2);
		transform-origin: calc(var(--t) / 2) 50%;
	}
	.b {
		left: calc(var(--half) * -0.03);
		transform-origin: calc(100% - var(--t) / 2) 50%;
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
	 *   0 to 150     the four corner trees flare gold (quiet)
	 *   0 to 100     wind up: the string pulls and the trees lean in on their tied trunks
	 *   100 to 170   the string lifts off the trunks (it grows and casts a shadow); the trees spring back
	 *   140 to 340   it twists to a 45 deg diamond, past to 47 and back
	 *   270 to 410   the diamond hangs centred on the trees and goes slack; the jar swings and settles
	 *   410 to 610   the weight takes it: string, jar and tag drop out of the frame
	 *   460 to 1390  the halves swing open toward the reader and out past the panel's edges (main action)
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
		7.143% {
			transform: skewX(calc(var(--dir) * -12deg));
			animation-timing-function: ease-in-out;
		}
		16.429% {
			transform: skewX(calc(var(--dir) * 3deg));
			animation-timing-function: ease-in-out;
		}
		23.571%,
		100% {
			transform: skewX(0deg);
		}
	}

	.opening .string {
		animation:
			lift 1.4s both,
			twist 1.4s both;
	}
	@keyframes lift {
		0%,
		7.143% {
			scale: 1;
			filter: drop-shadow(0 0 0 rgba(2, 8, 6, 0));
			animation-timing-function: var(--ease-out);
		}
		12.143%,
		100% {
			scale: 1.04;
			filter: drop-shadow(calc(var(--u) * 1.5) calc(var(--u) * 2) 0 rgba(2, 8, 6, 0.55));
		}
	}
	@keyframes twist {
		0%,
		10% {
			rotate: 0deg;
			animation-timing-function: cubic-bezier(0.45, 0, 0.25, 1);
		}
		19.286% {
			rotate: 47deg;
			animation-timing-function: ease-in-out;
		}
		24.286%,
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
		10% {
			rotate: 0deg;
			animation-timing-function: cubic-bezier(0.45, 0, 0.25, 1);
		}
		19.286% {
			rotate: -37deg;
			animation-timing-function: ease-in-out;
		}
		24.286% {
			rotate: -42deg;
			animation-timing-function: ease-in-out;
		}
		29.286%,
		100% {
			rotate: -45deg;
		}
	}
	@keyframes hang-size {
		0%,
		7.143% {
			scale: 1;
			animation-timing-function: var(--ease-out);
		}
		12.143%,
		100% {
			scale: 0.9615;
		}
	}
	/* Slack: each side's two halves sag toward the middle. */
	.opening .a {
		animation: slack-a 1.4s both;
	}
	.opening .b {
		animation: slack-b 1.4s both;
	}
	@keyframes slack-a {
		0%,
		19.286% {
			rotate: 0deg;
			animation-timing-function: var(--ease-out);
		}
		28.571%,
		100% {
			rotate: 10deg;
		}
	}
	@keyframes slack-b {
		0%,
		19.286% {
			rotate: 0deg;
			animation-timing-function: var(--ease-out);
		}
		28.571%,
		100% {
			rotate: -10deg;
		}
	}
	.opening .rig {
		animation: drop 1.4s both;
	}
	@keyframes drop {
		0%,
		29.286% {
			translate: 0 0;
			animation-timing-function: cubic-bezier(0.55, 0, 1, 0.45);
		}
		43.571%,
		100% {
			translate: 0 var(--drop);
		}
	}

	/*
	 * A gatefold opens toward the reader. Seen from the middle, a half's free edge leaves the panel at
	 * about 68.5 deg; this curve moves that edge steadily outward from a slow start and out of the
	 * frame at about 1390 ms, so the readable range takes the whole swing.
	 */
	.opening .left {
		animation: swing-left 1.4s both;
	}
	.opening .right {
		animation: swing-right 1.4s both;
	}
	@keyframes swing-left {
		0%,
		32.857% {
			transform: rotateY(0deg);
			filter: brightness(1);
			animation-timing-function: cubic-bezier(0.3, 0.25, 0.7, 0.9);
		}
		100% {
			transform: rotateY(-69deg);
			filter: brightness(0.8);
		}
	}
	@keyframes swing-right {
		0%,
		32.857% {
			transform: rotateY(0deg);
			filter: brightness(1);
			animation-timing-function: cubic-bezier(0.3, 0.25, 0.7, 0.9);
		}
		100% {
			transform: rotateY(69deg);
			filter: brightness(0.8);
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


<script lang="ts">
	import type { UnwrapProps } from '#lib/extras.js';

	/**
	 * Day 3, Foggy Forest: the code is wrapped in the Elves' folded tree map, held shut by a gold
	 * surveyor's string looped round four trees that make a square. Unwrapping twists the string from a
	 * square into a diamond (the part 2 tilt) until it slips off the trunks and drops with its petrichor
	 * jar; freed, the map's two halves swing open on their outer creases like a gatefold, overshoot, settle
	 * and slide away, while the draft pushes the fog off and the code powers on behind.
	 *
	 * Everything is drawn in whole art pixels sized from the panel, so it stays crisp at any width.
	 */
	let { opening, onopened }: UnwrapProps = $props();

	/** The whole scene; every keyframe below is a share of it (ms / 16). */
	const OPEN_MS = 1600;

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

		// The four corner trees, the present's knot.
		const corner: Layers = {};
		for (const x of [seam - half, seam + half]) for (const y of [cy - half, cy + half]) sprite(CORNER, at(x), y, u, corner);

		const jar: Layers = {};
		pixels(JAR, 0, 0, u, jar);

		return {
			u,
			seam,
			half,
			cy,
			dots,
			scattered,
			corner,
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

{#snippet map()}
	<svg width={w} height={h} viewBox="0 0 {w} {h}" aria-hidden="true">
		<path class="dot" d={scene.dots} />
		<path class="tree-a" d={scene.scattered.a} />
		<path class="tree-b" d={scene.scattered.b} />
		<path class="tree-t" d={scene.scattered.t} />
		<g class="corner">
			<path class="corner-a" d={scene.corner.a} />
			<path class="corner-b" d={scene.corner.b} />
			<path class="corner-t" d={scene.corner.t} />
		</g>
		<g class="corner hot">
			<path class="hot-a" d={scene.corner.a} />
			<path class="hot-b" d={scene.corner.b} />
		</g>
		<g class="corner flare">
			<path class="flare-a" d={scene.corner.a} />
			<path class="flare-b" d={scene.corner.b} />
			<path class="flare-t" d={scene.corner.t} />
		</g>
		<!-- The thin lighter edge each half shows along the fold. -->
		<rect class="edge" x={scene.seam - scene.u} y="0" width={scene.u} height={h} />
		<rect class="edge" x={scene.seam} y="0" width={scene.u} height={h} />
	</svg>
{/snippet}

<div
	class="unwrap"
	class:opening
	bind:clientWidth={w}
	bind:clientHeight={h}
	style:--u="{scene.u}px"
	style:--seam="{scene.seam}px"
	style:--half="{scene.half}px"
	style:--cy="{scene.cy}px"
	style:--drop="{scene.drop}px"
	style:--tile="{scene.tile}px"
	style:--depth="{Math.max(700, Math.round(w * 1.2))}px"
	aria-hidden="true"
>
	<div class="stage">
		<div class="half left">
			<div class="sheet">{#if w}{@render map()}{/if}</div>
		</div>
		<div class="half right">
			<div class="sheet">{#if w}{@render map()}{/if}</div>
		</div>
	</div>

	{#if w}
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

		<div class="rig">
			<div class="tight">
				<div class="string">
					<span class="loop"></span>
					{#each ['tl', 'tr', 'bl', 'br'] as at (at)}
						<span class="knot {at}"></span>
					{/each}
					<span class="anchor">
						<span class="hang">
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
				</div>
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
	.left .sheet {
		transform-origin: 100% 50%;
	}
	.right .sheet {
		transform-origin: 0 50%;
	}
	.right svg {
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

	/* Fog: two soft bands drifting slowly sideways, one low, one behind the tag. */
	.band {
		position: absolute;
		left: 0;
		right: 0;
		height: calc(var(--u) * 14);
		overflow: hidden;
		opacity: 0.16;
		pointer-events: none;
	}
	.band-0 {
		top: calc(var(--cy) - var(--half) + var(--u) * 8);
	}
	.band-1 {
		top: 72%;
		opacity: 0.2;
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

	/* The surveyor's string: a gold square round the four trunks, holding both halves shut. */
	.rig {
		position: absolute;
		left: var(--seam);
		top: var(--cy);
		width: 0;
		height: 0;
	}
	.tight,
	.string,
	.anchor,
	.hang {
		position: absolute;
		left: 0;
		top: 0;
		width: 0;
		height: 0;
	}
	.tight {
		transition: transform 0.2s var(--ease-out);
	}
	.loop {
		--t: max(2px, calc(var(--u) * 0.67));
		position: absolute;
		left: calc(var(--half) * -1 - var(--t) / 2);
		top: calc(var(--half) * -1 - var(--t) / 2);
		width: calc(var(--half) * 2 + var(--t));
		height: calc(var(--half) * 2 + var(--t));
		border: var(--t) solid var(--warm-a);
		box-shadow:
			0 0 0 1px var(--warm-b),
			inset 0 0 0 1px var(--warm-b),
			0 0 calc(var(--u) * 2) rgba(255, 200, 100, 0.45);
	}
	/* Where the string loops round a trunk. */
	.knot {
		position: absolute;
		width: calc(var(--u) * 2);
		height: calc(var(--u) * 2);
		margin: calc(var(--u) * -1) 0 0 calc(var(--u) * -1);
		background: var(--warm-a);
		box-shadow: 0 0 0 1px var(--warm-b);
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
	.anchor {
		left: var(--half);
		top: calc(var(--half) * -1);
	}
	/* The jar hangs from the top right corner, with the tag hanging from the jar. */
	.hang {
		display: flex;
		flex-direction: column;
		align-items: center;
		width: auto;
		height: auto;
		transform: translateX(-50%);
		transform-origin: 50% 0;
	}
	.thread {
		width: max(1px, calc(var(--u) / 3));
		height: calc(var(--u) * 3);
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

	@media (prefers-reduced-motion: no-preference) {
		.hot {
			transition: opacity 0.2s var(--ease-out);
		}
		:global(.present:hover) .tight {
			transform: scale(0.975);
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
	 * The unwrap, 1600 ms; keyframe shares are ms / 16.
	 *   0 to 160    the four corner trees flare gold
	 *   60 to 300   the string winds back 6 deg, the halves pinch toward the seam
	 *   300 to 520  the square twists to a diamond, slips off the trunks and drops with the jar
	 *   520 to 1200 the halves swing open on their outer edges (the main action)
	 *   1200 to 1600 they settle back from 84 to 74 deg (by 1344) and slide out; the draft pushes the fog off
	 */
	.opening .flare {
		animation: flare 1.6s both;
	}
	@keyframes flare {
		0% {
			opacity: 0;
			animation-timing-function: var(--ease-out);
		}
		10% {
			opacity: 1;
		}
		32.5% {
			opacity: 1;
			animation-timing-function: ease-in-out;
		}
		56.25%,
		100% {
			opacity: 0.4;
		}
	}

	.opening .string {
		animation: twist 1.6s both;
	}
	@keyframes twist {
		0%,
		3.75% {
			transform: rotate(0deg) scale(1);
			animation-timing-function: var(--ease-out);
		}
		18.75% {
			transform: rotate(-6deg) scale(0.97);
			animation-timing-function: cubic-bezier(0.5, 0, 0.3, 1);
		}
		29.375% {
			transform: rotate(48deg) scale(1.06);
			animation-timing-function: ease-in-out;
		}
		32.5%,
		100% {
			transform: rotate(45deg) scale(1.1);
		}
	}
	/* The jar stays hanging: it turns back by what the string turned, plus a lagging swing. */
	.opening .hang {
		animation: hang 1.6s both;
	}
	@keyframes hang {
		0%,
		3.75% {
			transform: translateX(-50%) rotate(0deg);
			animation-timing-function: var(--ease-out);
		}
		18.75% {
			transform: translateX(-50%) rotate(10deg);
			animation-timing-function: cubic-bezier(0.5, 0, 0.3, 1);
		}
		29.375% {
			transform: translateX(-50%) rotate(-62deg);
			animation-timing-function: ease-in-out;
		}
		32.5%,
		100% {
			transform: translateX(-50%) rotate(-52deg);
		}
	}
	.opening .rig {
		animation: drop 1.6s both;
	}
	@keyframes drop {
		0%,
		20.625% {
			transform: translateY(0) scaleY(1);
			animation-timing-function: cubic-bezier(0.55, 0, 1, 0.45);
		}
		32.5%,
		100% {
			transform: translateY(var(--drop)) scaleY(1.06);
		}
	}

	.opening .sheet {
		animation: pinch 1.6s both;
	}
	@keyframes pinch {
		0%,
		3.75% {
			transform: scaleX(1);
			animation-timing-function: var(--ease-out);
		}
		18.75%,
		32.5% {
			transform: scaleX(0.99);
			animation-timing-function: var(--ease-out);
		}
		37.5%,
		100% {
			transform: scaleX(1);
		}
	}
	.opening .left {
		animation: swing-left 1.6s both;
	}
	.opening .right {
		animation: swing-right 1.6s both;
	}
	@keyframes swing-left {
		0%,
		32.5% {
			transform: translateX(0) rotateY(0deg);
			filter: brightness(1);
			animation-timing-function: cubic-bezier(0.25, 0.4, 0.3, 1);
		}
		75% {
			transform: translateX(0) rotateY(84deg);
			filter: brightness(0.55);
			animation-timing-function: cubic-bezier(0.45, 0, 0.55, 1);
		}
		84% {
			transform: translateX(0) rotateY(74deg);
			filter: brightness(0.5);
			animation-timing-function: cubic-bezier(0.45, 0, 0.85, 0.5);
		}
		100% {
			transform: translateX(-40cqw) rotateY(74deg);
			filter: brightness(0.5);
		}
	}
	@keyframes swing-right {
		0%,
		32.5% {
			transform: translateX(0) rotateY(0deg);
			filter: brightness(1);
			animation-timing-function: cubic-bezier(0.25, 0.4, 0.3, 1);
		}
		75% {
			transform: translateX(0) rotateY(-84deg);
			filter: brightness(0.55);
			animation-timing-function: cubic-bezier(0.45, 0, 0.55, 1);
		}
		84% {
			transform: translateX(0) rotateY(-74deg);
			filter: brightness(0.5);
			animation-timing-function: cubic-bezier(0.45, 0, 0.85, 0.5);
		}
		100% {
			transform: translateX(40cqw) rotateY(-74deg);
			filter: brightness(0.5);
		}
	}

	.opening .band {
		animation: draft-left 1.6s both;
	}
	.opening .band-1 {
		animation-name: draft-right;
	}
	@keyframes draft-left {
		0%,
		75% {
			transform: translateX(0);
			opacity: 0.16;
			animation-timing-function: cubic-bezier(0.55, 0, 1, 0.45);
		}
		100% {
			transform: translateX(-60%);
			opacity: 0;
		}
	}
	@keyframes draft-right {
		0%,
		75% {
			transform: translateX(0);
			opacity: 0.2;
			animation-timing-function: cubic-bezier(0.55, 0, 1, 0.45);
		}
		100% {
			transform: translateX(60%);
			opacity: 0;
		}
	}
</style>

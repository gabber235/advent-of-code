<script lang="ts">
	import type { UnwrapProps } from '#lib/extras.js';

	/**
	 * Day 1, Dusty Shed: the shed's rusty side door, tied with a ribbon, groans inward on stiff
	 * hinges, and a wedge of daylight spills across the dark inside while the code list resolves out
	 * of black as the eyes adjust.
	 *
	 * The door is drawn on a pixel grid sized to the panel and swings on its left hinge in 3D. The
	 * ribbon, tag, snow, rust and cobweb sit in front of it and leave the door on their own; the light
	 * and its dust sit behind it, so only the gap the door uncovers shows them.
	 *
	 * Beats (ms): anticipation 0 to 300 (latch lifts, the door tugs and judders, rust drops), ribbon
	 * and tag fall 120 to 520, the swing 300 to 1100 (two rusty hitches), light and dust 340 to 1150
	 * (the cobweb snaps at 520), follow through 1100 to 1250 (the door bumps the wall), settle 1250 to
	 * 1420, then `onopened`.
	 */
	let { opening, onopened }: UnwrapProps = $props();

	let w = $state(0);
	let h = $state(0);
	/** One art pixel in screen pixels: whole steps of the panel size, so the art stays crisp. */
	const u = $derived(Math.max(3, Math.floor(Math.min(w, h) / 88)));
	/** The panel in art pixels, rounded up so the door covers it. */
	const W = $derived(Math.ceil(w / u));
	const H = $derived(Math.ceil(h / u));

	/** A small fixed hash, so the grain and rust look random but stay put. */
	const hash = (n: number) => {
		const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
		return x - Math.floor(x);
	};
	const cell = (x: number, y: number, cw = 1, ch = 1) => `M${x} ${y}h${cw}v${ch}h${-cw}z`;

	/** Turns rows of characters into one path per key: `.` is empty. */
	function sprite(rows: string[], ox = 0, oy = 0): Record<string, string> {
		const paths: Record<string, string> = {};
		rows.forEach((row, y) =>
			[...row].forEach((key, x) => {
				if (key !== '.') paths[key] = (paths[key] ?? '') + cell(ox + x, oy + y);
			})
		);
		return paths;
	}

	/** A pixel line from one cell to another (Bresenham). */
	function line(x0: number, y0: number, x1: number, y1: number): string {
		let d = '';
		const dx = Math.abs(x1 - x0);
		const dy = -Math.abs(y1 - y0);
		const sx = x0 < x1 ? 1 : -1;
		const sy = y0 < y1 ? 1 : -1;
		let err = dx + dy;
		for (;;) {
			d += cell(x0, y0);
			if (x0 === x1 && y0 === y1) return d;
			const e2 = 2 * err;
			if (e2 >= dy) {
				err += dy;
				x0 += sx;
			}
			if (e2 <= dx) {
				err += dx;
				y0 += sy;
			}
		}
	}

	const PLANK = 9;
	const RAIL = 6;
	/** Where the rails, hinges and latch sit, in art pixels. */
	const rails = $derived([Math.round(H * 0.13), Math.round(H * 0.77)]);
	const latch = $derived({ x: W - 4, y: Math.round(H * 0.47) });
	/** Where the ribbon is tied round the latch bar. */
	const knot = $derived({ x: latch.x - 11, y: latch.y });

	/** The door face: planks, grain, the Z brace, rails, nails, strap hinges and the latch plate. */
	const door = $derived.by(() => {
		const tone = ['', '', ''];
		let gaps = '';
		let grain = '';
		for (let i = 0; i * PLANK < W; i++) {
			const x = i * PLANK;
			tone[Math.floor(hash(i) * 3)] += cell(x, 0, PLANK - 1, H);
			gaps += cell(x + PLANK - 1, 0, 1, H);
			for (let k = 0; k < 5; k++) {
				const s = i * 7 + k;
				const gx = x + 1 + Math.floor(hash(s + 0.3) * (PLANK - 3));
				const gy = Math.floor(hash(s + 0.6) * H);
				grain += cell(gx, gy, 1, 4 + Math.floor(hash(s + 0.9) * 10));
			}
		}
		const [top, bottom] = rails;
		// The brace climbs from the bottom rail at the hinge to the top rail at the latch.
		let brace = '';
		let braceLit = '';
		let braceShade = '';
		const from = 3;
		const to = W - 5;
		for (let x = from; x < to; x++) {
			const t = (x - from) / (to - from);
			const y = Math.round(bottom - RAIL + (top + RAIL - (bottom - RAIL)) * t);
			brace += cell(x, y, 1, RAIL);
			braceLit += cell(x, y, 1, 1);
			braceShade += cell(x, y + RAIL, 1, 1);
		}
		let rail = '';
		let railLit = '';
		let railShade = '';
		let nails = '';
		for (const y of rails) {
			rail += cell(0, y, W, RAIL);
			railLit += cell(0, y, W, 1);
			railShade += cell(0, y + RAIL, W, 1);
			for (let i = 0; i * PLANK < W; i++) {
				nails += cell(i * PLANK + 3, y + 2) + cell(i * PLANK + 5, y + 3);
			}
		}
		// Strap hinges on the rails, from a knuckle on the frame, tapering to a spear point.
		let iron = '';
		let ironLit = '';
		let rivets = '';
		let rust = '';
		const reach = Math.round(W * 0.42);
		for (const y of rails) {
			const s = y + 1;
			iron += cell(0, s - 1, 3, 6);
			ironLit += cell(0, s - 1, 3, 1);
			iron += cell(3, s, reach - 6, 4);
			ironLit += cell(3, s, reach - 6, 1);
			iron += cell(reach - 3, s, 2, 4) + cell(reach - 1, s + 1, 2, 2) + cell(reach + 1, s + 1, 1, 2);
			for (let x = 6; x < reach - 4; x += 8) rivets += cell(x, s + 2);
			for (let k = 0; k < 6; k++) {
				rust += cell(2 + Math.floor(hash(y + k * 3.1) * (reach - 6)), s + 1 + Math.floor(hash(y + k * 5.7) * 3));
			}
		}
		const plate = cell(latch.x - 22, latch.y - 3, 4, 7);
		const plateLit = cell(latch.x - 22, latch.y - 3, 4, 1);
		const pivot = cell(latch.x - 21, latch.y);
		// The keeper: a staple the bar drops into.
		const keeper = cell(latch.x - 4, latch.y - 3, 1, 5) + cell(latch.x - 1, latch.y - 3, 1, 5) + cell(latch.x - 4, latch.y - 3, 4, 1);
		return { tone, gaps, grain, brace, braceLit, braceShade, rail, railLit, railShade, nails, iron, ironLit, rivets, rust, plate, plateLit, pivot, keeper };
	});

	/** The latch bar, from its pivot through the keeper to a thumb knob. */
	const bar = $derived(cell(latch.x - 21, latch.y, 21, 2) + cell(latch.x, latch.y - 1, 1, 4));
	const barLit = $derived(cell(latch.x - 21, latch.y, 21, 1));

	/** The bow: `o` dark outline, `a` and `b` the warm ribbon tones. Its knot is at (7, 5). */
	const bow = sprite([
		'.ooo.......ooo.',
		'oaaoo.....ooaao',
		'oabbao...oabbao',
		'oab.bao.oab.bao',
		'oab..booob..bao',
		'oab.boaaaob.bao',
		'oabbboaaaobbbao',
		'.ooooobabooooo.',
		'....obaoabo....',
		'...obao.oabo...',
		'..obao...oabo..',
		'.obao.....oabo.',
		'.oao.......oao.',
		'..o.........o..'
	]);

	/** The cobweb in the top right corner, as two halves that part when it snaps. */
	const web = (() => {
		const C = { x: 23, y: 0 };
		const ends = [
			{ x: 0, y: 0 },
			{ x: 3, y: 10 },
			{ x: 13, y: 17 },
			{ x: 23, y: 18 }
		];
		const at = (e: { x: number; y: number }, f: number) => ({ x: Math.round(C.x + (e.x - C.x) * f), y: Math.round(C.y + (e.y - C.y) * f) });
		const strands = ends.map((e) => line(C.x, C.y, e.x, e.y));
		const ring = (a: number, b: number, f: number) => {
			const p = at(ends[a], f);
			const q = at(ends[b], f);
			return line(p.x, p.y, q.x, q.y);
		};
		const half = (a: number, b: number, f: number) => {
			const p = at(ends[a], f);
			const q = at(ends[b], f);
			return line(p.x, p.y, Math.round((p.x + q.x) / 2), Math.round((p.y + q.y) / 2));
		};
		return {
			top: strands[0] + strands[1] + ring(0, 1, 0.45) + ring(0, 1, 0.8) + half(1, 2, 0.45) + half(1, 2, 0.8),
			side: strands[2] + strands[3] + ring(2, 3, 0.45) + ring(2, 3, 0.8) + half(2, 1, 0.45) + half(2, 1, 0.8)
		};
	})();

	/** Snow blowing past: height (% of panel), seconds per crossing, how far into it at the start. */
	const snow = [
		{ y: 9, s: 3.6, at: 0.1 },
		{ y: 24, s: 4.4, at: 0.55 },
		{ y: 38, s: 3.2, at: 0.8 },
		{ y: 57, s: 4.8, at: 0.3 },
		{ y: 69, s: 3.9, at: 0.65 },
		{ y: 86, s: 4.2, at: 0.05 }
	];

	/** Rust shaken off the hinge knuckles by the tug: which hinge, sideways and down in art pixels, start ms. */
	const flakes = [
		{ hinge: 0, dx: 4, dy: 30, at: 60 },
		{ hinge: 0, dx: -1, dy: 22, at: 170 },
		{ hinge: 1, dx: 3, dy: 18, at: 80 },
		{ hinge: 1, dx: 5, dy: 14, at: 190 },
		{ hinge: 0, dx: 2, dy: 36, at: 230 }
	];

	/** Dust puffing off the frame into the light: start (% of panel), drift (% of panel), start ms. */
	const motes = [
		{ x: 97, y: 12, dx: -7, dy: 6, at: 360 },
		{ x: 98, y: 30, dx: -9, dy: -4, at: 380 },
		{ x: 96, y: 48, dx: -6, dy: 7, at: 400 },
		{ x: 98, y: 64, dx: -10, dy: -5, at: 430 },
		{ x: 97, y: 80, dx: -8, dy: 4, at: 450 },
		{ x: 95, y: 21, dx: -14, dy: 8, at: 520 },
		{ x: 94, y: 40, dx: -16, dy: -6, at: 560 },
		{ x: 95, y: 57, dx: -13, dy: 9, at: 590 },
		{ x: 94, y: 73, dx: -18, dy: -3, at: 620 },
		{ x: 88, y: 15, dx: -22, dy: 10, at: 680 },
		{ x: 86, y: 34, dx: -26, dy: -7, at: 710 },
		{ x: 87, y: 52, dx: -21, dy: 6, at: 740 },
		{ x: 85, y: 68, dx: -25, dy: -8, at: 770 },
		{ x: 84, y: 88, dx: -20, dy: -4, at: 800 }
	];

	let done = false;
	function finish(event: AnimationEvent) {
		if (event.target !== event.currentTarget || done) return;
		done = true;
		onopened();
	}
	$effect(() => {
		if (opening && !done && matchMedia('(prefers-reduced-motion: reduce)').matches) {
			done = true;
			onopened();
		}
	});
</script>

<div class="shed" class:go={opening} bind:clientWidth={w} bind:clientHeight={h} style:--u="{u}px" style:--h="{h}px" style:--depth="{Math.max(w, h) * 1.8}px" aria-hidden="true">
	{#if w && h}
		<!-- Behind the door: the daylight and its dust, seen only through the gap. -->
		<div class="light">
			{#each motes as m, i (i)}
				<span class="mote" style:left="{m.x}%" style:top="{m.y}%" style:--dx="{(m.dx * w) / 100}px" style:--dy="{(m.dy * h) / 100}px" style:--at="{m.at}ms"><i></i></span>
			{/each}
		</div>

		<div class="hinge">
			<div class="door">
				<svg width={W * u} height={H * u} viewBox="0 0 {W} {H}" shape-rendering="crispEdges">
					<path class="wood-1" d={door.tone[0]} />
					<path class="wood-2" d={door.tone[1]} />
					<path class="wood-3" d={door.tone[2]} />
					<path class="gap" d={door.gaps} />
					<path class="grain" d={door.grain} />
					<path class="ledge" d={door.brace} />
					<path class="lit" d={door.braceLit} />
					<path class="gap" d={door.braceShade} />
					<path class="ledge" d={door.rail} />
					<path class="lit" d={door.railLit} />
					<path class="gap" d={door.railShade} />
					<path class="nail" d={door.nails} />
					<path class="iron" d={door.iron} />
					<path class="iron-lit" d={door.ironLit} />
					<path class="nail" d={door.rivets} />
					<path class="rust" d={door.rust} />
					<path class="iron" d={door.plate} />
					<path class="iron-lit" d={door.plateLit} />
					<path class="iron" d={door.keeper} />
					<g class="bar" style:transform-origin="{latch.x - 20.5}px {latch.y + 0.5}px">
						<g class="bar-lift">
							<path class="iron" d={bar} />
							<path class="iron-lit" d={barLit} />
						</g>
					</g>
					<path class="nail" d={door.pivot} />
				</svg>
			</div>
		</div>

		<!-- In front of the door: the cobweb in the frame's corner, rust, the ribbon and tag, snow. -->
		<svg class="web" width={24 * u} height={19 * u} viewBox="0 0 24 19" shape-rendering="crispEdges">
			<path class="web-top" d={web.top} />
			<path class="web-side" d={web.side} />
		</svg>

		{#each flakes as f, i (i)}
			<span class="flake" style:left="{u}px" style:top="{(rails[f.hinge] + 3) * u}px" style:--dx="{f.dx * u}px" style:--dy="{f.dy * u}px" style:--at="{f.at}ms"><i></i></span>
		{/each}

		<div class="ribbon" style:left="{(knot.x - 7) * u}px" style:top="{(knot.y - 5) * u}px">
			<svg width={15 * u} height={14 * u} viewBox="0 0 15 14" shape-rendering="crispEdges">
				<path class="bow-o" d={bow.o} />
				<path class="bow-b" d={bow.b} />
				<path class="bow-a" d={bow.a} />
			</svg>
		</div>

		<div class="tag" style:left="{(knot.x + 0.5) * u}px" style:top="{(knot.y + 3) * u}px">
			<span class="sway"><span class="card"><span class="gt-warm">unwrap the code</span><span class="dim">spoilers inside</span></span></span>
		</div>

		<div class="snow">
			{#each snow as s, i (i)}
				<span class="flurry" style:left="{s.at * 100}%" style:top="{s.y}%" style:--f={s.at} style:--s="{s.s}s" style:--at="{-s.at * s.s}s"><i></i></span>
			{/each}
		</div>

		<span class="done" onanimationend={finish}></span>
	{/if}
</div>

<style>
	.shed {
		position: absolute;
		inset: 0;
		overflow: hidden;
		perspective: var(--depth);
		perspective-origin: 38% 50%;
		--wood-1: color-mix(in srgb, var(--line) 50%, var(--bg));
		--wood-2: color-mix(in srgb, var(--line) 38%, var(--bg));
		--wood-3: color-mix(in srgb, var(--dim) 28%, var(--bg));
		--ledge: color-mix(in srgb, var(--dim) 36%, var(--bg));
		--rust: color-mix(in srgb, var(--warm-b) 38%, var(--bg));
	}
	svg {
		display: block;
	}

	/* The door. */
	.hinge,
	.door {
		position: absolute;
		inset: 0;
		transform-origin: 0 50%;
	}
	.hinge {
		transform-style: preserve-3d;
	}
	.wood-1 {
		fill: var(--wood-1);
	}
	.wood-2 {
		fill: var(--wood-2);
	}
	.wood-3 {
		fill: var(--wood-3);
	}
	.gap {
		fill: var(--bg);
	}
	.grain {
		fill: var(--bg);
		opacity: 0.45;
	}
	.ledge {
		fill: var(--ledge);
	}
	.lit {
		fill: var(--dim);
		opacity: 0.55;
	}
	.nail {
		fill: var(--dim);
	}
	.iron {
		fill: var(--bg);
	}
	.iron-lit {
		fill: var(--dim);
	}
	.rust {
		fill: var(--rust);
	}
	.bar,
	.bar-lift {
		transform-box: view-box;
		transition: transform 0.18s var(--ease-out);
	}

	/* The cobweb, the rust, the ribbon and its tag. */
	.web {
		position: absolute;
		top: 0;
		right: 0;
	}
	.web path {
		fill: color-mix(in srgb, var(--text) 30%, var(--bg));
		transform-box: view-box;
		transform-origin: 24px 0;
	}
	.flake,
	.mote,
	.flurry {
		display: block;
	}
	.flake {
		position: absolute;
		opacity: 0;
	}
	.flake i {
		display: block;
		width: var(--u);
		height: var(--u);
		background: var(--rust);
	}
	.ribbon {
		position: absolute;
		filter: drop-shadow(0 0 calc(var(--u) * 1.5) rgba(255, 200, 100, 0.35));
	}
	.bow-o {
		fill: var(--bg);
	}
	.bow-a {
		fill: var(--warm-a);
	}
	.bow-b {
		fill: var(--warm-b);
	}
	/* The tag hangs on a string from the knot and sways about it. */
	.tag {
		position: absolute;
		width: 0;
		height: 0;
		transform-origin: 0 0;
	}
	.sway {
		position: absolute;
		left: 0;
		top: 0;
		transform-origin: 0 0;
	}
	.sway::before {
		content: '';
		position: absolute;
		left: calc(var(--u) * -0.5);
		top: 0;
		width: var(--u);
		height: calc(var(--u) * 4);
		background: var(--warm-b);
	}
	.card {
		position: absolute;
		right: calc(var(--u) * -3);
		top: calc(var(--u) * 4);
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.25em;
		padding: calc(var(--u) * 1.2) calc(var(--u) * 2.5);
		font-size: clamp(20px, calc(var(--u) * 4), 32px);
		line-height: 1;
		white-space: nowrap;
		background: var(--bg);
		border: max(2px, round(down, calc(var(--u) / 2), 1px)) solid var(--warm-b);
		box-shadow: 0 0 12px rgba(255, 159, 90, 0.25);
		transform: rotate(-3deg);
		transform-origin: 100% 0;
	}

	/* Snow blowing past outside. */
	.snow {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}
	.flurry {
		position: absolute;
		animation: blow var(--s) linear var(--at) infinite;
	}
	.flurry i {
		display: block;
		width: var(--u);
		height: var(--u);
		background: var(--cool-b);
		opacity: 0.7;
		animation: bob calc(var(--s) / 3) ease-in-out var(--at) infinite alternate;
	}
	@keyframes blow {
		from {
			transform: translateX(calc(var(--f) * -100cqw - var(--u) * 3));
		}
		to {
			transform: translateX(calc((1 - var(--f)) * 100cqw + var(--u) * 3));
		}
	}
	@keyframes bob {
		from {
			transform: translateY(calc(var(--u) * -2));
		}
		to {
			transform: translateY(calc(var(--u) * 2));
		}
	}
	.snow {
		container-type: inline-size;
	}

	/* The light and the dust behind the door. */
	.light {
		position: absolute;
		inset: 0;
		opacity: 0;
		mix-blend-mode: screen;
		background:
			linear-gradient(0deg, color-mix(in srgb, var(--cool-b) 12%, transparent), transparent 30%),
			linear-gradient(270deg, color-mix(in srgb, var(--cool-b) 17%, transparent), color-mix(in srgb, var(--cool-b) 5%, transparent) 55%, transparent 85%);
		clip-path: polygon(100% 0, 100% 0, 100% 100%, 100% 100%);
	}
	.mote {
		position: absolute;
		opacity: 0;
	}
	.mote i {
		display: block;
		width: var(--u);
		height: var(--u);
		background: var(--warm-a);
		opacity: 0.75;
		box-shadow: 0 0 var(--u) var(--warm-b);
	}

	/* Idle: the tag sways in the wind. Hover or focus: the latch lifts a notch and the door gives a
	   tug, as if someone tried it. */
	@media (prefers-reduced-motion: no-preference) {
		.sway {
			animation: sway 2.6s ease-in-out infinite alternate;
		}
		:global(.present:hover) .bar-lift,
		:global(.present:focus-visible) .bar-lift,
		.go .bar-lift {
			transform: translateY(-1px);
		}
		:global(.present:hover) .hinge,
		:global(.present:focus-visible) .hinge {
			animation: try 0.2s var(--ease-out);
		}
	}
	@keyframes sway {
		from {
			transform: rotate(-2deg);
		}
		to {
			transform: rotate(2.5deg);
		}
	}
	@keyframes try {
		45% {
			transform: rotateY(-2deg);
		}
	}

	/* The opening, all on one clock from the moment `go` is set. */
	.go .door {
		animation:
			swing 1250ms both,
			fade 170ms ease-in 1250ms both;
	}
	/* Anticipation: a tug out and two judders against the rust. The swing: inward, with two hitches
	   where the hinges groan, easing out toward edge on. Follow through: a bump off the wall. */
	@keyframes swing {
		0% {
			transform: rotateY(0deg);
			filter: brightness(1);
			animation-timing-function: var(--ease-out);
		}
		7.2% {
			transform: rotateY(-3deg);
			animation-timing-function: ease-in-out;
		}
		12.8% {
			transform: rotateY(-1.6deg);
			animation-timing-function: ease-in-out;
		}
		18.4% {
			transform: rotateY(-3.2deg);
			animation-timing-function: ease-in-out;
		}
		24% {
			transform: rotateY(-2.4deg);
			animation-timing-function: cubic-bezier(0.5, 0, 0.75, 0.8);
		}
		38.4% {
			transform: rotateY(20deg);
			animation-timing-function: cubic-bezier(0.3, 0.5, 0.7, 0.6);
		}
		44.8% {
			transform: rotateY(26deg);
			animation-timing-function: cubic-bezier(0.4, 0.3, 0.7, 1);
		}
		57.6% {
			transform: rotateY(45deg);
			animation-timing-function: cubic-bezier(0.3, 0.5, 0.7, 0.6);
		}
		64% {
			transform: rotateY(50deg);
			animation-timing-function: cubic-bezier(0.35, 0.45, 0.55, 0.9);
		}
		88% {
			transform: rotateY(84deg);
			filter: brightness(0.6);
			animation-timing-function: var(--ease-out);
		}
		100% {
			transform: rotateY(78deg);
			filter: brightness(0.55);
		}
	}
	@keyframes fade {
		to {
			opacity: 0;
		}
	}
	.go .bar {
		animation: lift 120ms var(--ease-out) both;
	}
	@keyframes lift {
		to {
			transform: rotate(-14deg);
		}
	}
	.go .flake {
		animation: flake-x 520ms var(--ease-out) var(--at) both;
	}
	.go .flake i {
		animation: flake-y 520ms cubic-bezier(0.55, 0, 1, 0.45) var(--at) both;
	}
	@keyframes flake-x {
		0% {
			opacity: 0;
		}
		8% {
			opacity: 1;
		}
		70% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translateX(var(--dx));
		}
	}
	@keyframes flake-y {
		to {
			transform: translateY(var(--dy));
		}
	}
	/* The ribbon slips off the lifted latch and drops, bending as it falls; the tag follows. */
	.go .ribbon {
		animation: slip 400ms 120ms both;
	}
	@keyframes slip {
		0% {
			transform: translate(0, 0);
			animation-timing-function: cubic-bezier(0.4, 0, 0.8, 0.6);
		}
		22% {
			transform: translate(calc(var(--u) * 2), var(--u)) rotate(6deg);
			animation-timing-function: cubic-bezier(0.55, 0, 1, 0.45);
		}
		100% {
			transform: translate(calc(var(--u) * 5), calc(var(--h) * 0.62)) rotate(24deg) scale(0.92, 1.12);
		}
	}
	/* It drops under its own weight (translate) while it tips one way and then the other (rotate). */
	.go .tag {
		animation:
			tag-drop 380ms cubic-bezier(0.55, 0, 1, 0.45) 140ms both,
			tag-tip 380ms ease-in-out 140ms both;
	}
	@keyframes tag-drop {
		to {
			translate: calc(var(--u) * 3) calc(var(--h) * 0.62);
		}
	}
	@keyframes tag-tip {
		0% {
			rotate: 0deg;
		}
		40% {
			rotate: 12deg;
		}
		100% {
			rotate: -16deg;
		}
	}
	/* The cobweb stretches as the door pulls away, snaps, and its halves swing and settle. */
	.go .web {
		transform-origin: 100% 0;
		animation: stretch 1420ms both;
	}
	@keyframes stretch {
		0%,
		21% {
			transform: scale(1);
			opacity: 1;
			animation-timing-function: ease-in;
		}
		36.6% {
			transform: scale(1.5, 1.35);
			animation-timing-function: var(--ease-out);
		}
		44% {
			transform: scale(0.9);
			animation-timing-function: ease-in-out;
		}
		52% {
			transform: scale(1);
		}
		88% {
			opacity: 1;
		}
		100% {
			transform: scale(1);
			opacity: 0;
		}
	}
	.go .web-top {
		animation: web-top 730ms 520ms both;
	}
	.go .web-side {
		animation: web-side 730ms 520ms both;
	}
	@keyframes web-top {
		0% {
			transform: rotate(0deg);
			animation-timing-function: var(--ease-out);
		}
		30% {
			transform: rotate(-28deg);
			animation-timing-function: ease-in-out;
		}
		62% {
			transform: rotate(-12deg);
			animation-timing-function: ease-in-out;
		}
		100% {
			transform: rotate(-19deg);
		}
	}
	@keyframes web-side {
		0% {
			transform: rotate(0deg);
			animation-timing-function: var(--ease-out);
		}
		30% {
			transform: rotate(-12deg);
			animation-timing-function: ease-in-out;
		}
		62% {
			transform: rotate(-4deg);
			animation-timing-function: ease-in-out;
		}
		100% {
			transform: rotate(-8deg);
		}
	}
	/* Daylight widens through the gap; dust puffs off the frame and drifts on arcs in it. */
	.go .light {
		animation: daylight 1080ms 340ms both;
	}
	@keyframes daylight {
		0% {
			opacity: 0;
			clip-path: polygon(100% 0, 100% 0, 100% 100%, 100% 100%);
			animation-timing-function: var(--ease-out);
		}
		35% {
			opacity: 1;
		}
		70% {
			clip-path: polygon(52% 0, 100% 0, 100% 100%, 0 100%);
		}
		84.3% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			clip-path: polygon(52% 0, 100% 0, 100% 100%, 0 100%);
		}
	}
	.go .mote {
		animation: mote-x calc(1150ms - var(--at)) var(--ease-out) var(--at) both;
	}
	.go .mote i {
		animation: mote-y calc(1150ms - var(--at)) var(--at) both;
	}
	@keyframes mote-x {
		0% {
			opacity: 0;
		}
		12% {
			opacity: 1;
		}
		100% {
			opacity: 0.8;
			transform: translateX(var(--dx));
		}
	}
	@keyframes mote-y {
		0% {
			transform: translateY(0);
			animation-timing-function: var(--ease-out);
		}
		40% {
			transform: translateY(calc(var(--dy) * -0.4));
			animation-timing-function: ease-in-out;
		}
		100% {
			transform: translateY(var(--dy));
		}
	}
	/* The snow thins out as the door opens, so the eye stays on the swing. */
	.go .snow {
		animation: fade 800ms ease-in 300ms both;
	}
	.done {
		position: absolute;
	}
	.go .done {
		animation: clock 1420ms linear both;
	}
	@keyframes clock {
		to {
			opacity: 0;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.shed *,
		.shed *::before {
			animation: none !important;
			transition: none !important;
		}
	}
</style>

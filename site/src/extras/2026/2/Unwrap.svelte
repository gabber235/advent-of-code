<script lang="ts">
	import type { UnwrapProps } from '#lib/extras.js';

	/**
	 * Day 2, Fulminating Farmland: a crate of storm thunder, tied with the gold ribbon, rumbles and
	 * jolts on the flat car until the ribbon snaps, then its front board tips forward on its bottom
	 * hinge and falls away toward the reader, and the trapped lightning flashes out of the open crate
	 * while the code powers on inside it.
	 *
	 * The board is drawn on a pixel grid sized to the panel and tips in 3D on a hinge just below the
	 * panel's bottom edge, with its top end drawn as a plank thick strip. The eye sits level with the
	 * board's top edge, so that edge only ever moves down the screen, and the board leaves through the
	 * bottom edge just before it turns edge on: its back is never on screen. The ribbon, bow and tag
	 * sit on the board and ride its jolts until the ribbon snaps; the lightning sits behind it, so only
	 * the dark inside above the board and the gaps between its planks show it.
	 *
	 * Beats (ms): rumble 0 to 380 (three growing jolts, the bow strains on the last), the ribbon snaps
	 * 380 to 730 (its ends recoil and fall, the bow hops off on an arc, the tag drops with it, all out
	 * of frame by 730), wind up 740 to 860 (the board leans in, the gaps flare), the board falls 860 to
	 * 2060 (timed by its top edge on screen: slow at first, gathering speed, out through the bottom
	 * edge), the flash 960 to 1260 (it lights the opening, the board's top end, the top of its face and
	 * the edges of its gaps), `onreveal` at 1060 (the opening is about a tenth of the panel), the gaps'
	 * light fades 1300 to 2000 as the board leaves the crate, and 2060 to 2600 the board hits the flat
	 * car below the frame: the lightning left in it arcs to the car, a burst of light from the bottom
	 * edge that flickers and dies away. Then `onopened`.
	 */
	let { opening, onopened, onreveal, compact = false }: UnwrapProps = $props();

	let w = $state(0);
	let h = $state(0);
	/** One art pixel in screen pixels: whole steps of the panel size, so the art stays crisp. */
	const u = $derived(Math.max(3, Math.floor(Math.min(w, h) / 88)));
	/** The panel in art pixels, rounded up so the board covers it. */
	const W = $derived(Math.ceil(w / u));
	const H = $derived(Math.ceil(h / u));

	/** The dark inside of the crate above the board, how far the board reaches past the sides and below. */
	const LID = 5;
	const SIDE = 4;
	const BELOW = 5;
	const PLANK = 10;
	const BATTEN = 6;
	const EDGE = 3;
	const BAND = 4;

	/** The board in art pixels: wider than the panel and reaching under its bottom edge to the hinge. */
	const BW = $derived(W + 2 * SIDE);
	const BH = $derived(H + BELOW - LID);

	/** A small fixed hash, so the grain looks random but stays put. */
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

	/** Where the two battens sit on the board, in board art pixels. */
	const battens = $derived([3, BH - BELOW - BATTEN - 4]);

	/** The board face: planks, their light gaps, grain, two battens, nail heads and the stencilled bolt. */
	const board = $derived.by(() => {
		const tone = ['', '', ''];
		let gaps = '';
		let grain = '';
		let nails = '';
		let nailsLit = '';
		const [top, bottom] = battens;
		for (let i = 0; i * PLANK < BW; i++) {
			const x = i * PLANK;
			tone[Math.floor(hash(i) * 3)] += cell(x, 0, PLANK - 1, BH);
			// The gaps let the thunder's light through between the battens, which close them.
			gaps += cell(x + PLANK - 1, 0, 1, top) + cell(x + PLANK - 1, top + BATTEN, 1, bottom - top - BATTEN) + cell(x + PLANK - 1, bottom + BATTEN, 1, BH - bottom - BATTEN);
			for (let k = 0; k < 6; k++) {
				const s = i * 7 + k;
				const gx = x + 1 + Math.floor(hash(s + 0.3) * (PLANK - 3));
				const gy = Math.floor(hash(s + 0.6) * BH);
				grain += cell(gx, gy, 1, 4 + Math.floor(hash(s + 0.9) * 12));
			}
			for (const y of battens) {
				nails += cell(x + 2, y + 2, 2, 2) + cell(x + PLANK - 4, y + 2, 2, 2);
				nailsLit += cell(x + 2, y + 2) + cell(x + PLANK - 4, y + 2);
			}
		}
		let batten = '';
		let battenLit = '';
		let battenShade = '';
		for (const y of battens) {
			batten += cell(0, y, BW, BATTEN);
			battenLit += cell(0, y, BW, 1);
			battenShade += cell(0, y + BATTEN, BW, 1);
		}
		return { tone, gaps, grain, batten, battenLit, battenShade, nails, nailsLit };
	});

	/** The stencilled bolt, with the gaps a stencil leaves. */
	const BOLT = [
		'......#####',
		'.....#####.',
		'.....####..',
		'....####...',
		'....###....',
		'...####....',
		'..#########',
		'..########.',
		'.......##..',
		'......###..',
		'......##...',
		'.....##....',
		'.....#.....',
		'....##.....',
		'....#......',
		'...#.......'
	];
	const bolt = $derived(sprite(BOLT, Math.round(W * 0.2) + SIDE - 5, Math.round(H * 0.68) - LID - 8)['#']);

	/** Where the ribbon is tied, in panel art pixels. */
	const knot = $derived({ x: Math.round(W * 0.66), y: Math.round(H * 0.35) });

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

	/**
	 * The four ribbon ends round the knot, in panel art pixels: where each lies, and which way it
	 * recoils when the ribbon snaps (toward where it is still wrapped round the crate).
	 */
	const ends = $derived.by(() => {
		const half = BAND / 2;
		return [
			{ key: 'left', x: -SIDE, y: knot.y - half, w: knot.x - half + SIDE, h: BAND, dx: -1, dy: 0 },
			{ key: 'right', x: knot.x + half, y: knot.y - half, w: W + SIDE - knot.x - half, h: BAND, dx: 1, dy: 0 },
			{ key: 'up', x: knot.x - half, y: LID, w: BAND, h: knot.y - half - LID, dx: 0, dy: -1 },
			{ key: 'down', x: knot.x - half, y: knot.y + half, w: BAND, h: H + BELOW - knot.y - half, dx: 0, dy: 1 }
		];
	});

	let revealed = false;
	function reveal(event: AnimationEvent) {
		if (event.target !== event.currentTarget || revealed) return;
		revealed = true;
		onreveal?.();
	}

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

<div class="crate" class:go={opening} bind:clientWidth={w} bind:clientHeight={h} style:--u="{u}px" style:--h="{h}px" style:--lid="{LID * u}px" aria-hidden="true">
	{#if w && h}
		<!-- Behind the board: the thunder's light inside the crate, seen above the board and through the gap it opens. -->
		<span class="inside"></span>
		<span class="flash"></span>

		<div class="rock">
			<div class="idle">
				<div class="rumble" style:perspective="{h * 2.2}px">
					<div class="hinge" style:left="{-SIDE * u}px" style:top="{LID * u}px" style:width="{BW * u}px" style:height="{BH * u}px">
						<svg class="face" width={BW * u} height={BH * u} viewBox="0 0 {BW} {BH}" shape-rendering="crispEdges">
							<path class="wood-1" d={board.tone[0]} />
							<path class="wood-2" d={board.tone[1]} />
							<path class="wood-3" d={board.tone[2]} />
							<path class="grain" d={board.grain} />
							<path class="gaps" d={board.gaps} />
							<path class="stencil" d={bolt} />
							<path class="batten" d={board.batten} />
							<path class="lit" d={board.battenLit} />
							<path class="shade" d={board.battenShade} />
							<path class="nail" d={board.nails} />
							<path class="nail-lit" d={board.nailsLit} />
							<!-- The flash catches the edges of the gaps and spills down from the board's top edge. -->
							<path class="halo" d={board.gaps} />
							<defs>
								<linearGradient id="u2026-2-glare" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={Math.round(H * 0.4)}>
									<stop offset="0" stop-color="var(--cool-b)" stop-opacity="0.75" />
									<stop offset="0.35" stop-color="var(--cool-b)" stop-opacity="0.3" />
									<stop offset="1" stop-color="var(--cool-b)" stop-opacity="0" />
								</linearGradient>
							</defs>
							<rect class="glare" x="0" y="0" width={BW} height={Math.round(H * 0.4)} fill="url(#u2026-2-glare)" />
						</svg>
						<!-- The board's top end: a plank's thickness folded back into the crate, seen once it tips. -->
						<svg class="end" width={BW * u} height={EDGE * u} viewBox="0 0 {BW} {EDGE}" shape-rendering="crispEdges">
							<path class="end-wood" d={cell(0, 0, BW, EDGE)} />
							<path class="end-lit" d={cell(0, EDGE - 1, BW, 1)} />
							<path class="end-glare" d={cell(0, 0, BW, EDGE)} />
						</svg>
					</div>

					<!-- The ribbon is tied round the crate, so it rides the jolts until it snaps. -->
					{#each ends as e (e.key)}
						<span class="end-{e.key} ribbon-end" style:left="{e.x * u}px" style:top="{e.y * u}px" style:--rx="{e.dx}" style:--ry="{e.dy}">
							<svg width={e.w * u} height={e.h * u} viewBox="0 0 {e.w} {e.h}" shape-rendering="crispEdges">
								<path class="band" d={cell(0, 0, e.w, e.h)} />
								<path class="band-lit" d={e.dx ? cell(0, 0, e.w, 1) : cell(0, 0, 1, e.h)} />
								<path class="band-shade" d={e.dx ? cell(0, e.h - 1, e.w, 1) : cell(e.w - 1, 0, 1, e.h)} />
							</svg>
						</span>
					{/each}

					<div class="bow" style:width="{15 * u}px" style:height="{14 * u}px" style:left="{(knot.x - 7) * u}px" style:top="{(knot.y - 5) * u}px">
						<div class="bow-y">
							<svg width={15 * u} height={14 * u} viewBox="0 0 15 14" shape-rendering="crispEdges">
								<path class="bow-o" d={bow.o} />
								<path class="bow-b" d={bow.b} />
								<path class="bow-a" d={bow.a} />
							</svg>
						</div>
					</div>

					<!-- A calendar panel's compact unwrap leaves out the tag, which speaks to the code panel. -->
					{#if !compact}
						<div class="tag" style:left="{(knot.x + 0.5) * u}px" style:top="{(knot.y + 3) * u}px">
							<span class="sway"><span class="card"><span class="gt-warm">unwrap the code</span><span class="dim">spoilers inside</span></span></span>
						</div>
					{/if}
				</div>
			</div>
		</div>

		<!-- Where the board lands on the flat car below the frame, the lightning left in it arcs to the
		     car: its light bursts up from the bottom edge, flickers and dies away. -->
		<span class="impact"></span>

		<span class="reveal" onanimationend={reveal}></span>
		<span class="done" onanimationend={finish}></span>
	{/if}
</div>

<style>
	.crate {
		position: absolute;
		inset: 0;
		overflow: hidden;
		--wood-1: color-mix(in srgb, var(--line) 52%, var(--bg));
		--wood-2: color-mix(in srgb, var(--line) 38%, var(--bg));
		--wood-3: color-mix(in srgb, var(--dim) 30%, var(--bg));
		--batten: color-mix(in srgb, var(--dim) 40%, var(--bg));
		--gap-rest: color-mix(in srgb, var(--cool-mid) 45%, var(--bg));
	}
	svg {
		display: block;
	}
	.rock,
	.idle,
	.rumble {
		position: absolute;
		inset: 0;
	}
	.rumble {
		perspective-origin: 50% var(--lid);
	}

	/* The dark inside above the board, faintly lit by the thunder in the crate. */
	.inside {
		position: absolute;
		inset: 0 0 auto;
		height: calc(var(--lid) + var(--u) * 2);
		opacity: 0.55;
		background: linear-gradient(180deg, transparent, color-mix(in srgb, var(--cool-mid) 16%, transparent));
	}
	/* The lightning: ice white light from the open crate, over the code powering on behind it. */
	.flash {
		position: absolute;
		inset: 0;
		opacity: 0;
		mix-blend-mode: screen;
		background:
			radial-gradient(ellipse 90% 45% at 50% 0%, var(--cool-b), transparent 75%),
			linear-gradient(180deg, color-mix(in srgb, var(--cool-b) 55%, transparent), transparent 70%);
	}
	/* What the flash lights on the board: the edges of its gaps, its top end and the top of its face. */
	.halo,
	.glare,
	.end-glare {
		opacity: 0;
	}
	.halo {
		fill: var(--cool-b);
		filter: drop-shadow(0 0 calc(var(--u) * 1.5) var(--cool-b)) drop-shadow(0 0 calc(var(--u) * 3) var(--cool-mid));
		--peak: 1;
	}
	.end-glare {
		fill: var(--cool-b);
		--peak: 0.85;
	}

	/* The board. */
	.hinge {
		position: absolute;
		transform-origin: 50% 100%;
		transform-style: preserve-3d;
	}
	.end {
		position: absolute;
		left: 0;
		top: 0;
		transform-origin: 50% 0;
		transform: rotateX(-90deg);
		opacity: 0;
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
	.grain {
		fill: var(--bg);
		opacity: 0.45;
	}
	.gaps {
		fill: var(--gap-rest);
		transition: fill 0.2s var(--ease-out);
	}
	.stencil {
		fill: var(--dim);
		opacity: 0.85;
	}
	.batten {
		fill: var(--batten);
	}
	.lit {
		fill: var(--dim);
		opacity: 0.6;
	}
	.shade {
		fill: var(--bg);
	}
	.nail {
		fill: var(--bg);
	}
	.nail-lit {
		fill: var(--dim);
	}
	.end-wood {
		fill: color-mix(in srgb, var(--dim) 55%, var(--bg));
	}
	.end-lit {
		fill: color-mix(in srgb, var(--dim) 80%, var(--bg));
	}

	/* The ribbon, bow and tag. */
	.ribbon-end,
	.bow,
	.bow-y {
		position: absolute;
	}
	.bow,
	.bow-y {
		transform-origin: 50% 100%;
	}
	.bow-y {
		left: 0;
		top: 0;
	}
	.ribbon-end,
	.bow {
		filter: drop-shadow(0 0 calc(var(--u) * 1.5) rgba(255, 200, 100, 0.3));
	}
	.band {
		fill: var(--warm-b);
	}
	.band-lit {
		fill: var(--warm-a);
	}
	.band-shade {
		fill: color-mix(in srgb, var(--warm-b) 55%, var(--bg));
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
	/* The tag hangs on a string from the knot and swings about it. */
	.tag {
		position: absolute;
		width: 0;
		height: 0;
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

	.impact,
	.reveal,
	.done {
		position: absolute;
	}
	/* Lightning arcing to the flat car below the frame: light from the bottom edge, fading upward
	   well before the top of its box. */
	.impact {
		left: 0;
		right: 0;
		bottom: 0;
		height: 45%;
		opacity: 0;
		mix-blend-mode: screen;
		background: radial-gradient(
			ellipse 75% 100% at 50% 100%,
			color-mix(in srgb, var(--cool-b) 95%, transparent),
			color-mix(in srgb, var(--cool-b) 45%, transparent) 25%,
			color-mix(in srgb, var(--cool-mid) 18%, transparent) 55%,
			transparent 85%
		);
	}
	/* Idle: every few seconds the thunder in the crate gives it a jolt, the gaps flicker and the tag
	   swings after it. Hover or focus: one jolt and the gaps brighten a tone. */
	@media (prefers-reduced-motion: no-preference) {
		.idle {
			animation: idle-jolt 3.5s 1.2s infinite;
		}
		.gaps {
			animation: idle-flicker 3.5s 1.2s infinite;
		}
		.inside {
			animation: idle-glow 3.5s 1.2s infinite;
		}
		.sway {
			animation: idle-swing 3.5s 1.2s infinite;
		}
		:global(.present:hover) .rock,
		:global(.present:focus-visible) .rock {
			animation: jolt 0.2s;
		}
		:global(.present:hover) .gaps,
		:global(.present:focus-visible) .gaps {
			fill: var(--cool-mid);
		}
	}
	/* A jolt: kicked up fast, landing hard with a small rebound. The crate is hard, so it does not squash. */
	@keyframes idle-jolt {
		0% {
			transform: translateY(0);
			animation-timing-function: var(--ease-out);
		}
		1.7% {
			transform: translateY(max(-2px, calc(var(--u) * -0.5)));
			animation-timing-function: cubic-bezier(0.55, 0, 1, 0.45);
		}
		3.7% {
			transform: translateY(0);
			animation-timing-function: var(--ease-out);
		}
		4.6% {
			transform: translateY(max(-1px, calc(var(--u) * -0.2)));
			animation-timing-function: cubic-bezier(0.55, 0, 1, 0.45);
		}
		5.6%,
		100% {
			transform: translateY(0);
		}
	}
	@keyframes idle-flicker {
		0%,
		1% {
			filter: brightness(1);
		}
		2.5% {
			filter: brightness(1.6);
		}
		4% {
			filter: brightness(1.1);
		}
		5.5% {
			filter: brightness(1.45);
		}
		10%,
		100% {
			filter: brightness(1);
		}
	}
	@keyframes idle-glow {
		0%,
		1%,
		12%,
		100% {
			opacity: 0.55;
		}
		2.5% {
			opacity: 1;
		}
		4% {
			opacity: 0.7;
		}
		5.5% {
			opacity: 0.9;
		}
	}
	/* The tag swings after the jolt and settles, each swing smaller. */
	@keyframes idle-swing {
		0%,
		2% {
			transform: rotate(0deg);
			animation-timing-function: ease-out;
		}
		8% {
			transform: rotate(4deg);
			animation-timing-function: ease-in-out;
		}
		18% {
			transform: rotate(-2.6deg);
			animation-timing-function: ease-in-out;
		}
		28% {
			transform: rotate(1.4deg);
			animation-timing-function: ease-in-out;
		}
		38% {
			transform: rotate(-0.6deg);
			animation-timing-function: ease-in-out;
		}
		48%,
		100% {
			transform: rotate(0deg);
		}
	}
	@keyframes jolt {
		0% {
			transform: translateY(0);
			animation-timing-function: var(--ease-out);
		}
		35% {
			transform: translateY(max(-3px, calc(var(--u) * -0.7)));
			animation-timing-function: cubic-bezier(0.55, 0, 1, 0.45);
		}
		75% {
			transform: translateY(0);
			animation-timing-function: var(--ease-out);
		}
		88% {
			transform: translateY(max(-1px, calc(var(--u) * -0.2)));
			animation-timing-function: ease-in;
		}
		100% {
			transform: translateY(0);
		}
	}

	/* The opening, all on one clock from the moment `go` is set. The idle loops hold where they are,
	   so nothing snaps back. */
	.go .idle,
	.go .gaps,
	.go .inside,
	.go .sway {
		animation-play-state: paused;
	}
	/* Rumble: three jolts, each higher and tipping further, landing hard. */
	.go .rumble {
		animation: rumble 380ms both;
	}
	@keyframes rumble {
		0% {
			transform: translateY(0) rotate(0deg);
			animation-timing-function: var(--ease-out);
		}
		11% {
			transform: translateY(calc(var(--u) * -1)) rotate(0.3deg);
			animation-timing-function: cubic-bezier(0.55, 0, 1, 0.45);
		}
		26% {
			transform: translateY(0) rotate(0deg);
			animation-timing-function: var(--ease-out);
		}
		40% {
			transform: translateY(calc(var(--u) * -1.8)) rotate(-0.6deg);
			animation-timing-function: cubic-bezier(0.55, 0, 1, 0.45);
		}
		58% {
			transform: translateY(0) rotate(0deg);
			animation-timing-function: var(--ease-out);
		}
		76% {
			transform: translateY(calc(var(--u) * -2.6)) rotate(1deg);
			animation-timing-function: cubic-bezier(0.55, 0, 1, 0.45);
		}
		100% {
			transform: translateY(0) rotate(0deg);
		}
	}
	/* The gaps step up the light ramp with each jolt, then flare as the board leans in. */
	.go .gaps {
		animation:
			idle-flicker 3.5s 1.2s infinite paused,
			charge 860ms both,
			discharge 700ms ease-in 1300ms forwards;
	}
	/* Once the board has tipped out of the crate, no more light comes through its gaps. Forwards
	   only, so it does not hold the gaps dark before it starts. */
	@keyframes discharge {
		from {
			fill: var(--cool-b);
			filter: drop-shadow(0 0 var(--u) var(--cool-b));
		}
		to {
			fill: var(--gap-rest);
			filter: drop-shadow(0 0 0 transparent);
		}
	}
	@keyframes charge {
		26% {
			fill: var(--cool-mid);
		}
		58% {
			fill: color-mix(in srgb, var(--cool-b) 60%, var(--cool-mid));
		}
		82% {
			fill: var(--cool-b);
		}
		100% {
			fill: var(--cool-b);
			filter: drop-shadow(0 0 var(--u) var(--cool-b));
		}
	}
	.go .inside {
		animation:
			idle-glow 3.5s 1.2s infinite paused,
			inside-charge 1260ms both;
	}
	@keyframes inside-charge {
		82% {
			filter: brightness(2.2);
		}
		100% {
			filter: brightness(2.2);
			opacity: 0;
		}
	}

	/* The ribbon snaps at the knot: each end recoils toward where it is still wrapped round the
	   crate, then drops off under its own weight. */
	.go .ribbon-end {
		animation:
			recoil 300ms var(--ease-out) 380ms both,
			drop 330ms cubic-bezier(0.55, 0, 1, 0.45) 400ms both;
	}
	.go .end-down {
		animation: recoil-down 330ms cubic-bezier(0.55, 0, 1, 0.45) 380ms both;
	}
	.go .ribbon-end svg {
		animation: ribbon-tip 330ms ease-in 400ms both;
	}
	@keyframes recoil {
		to {
			translate: calc(var(--rx) * var(--u) * 14) calc(var(--ry) * var(--u) * 6);
		}
	}
	@keyframes drop {
		to {
			transform: translateY(calc(var(--h) + var(--u) * 20));
		}
	}
	@keyframes recoil-down {
		to {
			transform: translateY(calc(var(--h) * 0.75));
		}
	}
	@keyframes ribbon-tip {
		to {
			transform: rotate(calc(var(--rx) * -10deg + var(--ry) * 8deg));
		}
	}
	/* The bow strains on the last jolt, then hops off on an arc: squashed on take off, stretched as
	   it falls, tumbling. Its hop only fills forwards, so it does not hold the strain still. */
	.go .bow {
		animation:
			strain 150ms ease-in-out 230ms,
			bow-x 350ms var(--ease-out) 380ms forwards;
	}
	.go .bow-y {
		animation: bow-y 350ms 380ms both;
	}
	@keyframes strain {
		30% {
			transform: scale(1.08, 0.94);
		}
		65% {
			transform: scale(0.96, 1.04);
		}
	}
	@keyframes bow-x {
		to {
			transform: translateX(calc(var(--u) * 16));
		}
	}
	@keyframes bow-y {
		0% {
			transform: translateY(0) rotate(0deg) scale(1.15, 0.8);
			animation-timing-function: var(--ease-out);
		}
		25% {
			transform: translateY(calc(var(--u) * -9)) rotate(12deg) scale(0.95, 1.06);
			animation-timing-function: cubic-bezier(0.55, 0, 1, 0.45);
		}
		100% {
			transform: translateY(calc(var(--h) * 0.75)) rotate(55deg) scale(0.92, 1.12);
		}
	}
	/* The tag drops with the bow, tipping one way and then the other. */
	.go .tag {
		animation:
			tag-drop 330ms cubic-bezier(0.55, 0, 1, 0.45) 400ms both,
			tag-tip 330ms ease-in-out 400ms both;
	}
	@keyframes tag-drop {
		to {
			translate: calc(var(--u) * 8) calc(var(--h) * 0.75);
		}
	}
	@keyframes tag-tip {
		0% {
			rotate: 0deg;
		}
		40% {
			rotate: 10deg;
		}
		100% {
			rotate: -14deg;
		}
	}

	/* Wind up and fall, once the ribbon has left the frame. The board leans in, then tips toward the
	   reader on its bottom hinge. The angles are solved from where its top edge should be on screen
	   (eye level with that edge, perspective 2.2 panel heights), one every 100 ms: the edge moves as
	   the square of time, starting slowly under the board's weight and gathering speed until it leaves
	   through the bottom edge at about 65 deg, just before the board would turn edge on. */
	.go .hinge {
		animation: fall 1320ms 740ms both;
	}
	@keyframes fall {
		0% {
			transform: rotateX(0deg);
			animation-timing-function: ease-in-out;
		}
		9.09% {
			transform: rotateX(2deg);
			animation-timing-function: linear;
		}
		16.67% {
			transform: rotateX(-6.83deg);
			animation-timing-function: linear;
		}
		24.24% {
			transform: rotateX(-12.94deg);
			animation-timing-function: linear;
		}
		31.82% {
			transform: rotateX(-18.86deg);
			animation-timing-function: linear;
		}
		39.39% {
			transform: rotateX(-24.56deg);
			animation-timing-function: linear;
		}
		46.97% {
			transform: rotateX(-30.07deg);
			animation-timing-function: linear;
		}
		54.55% {
			transform: rotateX(-35.4deg);
			animation-timing-function: linear;
		}
		62.12% {
			transform: rotateX(-40.6deg);
			animation-timing-function: linear;
		}
		69.7% {
			transform: rotateX(-45.69deg);
			animation-timing-function: linear;
		}
		77.27% {
			transform: rotateX(-50.72deg);
			animation-timing-function: linear;
		}
		84.85% {
			transform: rotateX(-55.72deg);
			animation-timing-function: linear;
		}
		92.42% {
			transform: rotateX(-60.74deg);
			animation-timing-function: linear;
		}
		100% {
			transform: rotateX(-66deg);
		}
	}
	/* The top end is edge on while the board stands; it comes into view as the board tips. */
	.go .end {
		animation: end-in 200ms ease-out 910ms both;
	}
	@keyframes end-in {
		to {
			opacity: 1;
		}
	}
	/* The face turns down, away from the sky, and darkens. */
	.go .face {
		animation: turn-down 1200ms ease-in 860ms both;
	}
	@keyframes turn-down {
		to {
			filter: brightness(0.55);
		}
	}

	/* The lightning flashes out of the opening, flickers twice and fades. It lights what stands in
	   its way too: the board's top end, the top of its face and the edges of its gaps. */
	.go .flash,
	.go .halo,
	.go .glare,
	.go .end-glare {
		animation: flicker 300ms 960ms both;
	}
	.flash,
	.glare {
		--peak: 1;
	}
	@keyframes flicker {
		0% {
			opacity: 0;
		}
		13% {
			opacity: var(--peak);
		}
		30% {
			opacity: calc(var(--peak) * 0.4);
		}
		44% {
			opacity: calc(var(--peak) * 0.85);
		}
		63% {
			opacity: calc(var(--peak) * 0.3);
		}
		100% {
			opacity: 0;
		}
	}

	/* The board hits the flat car: the arc's light flares from the bottom edge, flickers twice like
	   the flash did and dies away slowly. It is light, not specks, so it reads apart from the snow
	   and crosses no code line. */
	.go .impact {
		animation: impact 540ms 2060ms both;
	}
	@keyframes impact {
		0% {
			opacity: 0;
			animation-timing-function: var(--ease-out);
		}
		7% {
			opacity: 1;
		}
		16% {
			opacity: 0.55;
		}
		25% {
			opacity: 0.85;
			animation-timing-function: cubic-bezier(0.33, 0, 0.67, 1);
		}
		100% {
			opacity: 0;
		}
	}

	/* The code powers on as the opening is about a tenth of the panel (`onreveal`); the panel's power
	   on then reads as the flash settling. */
	.go .reveal {
		animation: clock 1060ms linear both;
	}
	.go .done {
		animation: clock 2600ms linear both;
	}
	@keyframes clock {
		to {
			opacity: 0;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.crate *,
		.crate *::before {
			animation: none !important;
			transition: none !important;
		}
	}
</style>

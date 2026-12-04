<script lang="ts">
	import type { UnwrapProps } from '#lib/extras.js';

	/**
	 * Day 4, Perilous Pier: the port's fussy old printer, taught a four colour pattern, runs along the
	 * storm scoured barcode that hangs over the container door, stamping its pattern again and again
	 * until every grey gap takes a colour; its blade snips the last, cut short pass, the freed barcode
	 * swings down on its one remaining hanger and drops away, and the code powers on inside.
	 *
	 * Everything is drawn in whole art pixels sized from the panel. The barcode is 22 bars on a grid of
	 * 30 slots: four to the left where the printer parks, two of blank label each side of the bars, and
	 * two to the right where the cut short last pass overhangs. The printer is four slots wide, one pip
	 * over each bar it stamps, so each trip covers four bars.
	 *
	 * Beats (ms): anticipation 0 to 560 (the pips light in pattern order, the carriage winds back),
	 * print run 560 to 2160 (six trips of 267 ms: a 120 ms hop and a press that stamps the four bars
	 * below; the sixth stamps two, then the blade drops 2060 to 2160 and snips the right hanger),
	 * `onreveal` at 2160 as the swing starts, swing and drop 2160 to 2880 (the sheet turns down round
	 * its left hanger, then falls away; the rail and printer lift off the top from 2500), `onopened`
	 * at 2880 when the drop ends.
	 */
	let { opening, onopened, onreveal, compact = false }: UnwrapProps = $props();

	let w = $state(0);
	let h = $state(0);
	let tagW = $state(0);

	/** The printer's pattern, one token per colour, the same as day 2's rainbow. */
	const PATTERN = ['--cool-a', '--warm-a', '--cool-b', '--warm-b'];
	/** The bars the storm scoured: three stretches of grey static. */
	const SCOURED = new Set([2, 3, 4, 9, 10, 11, 16, 17]);
	const BARS = 22;
	/** When trip k of the print run starts; it presses 120 ms later. */
	const trip = (k: number) => 560 + (800 / 3) * k;

	/** A small fixed hash, so the static looks random but stays put. */
	const hash = (n: number) => {
		const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
		return x - Math.floor(x);
	};
	const cell = (x: number, y: number, cw = 1, ch = 1) => `M${x} ${y}h${cw}v${ch}h${-cw}z`;

	const art = $derived.by(() => {
		/** One art pixel in screen pixels. */
		const u = Math.max(compact ? 1 : 2, Math.floor(w / 190));
		const W = Math.ceil(w / u);
		const H = Math.ceil(h / u);
		const slot = Math.max(3, Math.floor((W - 4) / 30));
		const b = slot - 1;
		const x0 = Math.floor((W - 30 * slot) / 2) + 4 * slot;
		const at = (i: number) => x0 + i * slot;
		/** The carriage's height, in proportion to the slots it spans. */
		const ch = Math.max(8, Math.round(slot * 1.5) + 2);
		/**
		 * The rail's top row: room above it for the carriage and its hop, and 16 px more, since on a
		 * phone the pinned bench overlaps the top of the code panel.
		 */
		const rail = Math.max(ch + 5 + Math.ceil(16 / u), Math.round(H * 0.09));
		const top = rail + 5;
		const barTop = top + 3;
		// The tag (two lines of pixel type) hangs below the bars at the lower right.
		const fs = Math.min(21.6, Math.max(15, 0.052 * Math.min(w, h)));
		const tagRows = Math.ceil((2 * fs + 2 * u + 4 + 3 * u) / u) + 3;
		const barBottom = compact ? H - 3 : H - 2 - tagRows;
		const barH = Math.max(4, barBottom - barTop);

		const bars = Array.from({ length: BARS }, (_, i) => {
			const grey = SCOURED.has(i);
			const x = at(i);
			let a = '';
			let c = '';
			if (grey)
				for (let y = barTop; y < barTop + barH; y++)
					for (let dx = 0; dx < b; dx++) {
						const n = i * 7919 + y * 131 + dx;
						if (hash(n) < 0.2) a += cell(x + dx, y);
						if (hash(n + 0.5) < 0.2) c += cell(x + dx, y);
					}
			return { i, x, grey, token: PATTERN[i % 4], press: trip(Math.floor(i / 4)) + 120, a, c };
		});

		// Rivets along the beam, a slot apart.
		let rivets = '';
		for (let x = 2; x < W - 1; x += slot * 2) rivets += cell(x, 2) + cell(x, rail - 3);

		const p = Math.max(2, b - 2);
		const ph = Math.max(2, Math.round(slot * 0.5));
		const cw = 4 * slot - 1;
		const pips = PATTERN.map((token, j) => ({ token, j, x: j * slot + Math.floor((b - p) / 2) }));

		return {
			u,
			W,
			H,
			slot,
			b,
			rail,
			top,
			barTop,
			barH,
			barBottom,
			bars,
			rivets,
			p,
			ph,
			ch,
			cw,
			pips,
			/** The carriage parks over slots -4 to -1; each trip moves it four slots. */
			park: at(-4),
			/** The hangers: the left one is the pivot; the right one sits under the blade on the last pass. */
			left: at(-2),
			right: at(24) - 1,
			/** Where the tag's thread hangs from, above the blank label right of the bars. */
			eyelet: at(22) + Math.floor(slot / 2)
		};
	});

	const tagX = $derived(Math.max(tagW / 2 + 4 * art.u, Math.min(art.eyelet * art.u, w - tagW / 2 - 4 * art.u)));

	let revealed = false;
	function reveal(event: AnimationEvent) {
		if (event.target !== event.currentTarget || revealed) return;
		revealed = true;
		onreveal?.();
	}
	/** The sheet has dropped out of the panel and the beam has lifted off; nothing moves after. */
	const OPEN_MS = 2880;
	$effect(() => {
		if (!opening) return;
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
			onopened();
			return;
		}
		const timer = setTimeout(onopened, OPEN_MS);
		return () => clearTimeout(timer);
	});
</script>

<div
	class="unwrap"
	class:opening
	bind:clientWidth={w}
	bind:clientHeight={h}
	style:--u="{art.u}px"
	style:--g="{4 * art.slot * art.u}px"
	style:--h="{h}px"
	style:--lift="{(art.rail + 8) * art.u}px"
	aria-hidden="true"
>
	{#if w && h}
		<!-- The barcode sheet: it turns round its left hanger, then falls. -->
		<div class="fall">
			<div class="sheet" style:transform-origin="{(art.left + 0.5) * art.u}px {art.top * art.u}px" onanimationstart={reveal}>
				<svg width={art.W * art.u} height={(art.H + 2) * art.u} viewBox="0 0 {art.W} {art.H + 2}">
					<rect class="paper" x="0" y={art.top} width={art.W} height={art.H + 2 - art.top} />
					<rect class="edge" x="0" y={art.top} width={art.W} height="1" />
					{#each [art.left, art.right] as x (x)}
						<rect class="hanger" {x} y={art.rail + 3} width="1" height="2" />
						<rect class="eye" x={x - 1} y={art.top} width="3" height="1" />
					{/each}
					{#each art.bars as bar (bar.i)}
						<g style:--d="{bar.press}ms">
							<rect class="ink" class:grey={bar.grey} x={bar.x} y={art.barTop} width={art.b} height={art.barH} style:fill="color-mix(in srgb, var({bar.token}) 38%, var(--bg))" />
							<rect class="cap" class:grey={bar.grey} x={bar.x} y={art.barTop} width={art.b} height="1" style:fill="color-mix(in srgb, var({bar.token}) 62%, var(--bg))" />
							{#if bar.grey}
								<g class="static">
									<rect class="scour" x={bar.x} y={art.barTop} width={art.b} height={art.barH} />
									<path class="noise still" d={bar.a} />
									<path class="noise flick" d={bar.c} />
								</g>
								<rect class="glow" x={bar.x} y={art.barTop} width={art.b} height={art.barH} style:fill="color-mix(in srgb, var({bar.token}) 88%, var(--bg))" />
							{:else}
								<rect class="click" x={bar.x} y={art.barTop} width={art.b} height={art.barH} />
							{/if}
						</g>
					{/each}
					{#if !compact}
						<rect class="thread" x={art.eyelet} y={art.barBottom + 1} width="1" height="3" />
					{/if}
				</svg>
				{#if !compact}
					<span class="tag" style:left="{tagX}px" style:top="{(art.barBottom + 4) * art.u}px" bind:offsetWidth={tagW}>
						<span class="gt-warm">unwrap the code</span><span class="dim">spoilers inside</span>
					</span>
				{/if}
			</div>
		</div>

		<!-- The beam over the door: the rail, the hangers' upper ends, and the printer on the rail. -->
		<div class="beam">
			<svg width={art.W * art.u} height={(art.rail + 3) * art.u} viewBox="0 0 {art.W} {art.rail + 3}">
				<rect class="steel" x="0" y="0" width={art.W} height={art.rail} />
				<path class="rivet" d={art.rivets} />
				<rect class="rail" x="0" y={art.rail} width={art.W} height="2" />
				<rect class="rail-lit" x="0" y={art.rail} width={art.W} height="1" />
				{#each [art.left, art.right] as x (x)}
					<rect class="hanger" {x} y={art.rail + 2} width="1" height="1" />
				{/each}
			</svg>
			<span class="spark" style:left="{art.right * art.u}px" style:top="{(art.rail + 3) * art.u}px"></span>
			<div class="travel" style:left="{art.park * art.u}px" style:top="{(art.rail - art.ch) * art.u}px">
				<div class="nudge">
					<div class="hop">
						<svg width={art.cw * art.u} height={art.ch * art.u} viewBox="0 0 {art.cw} {art.ch}">
							<rect class="body" x="0" y="0" width={art.cw} height={art.ch - 1} />
							<rect class="body-lit" x="0" y="0" width={art.cw} height="1" />
							<rect class="face" x="1" y="2" width={art.cw - 2} height={art.ch - 5} />
							<rect class="body-dark" x="0" y={art.ch - 2} width={art.cw} height="1" />
							<rect class="wheel" x="1" y={art.ch - 1} width="2" height="1" />
							<rect class="wheel" x={art.cw - 3} y={art.ch - 1} width="2" height="1" />
							{#each art.pips as pip (pip.j)}
								<rect class="pip" x={pip.x} y={Math.floor((art.ch - 1 - art.ph) / 2)} width={art.p} height={art.ph} style:fill="color-mix(in srgb, var({pip.token}) 22%, var(--bg))" />
								<rect class="pip-lit" style:--j={pip.j} style:color="var({pip.token})" x={pip.x} y={Math.floor((art.ch - 1 - art.ph) / 2)} width={art.p} height={art.ph} style:fill="var({pip.token})" />
							{/each}
						</svg>
						<span class="blade" style:left="{art.cw * art.u}px" style:top="{art.ch * art.u}px"></span>
					</div>
				</div>
			</div>
		</div>
	{/if}
</div>

<style>
	.unwrap {
		--fall: cubic-bezier(0.55, 0, 1, 0.45);
		position: absolute;
		inset: 0;
		overflow: hidden;
		container-type: size;
	}
	svg {
		display: block;
		shape-rendering: crispEdges;
	}
	.fall,
	.sheet,
	.beam {
		position: absolute;
		inset: 0;
	}

	/* The label: dark paper, so the replay's line glows through it. */
	.paper {
		fill: color-mix(in srgb, var(--line) 42%, var(--bg));
	}
	.edge {
		fill: var(--line);
	}
	.hanger {
		fill: var(--dim);
	}
	.eye {
		fill: var(--cool-mid);
		opacity: 0.6;
	}
	.thread {
		fill: var(--warm-b);
	}
	.ink.grey,
	.cap.grey {
		opacity: 0;
	}
	.scour {
		fill: color-mix(in srgb, var(--line) 75%, var(--bg));
	}
	.noise {
		fill: var(--dim);
	}
	.flick {
		opacity: 0;
	}
	.glow,
	.click {
		opacity: 0;
	}
	.click {
		fill: var(--warm-a);
	}

	.tag {
		position: absolute;
		translate: -50% 0;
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

	.steel {
		fill: color-mix(in srgb, var(--line) 70%, var(--bg));
	}
	.rivet {
		fill: var(--line);
	}
	.rail {
		fill: var(--dim);
	}
	.rail-lit {
		fill: color-mix(in srgb, var(--cool-mid) 55%, var(--bg));
	}
	.travel,
	.spark {
		position: absolute;
	}
	.body {
		fill: var(--dim);
	}
	.body-lit {
		fill: var(--cool-mid);
	}
	.body-dark {
		fill: var(--line);
	}
	.face {
		fill: var(--bg);
	}
	.wheel {
		fill: var(--cool-b);
	}
	.pip-lit {
		opacity: 0;
		filter: drop-shadow(0 0 1.5px currentColor);
	}
	/* The blade, folded up beside the carriage; it drops round its pivot at the carriage's foot. */
	.blade {
		position: absolute;
		width: var(--u);
		height: calc(var(--u) * 5);
		background: linear-gradient(var(--cool-b) 0 60%, var(--cool-mid) 0);
		transform-origin: 50% 0;
		rotate: 180deg;
	}
	.spark {
		width: calc(var(--u) * 3);
		height: calc(var(--u) * 3);
		margin: calc(var(--u) * -1) 0 0 calc(var(--u) * -1);
		background: var(--warm-a);
		box-shadow: 0 0 calc(var(--u) * 4) calc(var(--u) * 1.5) rgba(255, 226, 122, 0.6);
		opacity: 0;
	}

	@media (prefers-reduced-motion: no-preference) {
		/* Idle: the scoured bars flicker as static, two frames every 700 ms. */
		.flick {
			animation: flick 700ms step-end infinite;
		}
		.still {
			animation: still 700ms step-end infinite;
		}
		@keyframes flick {
			0% {
				opacity: 0;
			}
			88.571% {
				opacity: 1;
			}
		}
		@keyframes still {
			0% {
				opacity: 1;
			}
			88.571% {
				opacity: 0;
			}
		}

		/* Hover: the printer warms up, its pips blinking once in order and the carriage nudging over. */
		.nudge {
			transition: translate 0.2s var(--ease-out);
		}
		:global(.present:hover) .nudge,
		:global(.present:focus-visible) .nudge {
			translate: var(--u) 0;
		}
		.opening .nudge {
			translate: 0 0 !important;
		}
		:global(.present:hover) .pip-lit,
		:global(.present:focus-visible) .pip-lit {
			animation: blink 360ms var(--ease-out) calc(var(--j) * 80ms) both;
		}
		@keyframes blink {
			0%,
			100% {
				opacity: 0;
			}
			35% {
				opacity: 1;
			}
		}

		/*
		 * The unwrap, 2880 ms.
		 *   0 to 560      anticipation: the pips light in pattern order, 110 ms apart; the carriage winds back
		 *   560 to 2160   six trips, never overlapping: hop four slots (120 ms), press and stamp (147 ms)
		 *   2060 to 2160  the blade drops and snips the right hanger; a spark at the cut
		 *   2160 to 2880  the sheet swings down round its left hanger (`onreveal` as it starts), from 2520 it
		 *                 falls away (from 2520); 2500 to 2880 the beam and printer lift off the top (quiet)
		 */
		.unwrap.opening .pip-lit {
			animation: light 120ms var(--ease-out) calc(60ms + var(--j) * 110ms) both;
		}
		@keyframes light {
			from {
				opacity: 0;
			}
			to {
				opacity: 1;
			}
		}
		.opening .travel {
			animation: travel 2880ms both;
		}
		/* Parked at slot -4; trip k ends four slots on, over bars 4k to 4k + 3. */
		@keyframes travel {
			0% {
				translate: 0 0;
				animation-timing-function: var(--ease-out);
			}
			19.444% {
				translate: calc(var(--u) * -2) 0;
				animation-timing-function: var(--ease-out);
			}
			23.611%,
			28.704% {
				translate: var(--g) 0;
				animation-timing-function: var(--ease-out);
			}
			32.87%,
			37.963% {
				translate: calc(var(--g) * 2) 0;
				animation-timing-function: var(--ease-out);
			}
			42.13%,
			47.222% {
				translate: calc(var(--g) * 3) 0;
				animation-timing-function: var(--ease-out);
			}
			51.389%,
			56.481% {
				translate: calc(var(--g) * 4) 0;
				animation-timing-function: var(--ease-out);
			}
			60.648%,
			65.741% {
				translate: calc(var(--g) * 5) 0;
				animation-timing-function: var(--ease-out);
			}
			69.907%,
			100% {
				translate: calc(var(--g) * 6) 0;
			}
		}
		/* Each trip: up off the rail and down (an arc with the travel), then a one pixel press. */
		.opening .hop {
			animation: hop 2880ms both;
		}
		@keyframes hop {
			0%,
			19.444% {
				translate: 0 0;
				animation-timing-function: var(--ease-out);
			}
			21.528% {
				translate: 0 calc(var(--u) * -2);
				animation-timing-function: var(--fall);
			}
			23.611% {
				translate: 0 0;
				animation-timing-function: var(--ease-out);
			}
			24.653% {
				translate: 0 var(--u);
				animation-timing-function: var(--ease-out);
			}
			27.431%,
			28.704% {
				translate: 0 0;
				animation-timing-function: var(--ease-out);
			}
			30.787% {
				translate: 0 calc(var(--u) * -2);
				animation-timing-function: var(--fall);
			}
			32.87% {
				translate: 0 0;
				animation-timing-function: var(--ease-out);
			}
			33.912% {
				translate: 0 var(--u);
				animation-timing-function: var(--ease-out);
			}
			36.69%,
			37.963% {
				translate: 0 0;
				animation-timing-function: var(--ease-out);
			}
			40.046% {
				translate: 0 calc(var(--u) * -2);
				animation-timing-function: var(--fall);
			}
			42.13% {
				translate: 0 0;
				animation-timing-function: var(--ease-out);
			}
			43.171% {
				translate: 0 var(--u);
				animation-timing-function: var(--ease-out);
			}
			45.949%,
			47.222% {
				translate: 0 0;
				animation-timing-function: var(--ease-out);
			}
			49.306% {
				translate: 0 calc(var(--u) * -2);
				animation-timing-function: var(--fall);
			}
			51.389% {
				translate: 0 0;
				animation-timing-function: var(--ease-out);
			}
			52.431% {
				translate: 0 var(--u);
				animation-timing-function: var(--ease-out);
			}
			55.208%,
			56.481% {
				translate: 0 0;
				animation-timing-function: var(--ease-out);
			}
			58.565% {
				translate: 0 calc(var(--u) * -2);
				animation-timing-function: var(--fall);
			}
			60.648% {
				translate: 0 0;
				animation-timing-function: var(--ease-out);
			}
			61.69% {
				translate: 0 var(--u);
				animation-timing-function: var(--ease-out);
			}
			64.468%,
			65.741% {
				translate: 0 0;
				animation-timing-function: var(--ease-out);
			}
			67.824% {
				translate: 0 calc(var(--u) * -2);
				animation-timing-function: var(--fall);
			}
			69.907% {
				translate: 0 0;
				animation-timing-function: var(--ease-out);
			}
			70.949% {
				translate: 0 var(--u);
				animation-timing-function: var(--ease-out);
			}
			73.727%,
			100% {
				translate: 0 0;
			}
		}

		/* The press stamps the bars below: scoured ones glow up out of the static, known ones click. */
		.opening .ink.grey,
		.opening .cap.grey {
			animation: ink 147ms var(--ease-out) var(--d) both;
		}
		@keyframes ink {
			from {
				opacity: 0;
			}
			to {
				opacity: 1;
			}
		}
		.opening .static {
			animation: clear 147ms var(--ease-out) var(--d) both;
		}
		@keyframes clear {
			to {
				opacity: 0;
			}
		}
		.opening .glow {
			animation: glow 320ms var(--ease-out) var(--d) both;
		}
		@keyframes glow {
			0% {
				opacity: 0;
			}
			25% {
				opacity: 0.9;
			}
			100% {
				opacity: 0;
			}
		}
		.opening .click {
			animation: click 200ms var(--ease-out) var(--d) both;
		}
		@keyframes click {
			0% {
				opacity: 0;
			}
			20% {
				opacity: 0.55;
			}
			100% {
				opacity: 0;
			}
		}

		/* The blade swings down past the carriage's side, hits, rebounds a hair and settles. */
		.opening .blade {
			animation: blade 200ms 2060ms both;
		}
		@keyframes blade {
			0% {
				rotate: 180deg;
				animation-timing-function: var(--fall);
			}
			50% {
				rotate: 360deg;
				animation-timing-function: var(--ease-out);
			}
			75% {
				rotate: 348deg;
				animation-timing-function: ease-in;
			}
			100% {
				rotate: 360deg;
			}
		}
		.opening .spark {
			animation: spark 180ms var(--ease-out) 2160ms both;
		}
		@keyframes spark {
			0% {
				opacity: 0;
			}
			20% {
				opacity: 1;
			}
			100% {
				opacity: 0;
			}
		}

		/* Freed at the right, the sheet swings down round its left hanger under gravity, then drops. */
		.opening .sheet {
			animation: swing 720ms var(--fall) 2160ms both;
		}
		@keyframes swing {
			from {
				rotate: 0deg;
			}
			to {
				rotate: 90deg;
			}
		}
		.opening .fall {
			animation: drop 360ms var(--fall) 2520ms both;
		}
		@keyframes drop {
			from {
				translate: 0 0;
			}
			to {
				translate: 0 var(--h);
			}
		}
		.opening .beam {
			animation: lift 380ms var(--fall) 2500ms both;
		}
		@keyframes lift {
			from {
				translate: 0 0;
			}
			to {
				translate: 0 calc(var(--lift) * -1);
			}
		}
	}
</style>

<script lang="ts">
	import type { UnwrapProps } from '#lib/extras.js';

	/**
	 * Day 4, Perilous Pier: the port's fussy old printer, taught a four colour pattern, runs along the
	 * storm scoured barcode that hangs over the container door, stamping its pattern again and again
	 * until every grey gap takes a colour; its blade snips the last, cut short pass, the freed barcode
	 * swings down on its one remaining hanger and drops away, the crane hoists the beam off, and the
	 * code powers on inside.
	 *
	 * Everything is drawn in whole art pixels sized from the panel. The barcode is 22 bars on a grid of
	 * 30 slots: four to the left where the printer parks, two of blank label each side of the bars, and
	 * two to the right where the cut short last pass overhangs. The printer is four slots wide, one pip
	 * over each bar it stamps, so each trip covers four bars. Every prop (the blade, the hangers, the
	 * spark, the hop, the wind back) is sized from the panel in whole art pixels, so it grows with it.
	 *
	 * The beam hangs from two crane cables. A dark back plate behind the sheet fills the rows between
	 * the rail and the sheet's top edge, so nothing of the code shows through until the beam is hoisted.
	 *
	 * Beats (ms): anticipation 0 to 560 (the pips light in pattern order, the carriage winds back),
	 * print run 560 to 2160 (six trips of 267 ms: a 120 ms hop and a press that stamps the four bars
	 * below; the sixth stamps two, then the blade winds up and chops the right hanger, 1960 to 2140,
	 * a spark at the cut), `onreveal` at 2160 as the swing starts, swing and drop 2160 to 2880 (the
	 * sheet turns down round its left hanger; the cables tug at 2480, the sheet slips off and falls
	 * from 2500 while the beam is hoisted out of the top, slow in and slow out), `onopened` when the
	 * hoist ends at 2880. The hoist's own `animationend` calls it, so a faster playback rate (the
	 * year page) ends it sooner and no timer outlives the motion.
	 */
	let { opening, onopened, onreveal, compact = false }: UnwrapProps = $props();

	let w = $state(0);
	let h = $state(0);
	let tagW = $state(0);
	let root: HTMLElement | undefined = $state();

	/**
	 * How far the panel's own frame cuts into this box on each side, in px. A comic panel on the year
	 * page is clipped to a slanted quadrilateral by an ancestor's `clip-path`; the beam, the printer
	 * and the bars keep inside it, while the paper and the back plate still fill the whole box.
	 */
	type Insets = { t: number; r: number; b: number; l: number };
	let clip: Insets = $state({ t: 0, r: 0, b: 0, l: 0 });

	/** A length from a computed `clip-path` (`12px`, `40%`, `calc(100% - 12px)`) along a side of `size` px. */
	function length(token: string, size: number) {
		let total = 0;
		for (const [, sign, n, unit] of token.matchAll(/([+-]?)\s*([\d.]+)(px|%)/g))
			total += (sign === '-' ? -1 : 1) * (unit === '%' ? (Number(n) / 100) * size : Number(n));
		return total;
	}
	function measureClip(el: HTMLElement): Insets {
		const none = { t: 0, r: 0, b: 0, l: 0 };
		for (let a = el.parentElement; a; a = a.parentElement) {
			const path = getComputedStyle(a).clipPath;
			if (!path.startsWith('polygon(')) continue;
			const box = a.getBoundingClientRect();
			const tokens = path.slice(8, -1).split(',').map((pt) => pt.trim().match(/calc\([^)]*\)|[-\d.]+(?:px|%)?/g) ?? []);
			if (tokens.length !== 4 || tokens.some((t) => t.length !== 2)) return none;
			const [tl, tr, br, bl] = tokens.map(([x, y]) => ({ x: box.left + length(x, box.width), y: box.top + length(y, box.height) }));
			const me = el.getBoundingClientRect();
			const out = (n: number) => Math.max(0, Math.ceil(n) + 1);
			return {
				t: out(Math.max(tl.y, tr.y) - me.top),
				r: out(me.right - Math.min(tr.x, br.x)),
				b: out(me.bottom - Math.min(br.y, bl.y)),
				l: out(Math.max(tl.x, bl.x) - me.left)
			};
		}
		return none;
	}
	$effect(() => {
		if (!compact || !root || !w || !h) return;
		clip = measureClip(root);
	});

	/** The printer's pattern, one token per colour, the same as day 2's rainbow. */
	const PATTERN = ['--cool-a', '--warm-a', '--cool-b', '--warm-b'];
	/** The bars the storm scoured: three stretches of grey static. */
	const SCOURED = new Set([2, 3, 4, 9, 10, 11, 16, 17]);
	const BARS = 22;
	/** When trip k of the print run starts; it presses 120 ms later. */
	const trip = (k: number) => 560 + (800 / 3) * k;
	/** The sparks thrown off by the cut: how far each flies, in slots (x right, y up before it falls). */
	const CHIPS = [
		[1.7, 1.3],
		[2.6, 0.5],
		[0.8, 2],
		[-1, 1.5],
		[2.1, -0.6]
	];

	/** A small fixed hash, so the static looks random but stays put. */
	const hash = (n: number) => {
		const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
		return x - Math.floor(x);
	};
	const cell = (x: number, y: number, cw = 1, ch = 1) => `M${x} ${y}h${cw}v${ch}h${-cw}z`;

	const art = $derived.by(() => {
		/**
		 * One art pixel in screen pixels. A compact panel can be wide and short, so its pixel is sized
		 * from the height as well, to leave enough rows for the beam and the bars.
		 */
		const u = compact
			? Math.max(1, Math.floor(Math.min(w - clip.l - clip.r, 2.5 * (h - clip.t - clip.b)) / 190))
			: Math.max(2, Math.floor(w / 190));
		const W = Math.ceil(w / u);
		const H = Math.ceil(h / u);
		/** The frame's cut on each side, in art pixels: the props keep inside it. */
		const mL = Math.ceil(clip.l / u);
		const mR = Math.ceil(clip.r / u);
		const mT = Math.ceil(clip.t / u);
		const mB = Math.ceil(clip.b / u);
		const inner = W - mL - mR;
		const slot = Math.max(3, Math.floor((inner - 4) / 30));
		const b = slot - 1;
		const x0 = mL + Math.floor((inner - 30 * slot) / 2) + 4 * slot;
		const at = (i: number) => x0 + i * slot;
		/**
		 * On a phone the pinned bench overlaps the top 16 px of the code panel, so the full size keeps
		 * that much more above the beam; compact has no bench, but keeps below its frame's top edge.
		 */
		const bench = compact ? mT : Math.ceil(16 / u);
		/**
		 * The beam's props (cables, carriage height, hop, hangers, blade) scale with `v`: the slot, or
		 * less when the panel is too short for a beam that tall, so the beam keeps to about a quarter
		 * of the panel and the bars keep the rest.
		 */
		const props = (v: number) => {
			const ch = Math.max(8, Math.round(v * 1.5) + 2);
			const hop = Math.max(2, Math.round(v / 3));
			const cables = Math.max(3, Math.round(v * 0.8));
			const gap = Math.max(6, Math.round(v * 1.2));
			return { ch, hop, cables, gap, rows: cables + ch + hop + 3 + gap };
		};
		let v = slot;
		while (v > 3 && props(v).rows > 0.26 * (H - bench - mB)) v--;
		const { ch, hop, cables, gap } = props(v);
		const wind = Math.min(at(-4) - mL - 1, Math.max(3, Math.round(slot * 0.75)));
		/** The rows above the beam where the crane's cables show. */
		const steelTop = bench + cables;
		/** The rail's top row: room above it, on the steel, for the carriage and its hop. */
		const rail = steelTop + ch + hop + 1;
		/** The hangers run from under the rail to the sheet's top edge; the blade cuts them at `cut`. */
		const top = rail + 2 + gap;
		const cut = rail + 2 + Math.floor(gap / 2);
		const barTop = top + 3;
		// The tag (two lines of pixel type) hangs below the bars at the lower right.
		const fs = Math.min(21.6, Math.max(15, 0.052 * Math.min(w, h)));
		const tagRows = Math.ceil((2 * fs + 2 * u + 4 + 3 * u) / u) + 3;
		const barBottom = compact ? H - 3 - mB : H - 2 - tagRows;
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
		for (let x = 2; x < W - 1; x += slot * 2) rivets += cell(x, steelTop + 2) + cell(x, rail - 3);

		const p = Math.max(2, b - 1);
		const ph = Math.min(ch - 5, Math.max(3, Math.round(v * 0.6)));
		const cw = 4 * slot - 1;
		const pips = PATTERN.map((token, j) => ({ token, j, x: j * slot + Math.floor((b - p) / 2) }));

		/** The blade: folded up beside the carriage's right side, it drops onto the right hanger. */
		const bw = Math.max(3, Math.round(v * 0.6));
		const bl = cut - rail + 3;
		const bladeX = at(24) - 1;
		/** The hangers, as wide as the props around them; the right one sits under the blade. */
		const hw = Math.max(2, Math.round(v / 4));
		const left = at(-2);
		const right = bladeX + Math.floor((bw - hw) / 2);

		/** The spark at the cut: a plus of gold light round a white hot core, and chips thrown off in arcs. */
		const arm = Math.max(2, Math.round(v * 0.5));
		const thick = Math.max(1, Math.round(v / 4));
		const chip = Math.max(2, Math.round(v / 3));

		return {
			u,
			W,
			H,
			slot,
			b,
			hop,
			wind,
			steelTop,
			rail,
			top,
			cut,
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
			bw,
			bl,
			bladeX,
			hw,
			left,
			right,
			arm,
			thick,
			chip,
			/** The crane's cables, a fifth of the way in from each end. */
			cables: [mL + Math.floor(inner / 5), W - 1 - mR - Math.floor(inner / 5)],
			/** The carriage parks over slots -4 to -1; each trip moves it four slots. */
			park: at(-4),
			/** Where the tag's thread hangs from, above the blank label right of the bars. */
			eyelet: at(22) + Math.floor(slot / 2)
		};
	});

	const tagX = $derived(Math.max(tagW / 2 + 4 * art.u, Math.min(art.eyelet * art.u, w - tagW / 2 - 4 * art.u)));
	const flash = $derived(2 * art.arm + art.thick);

	let revealed = false;
	function reveal(event: AnimationEvent) {
		if (event.target !== event.currentTarget || revealed) return;
		revealed = true;
		onreveal?.();
	}
	/** The beam's hoist is the last motion: when it ends the code is bare, and nothing moves after. */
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

<div
	bind:this={root}
	class="unwrap"
	class:opening
	bind:clientWidth={w}
	bind:clientHeight={h}
	style:--u="{art.u}px"
	style:--g="{4 * art.slot * art.u}px"
	style:--s="{art.slot * art.u}px"
	style:--hop="{art.hop * art.u}px"
	style:--wind="{art.wind * art.u}px"
	style:--h="{h}px"
	style:--lift="{(art.top + 2) * art.u}px"
	aria-hidden="true"
>
	{#if w && h}
		<!-- The beam's back plate: dark, behind the hangers, down past the sheet's top edge. -->
		<div class="back hoist" style:height="{(art.top + 2) * art.u}px"></div>

		<!-- The barcode sheet: it turns round its left hanger, then falls. -->
		<div class="fall">
			<div class="sheet" style:transform-origin="{(art.left + art.hw / 2) * art.u}px {art.top * art.u}px" onanimationstart={reveal}>
				<svg width={art.W * art.u} height={(art.H + 2) * art.u} viewBox="0 0 {art.W} {art.H + 2}">
					<rect class="paper" x="0" y={art.top} width={art.W} height={art.H + 2 - art.top} />
					<rect class="edge" x="0" y={art.top} width={art.W} height="1" />
					{#each [art.left, art.right] as x (x)}
						<rect class="hanger" {x} y={art.cut} width={art.hw} height={art.top - art.cut} />
						<rect class="eye" x={x - 1} y={art.top} width={art.hw + 2} height="1" />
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

		<!-- The beam over the door, hung from the crane: cables, steel, rail, the hangers' upper ends, the printer. -->
		<div class="beam hoist" onanimationend={finish}>
			<svg width={art.W * art.u} height={art.cut * art.u} viewBox="0 0 {art.W} {art.cut}">
				{#each art.cables as x (x)}
					<rect class="cable" {x} y="0" width="1" height={art.steelTop - 2} />
					<rect class="cable-lit" {x} y="0" width="1" height={art.steelTop - 2} />
					<rect class="shackle" x={x - 1} y={art.steelTop - 2} width="3" height="2" />
				{/each}
				<rect class="steel" x="0" y={art.steelTop} width={art.W} height={art.rail - art.steelTop} />
				<rect class="steel-lit" x="0" y={art.steelTop} width={art.W} height="1" />
				<path class="rivet" d={art.rivets} />
				<rect class="rail" x="0" y={art.rail} width={art.W} height="2" />
				<rect class="rail-lit" x="0" y={art.rail} width={art.W} height="1" />
				{#each [art.left, art.right] as x (x)}
					<rect class="hanger" {x} y={art.rail + 2} width={art.hw} height={art.cut - art.rail - 2} />
				{/each}
			</svg>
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
						<!-- The blade, folded up beside the carriage; it pivots at the carriage's foot. -->
						<span class="blade" style:left="{art.cw * art.u}px" style:top="{art.ch * art.u}px" style:width="{art.bw * art.u}px" style:height="{art.bl * art.u}px"></span>
					</div>
				</div>
			</div>
			<!-- The spark where the blade bites through the hanger. -->
			<div class="snip" style:left="{(art.right + art.hw / 2) * art.u}px" style:top="{(art.cut + 0.5) * art.u}px">
				<svg class="flash" width={flash * art.u} height={flash * art.u} viewBox="0 0 {flash} {flash}">
					<rect x={art.arm} y="0" width={art.thick} height={flash} />
					<rect x="0" y={art.arm} width={flash} height={art.thick} />
					<!-- Where the arms cross, the hottest point: the one true white. -->
					<rect class="core" x={art.arm} y={art.arm} width={art.thick} height={art.thick} />
				</svg>
				{#each CHIPS as [dx, dy], i (i)}
					<span class="chip-x" style:--dx={dx}>
						<span class="chip" style:--dy={dy} style:width="{art.chip * art.u}px" style:height="{art.chip * art.u}px"></span>
					</span>
				{/each}
			</div>
		</div>
	{/if}
</div>

<style>
	.unwrap {
		--fall: cubic-bezier(0.55, 0, 1, 0.45);
		/* Slow in and slow out: the crane takes up the load, hoists, and eases to a stop. */
		--hoist: cubic-bezier(0.45, 0, 0.55, 1);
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
	.back {
		position: absolute;
		inset: 0 0 auto;
		background: color-mix(in srgb, var(--line) 22%, var(--bg));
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

	.cable {
		fill: var(--dim);
	}
	.cable-lit {
		fill: var(--cool-mid);
		opacity: 0;
	}
	.shackle {
		fill: color-mix(in srgb, var(--cool-mid) 70%, var(--bg));
	}
	.steel {
		fill: color-mix(in srgb, var(--line) 70%, var(--bg));
	}
	.steel-lit {
		fill: color-mix(in srgb, var(--cool-mid) 35%, var(--bg));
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
	.snip {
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
	/* The blade, folded up beside the carriage; it drops round its pin at the carriage's foot. */
	.blade {
		position: absolute;
		box-sizing: border-box;
		border: var(--u) solid var(--bg);
		/* The steel, a bright cutting edge down its right side, and a gold tip. */
		background:
			linear-gradient(to top, var(--warm-a) var(--u), transparent 0),
			linear-gradient(to left, var(--cool-b) var(--u), color-mix(in srgb, var(--cool-b) 65%, var(--bg)) 0);
		transform-origin: 50% 0;
		rotate: 180deg;
	}
	.flash {
		position: absolute;
		translate: -50% -50%;
		fill: var(--warm-a);
		filter: drop-shadow(0 0 calc(var(--u) * 3) var(--warm-a));
		opacity: 0;
		/* Above the chips, which start at its centre and would hide the white core; both are gold. */
		z-index: 1;
	}
	.core {
		fill: var(--spark);
	}
	.chip-x {
		position: absolute;
	}
	.chip {
		display: block;
		translate: -50% -50%;
		background: var(--warm-a);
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
		 *   1960 to 2140  the blade winds up and chops the right hanger; a spark and chips at the cut
		 *   2160 to 2880  the sheet swings down round its left hanger (`onreveal` as it starts)
		 *   2480 to 2880  the cables tug and hoist the beam out of the top, slow in and slow out; the
		 *                 sheet slips off its hanger and falls away from 2500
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
				translate: calc(var(--wind) * -1) 0;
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
				translate: 0 calc(var(--hop) * -1);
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
				translate: 0 calc(var(--hop) * -1);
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
				translate: 0 calc(var(--hop) * -1);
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
				translate: 0 calc(var(--hop) * -1);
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
				translate: 0 calc(var(--hop) * -1);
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
				translate: 0 calc(var(--hop) * -1);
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

		/*
		 * The blade tips back toward the carriage (1960 to 2030), swings out over the right and down
		 * onto the hanger (2030 to 2140, gathering speed), bounces off the cut and settles (to 2260).
		 */
		.opening .blade {
			animation: blade 300ms 1960ms both;
		}
		@keyframes blade {
			0% {
				rotate: 180deg;
				animation-timing-function: var(--ease-out);
			}
			23.333% {
				rotate: 155deg;
				animation-timing-function: var(--fall);
			}
			60% {
				rotate: 360deg;
				animation-timing-function: var(--ease-out);
			}
			76.667% {
				rotate: 344deg;
				animation-timing-function: ease-in;
			}
			100% {
				rotate: 360deg;
			}
		}
		/* The cut: a plus of light that flares and fades, and chips thrown off in arcs. */
		.opening .flash {
			animation: flash 340ms var(--ease-out) 2140ms both;
		}
		@keyframes flash {
			0% {
				opacity: 0;
			}
			12%,
			35% {
				opacity: 1;
			}
			100% {
				opacity: 0;
			}
		}
		.opening .chip-x {
			animation: chip-x 380ms var(--ease-out) 2140ms both;
		}
		@keyframes chip-x {
			from {
				translate: 0 0;
			}
			to {
				translate: calc(var(--dx) * var(--s)) 0;
			}
		}
		.opening .chip {
			/* Forwards only: before the cut the chips keep their hidden resting style. */
			animation: chip-y 380ms 2140ms forwards;
		}
		@keyframes chip-y {
			0% {
				opacity: 1;
				translate: -50% -50%;
				animation-timing-function: var(--ease-out);
			}
			40% {
				opacity: 1;
				translate: -50% calc(-50% - var(--dy) * var(--s));
				animation-timing-function: var(--fall);
			}
			100% {
				opacity: 0;
				translate: -50% calc(-50% - var(--dy) * var(--s) + var(--s) * 2);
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
			animation: drop 380ms var(--fall) 2500ms both;
		}
		@keyframes drop {
			from {
				translate: 0 0;
			}
			to {
				translate: 0 var(--h);
			}
		}
		/* The crane: the cables take up the load (the beam dips a pixel), then hoist it out of the top. */
		.opening .hoist {
			animation: hoist 400ms 2480ms both;
		}
		@keyframes hoist {
			0% {
				translate: 0 0;
				animation-timing-function: var(--hoist);
			}
			15% {
				translate: 0 var(--u);
				animation-timing-function: var(--hoist);
			}
			100% {
				translate: 0 calc(var(--lift) * -1);
			}
		}
		.opening .cable-lit {
			animation: tense 400ms var(--ease-out) 2480ms both;
		}
		@keyframes tense {
			0% {
				opacity: 0;
			}
			15% {
				opacity: 1;
			}
			100% {
				opacity: 0.5;
			}
		}
	}
</style>

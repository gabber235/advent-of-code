<script lang="ts">
	import type { UnwrapProps } from '#lib/extras.js';
	import { clipInsets, NO_INSETS, type Insets } from '#lib/unwrap/clip.js';

	/**
	 * Day 5, Rhythmic Factory: an Elf's finger jabs three odd keys on the fancy microwave (the screen
	 * goes 0, 7, 56, then flicks to 70 in octal), hits the door button, the latch pops and the door
	 * swings out toward the reader on its left hinge while the oven light comes on inside (the code
	 * powering on), and a puff of magic smoke escapes.
	 *
	 * Everything is drawn in whole art pixels sized from the panel. The door sits in the panel with a
	 * margin on every side, so its top and bottom edges stay in the frame and its keystone shows as it
	 * turns; the margin is the counter, and the code powering on behind the door shows round its edges
	 * from the latch pop. The keypad sits on the door's right quarter, so the door takes it away.
	 *
	 * Beats (ms): anticipation 0 to 960 (the finger arcs in, jabs digit 7, times 8 and octal, the screen
	 * steps 0, 7, 56, 70; the finger presses the door button, the screen flashes, the finger withdraws
	 * and the door tugs in), `onreveal` at 960 when the latch's `animationend` fires, the swing 960 to
	 * 2160 (toward the reader, 7 to 78 deg easing toward edge on, then on past it while it slides out
	 * of the frame on the left, gone at 2160), magic smoke escaping the top of the oven from 1640 (quiet,
	 * under the swing) to 2880, `onopened` when the last puff's `animationend` fires. Both come from animations, so the year page's faster playback rate speeds
	 * them up and no timer outlives the motion.
	 */
	let { opening, onopened, onreveal, compact = false }: UnwrapProps = $props();

	let w = $state(0);
	let h = $state(0);
	let tagW = $state(0);
	let tagH = $state(0);
	let root: HTMLElement | undefined = $state();

	/** In a comic panel the slanted frame cuts into the box: the door and keypad keep inside it. */
	let clip: Insets = $state(NO_INSETS);
	$effect(() => {
		if (!compact || !root || !w || !h) return;
		clip = clipInsets(root);
	});

	/** Pixel type for the screen, three by five. */
	const DIGITS: Record<string, string[]> = {
		'0': ['###', '#.#', '#.#', '#.#', '###'],
		'5': ['###', '#..', '###', '..#', '###'],
		'6': ['###', '#..', '###', '#.#', '###'],
		'7': ['###', '..#', '..#', '..#', '..#']
	};
	/** What the screen shows: blank, then after each press. The last is octal 56. */
	const SCREENS = ['0', '7', '56', '70'];
	/** The keys' tricks, two columns of three: digit, times, divide, swap, octal, backspace. */
	const ICONS = [
		['..#..', '.##..', '..#..', '..#..', '.###.'],
		['#...#', '.#.#.', '..#..', '.#.#.', '#...#'],
		['..#..', '.....', '#####', '.....', '..#..'],
		['..#..', '...#.', '#####', '...#.', '..#..'],
		['.###.', '#...#', '.###.', '#...#', '.###.'],
		['..#..', '.#...', '#####', '.#...', '..#..']
	];
	/** The keys pressed, in order (digit, times, octal), and when the finger lands on each. */
	const PRESSED = [0, 1, 4];
	const CONTACT = [180, 340, 500];
	/** The gold bow: `a` gold, `b` its darker folds. */
	const BOW = ['aa.....aa', 'abaa.aaba', '.abbbbba.', 'abaa.aaba', 'aa.a.a.aa'];
	/** The Elf's finger, tip at the left: `t` finger and hand, `c` the mitten cuff, `d` the sleeve. */
	const FINGER = ['.......ttttcc', 'tttttttttttcc', 'tttttttttttcc', '......tttttcc', '......tttttcc', '.......ttttcc'];
	/**
	 * Magic smoke: each puff escapes the gap at the top of the oven as the door's free edge swings
	 * past it (where it starts across the door, share of its width), from the right as the door
	 * turns toward the hinge; how far it curls sideways (share of the panel) and when (ms). They keep
	 * to the right of a third of the door, clear of the short first lines of code at the top left.
	 */
	const PUFFS = [
		{ x: 0.86, dx: 0.05, at: 1640, big: false, tone: '--violet-b' },
		{ x: 0.75, dx: -0.04, at: 1720, big: true, tone: '--violet-a' },
		{ x: 0.64, dx: 0.04, at: 1800, big: false, tone: '--violet-a' },
		{ x: 0.54, dx: -0.05, at: 1860, big: true, tone: '--violet-b' },
		{ x: 0.45, dx: 0.03, at: 1940, big: false, tone: '--violet-a' },
		{ x: 0.36, dx: 0.05, at: 2020, big: true, tone: '--violet-b' }
	];
	/** Each puff's life; the last one ends the unwrap at 2880 ms. */
	const PUFF_FOR = 860;
	const PUFF_A = ['.##.', '####', '####', '.##.'];
	const PUFF_B = ['..##..', '.#####', '######', '######', '.####.', '..##..'];

	const cell = (x: number, y: number, cw = 1, ch = 1) => `M${x} ${y}h${cw}v${ch}h${-cw}z`;
	/** One path per key of a picture at (x, y), each of its pixels `s` art pixels square. */
	function sprite(rows: string[], x: number, y: number, s: number): Record<string, string> {
		const paths: Record<string, string> = {};
		rows.forEach((row, j) =>
			[...row].forEach((key, i) => {
				if (key === '.') return;
				const k = key === '#' ? 'a' : key;
				paths[k] = (paths[k] ?? '') + cell(x + i * s, y + j * s, s, s);
			})
		);
		return paths;
	}

	const fs = $derived(Math.min(21.6, Math.max(15, 0.052 * Math.min(w, h))));

	/** The tag's widest swing on its string, in degrees (the `lag` keyframes). */
	const LAG = 12;
	/**
	 * On a narrow screen the pinned bench (the day page's stage) overlaps the top of the code panel as
	 * the code scrolls under it (the breakpoint is the day page's). How far depends on the scroll; with
	 * the panel scrolled into view it is about 26 px, so the door's top edge starts below 24 px there.
	 */
	let narrow = $state(false);
	$effect(() => {
		const query = matchMedia('(max-width: 899px)');
		const update = () => (narrow = query.matches);
		update();
		query.addEventListener('change', update);
		return () => query.removeEventListener('change', update);
	});
	/** The band the door may fill while it grows (panel px): one art pixel in from the edges, below the bench. */
	const bounds = (u: number) => (compact ? { lo: clip.t + u, hi: h - clip.b - u } : { lo: (narrow ? 24 : 0) + u, hi: h - u });
	/**
	 * How far below the keypad's lower edge the tag reaches at its widest swing: the string and card,
	 * turned `LAG` degrees about the eyelet. Measured once drawn; before that, from the type size.
	 */
	function tagDrop(u: number) {
		if (compact) return 0;
		const tall = tagH || 5 * u + 1.8 * fs + 3;
		const wide = tagW || 7.5 * fs + 5 * u;
		const a = (LAG * Math.PI) / 180;
		return Math.ceil(tall * Math.cos(a) + (wide / 2) * Math.sin(a)) + u;
	}

	const art = $derived.by(() => {
		const innerW = w - clip.l - clip.r;
		const innerH = h - clip.t - clip.b;
		/** One art pixel in screen pixels, whole steps of the panel's size. */
		const u = compact ? Math.max(1, Math.floor(Math.min(innerW, 1.6 * innerH) / 130)) : Math.max(2, Math.floor(Math.min(w, 1.6 * h) / 130));
		// Whole art pixels inside the panel, so the right and bottom margins match the left and top.
		const W = Math.floor(w / u);
		/**
		 * The margins round the door: 3 art pixels on every side, below the bench on a narrow screen,
		 * and inside the comic panel's slanted frame. The tag hangs on the door's face, so it takes no
		 * room of its own; the camera grows the door into its margins (see `camera`).
		 */
		const ml = 3 + Math.ceil(clip.l / u);
		const mr = 3 + Math.ceil(clip.r / u);
		const DW = Math.max(40, W - ml - mr);
		const mt = compact ? 3 + Math.ceil(clip.t / u) : Math.ceil(bounds(u).lo / u) + 2;
		const DH = Math.max(30, Math.floor(h / u) - mt - 3 - (compact ? Math.ceil(clip.b / u) : 0));

		// The keypad strip on the door's right quarter, and its sprite scale `s`. Below it, the tag
		// hangs over the door's lower right face, swinging clear of the door's lower edge.
		const kw = Math.max(19, Math.round(DW * 0.25));
		const kx = DW - 3 - kw;
		const room = Math.ceil(tagDrop(u) / u);
		let s = Math.max(1, Math.floor((kw - 4) / 15));
		const layout = (s: number) => {
			const bowY = 2;
			const sy = bowY + 5 * s + 2;
			const sh = 5 * s + 4;
			const kcw = Math.floor((kw - 1) / 2);
			const kch = 5 * s + 4;
			const bth = 3 * s + 3;
			const btnY = DH - 4 - bth - room;
			const block = 3 * kch + 4;
			return { bowY, sy, sh, kcw, kch, bth, btnY, block, spare: btnY - (sy + sh) - block };
		};
		while (s > 1 && layout(s).spare < 4) s--;
		const L = layout(s);
		const ky = L.sy + L.sh + Math.max(1, Math.floor(L.spare / 2));
		const kox = kx + (kw - (2 * L.kcw + 1) > 0 ? Math.floor((kw - (2 * L.kcw + 1)) / 2) : 0);

		// The window: the left three quarters, dark glass and a dot mesh.
		const wx0 = 3;
		const wy0 = 3;
		const wx1 = kx - 3;
		const wy1 = DH - 4;
		let mesh = '';
		for (let y = wy0 + 1; y < wy1; y += 3) for (let x = wx0 + 1; x < wx1; x += 3) mesh += cell(x, y);

		const sw = 15 * s;
		const dx0 = kx + Math.floor((kw - sw) / 2);
		const screens = SCREENS.map((text, i) => {
			let d = '';
			const start = 4 - text.length;
			[...text].forEach((ch, j) => {
				d += sprite(DIGITS[ch], dx0 + (start + j) * 4 * s, L.sy + 2, s).a ?? '';
			});
			return { i, d };
		});

		const keys = ICONS.map((icon, i) => {
			const col = i % 2;
			const row = Math.floor(i / 2);
			const x = kox + col * (L.kcw + 1);
			const y = ky + row * (L.kch + 2);
			const ix = x + Math.floor((L.kcw - 5 * s) / 2);
			const iy = y + Math.floor((L.kch - 5 * s) / 2);
			const press = PRESSED.indexOf(i);
			return { i, x, y, icon: sprite(icon, ix, iy, s).a ?? '', press, at: press >= 0 ? CONTACT[press] - 10 : 0 };
		});

		const bow = sprite(BOW, kx + Math.floor((kw - 9 * s) / 2), L.bowY, s);

		// The back of the door: dark steel, the gasket rim, the window's back.
		const T = Math.max(2, Math.round(DW / 45));

		/** The finger: a bit bigger than the key icons, so the jab reads. */
		const f = compact ? s : s + 1;
		const sleeve = Math.ceil(W / f) + 4;
		const finger = sprite(
			FINGER.map((row) => row + 'd'.repeat(sleeve)),
			0,
			0,
			f
		);

		return { u, W, ml, mt, DW, DH, kx, kw, s, L, wx0, wy0, wx1, wy1, mesh, screens, keys, bow, T, f, sleeve, finger };
	});

	/**
	 * The camera: the swinging door's near edge grows as it comes toward the reader, by at most
	 * `depth / (depth - door width)` at edge on. The vertical origin and the depth are chosen so that
	 * growth keeps the door's top and bottom edges inside the panel (below the phone's bench), so the
	 * keystone stays in the frame; never nearer than three panel widths.
	 */
	const camera = $derived.by(() => {
		const { u, mt, DH, DW } = art;
		const top = mt * u;
		const bottom = (mt + DH) * u;
		const { lo, hi } = bounds(u);
		const den = bottom + lo - hi - top;
		const oy = den < 0 ? (lo * bottom - hi * top) / den : (top + bottom) / 2;
		const grow = den < 0 && oy > top ? Math.min((oy - lo) / (oy - top), (hi - oy) / (bottom - oy)) : 1;
		const near = grow > 1.01 ? (grow * DW * u) / (grow - 1) : Infinity;
		return { oy, depth: Math.min(Math.max(3 * w, near), 40 * w) };
	});

	/** Screen positions (panel px) of a key's middle, where the finger's tip lands. */
	const target = (x: number, y: number, cw: number, ch: number) => ({ x: (art.ml + x + cw / 2) * art.u, y: (art.mt + y + ch / 2) * art.u });
	const aim = $derived.by(() => {
		const k = art.keys.filter((key) => key.press >= 0).map((key) => target(key.x, key.y, art.L.kcw, art.L.kch));
		const b = target(art.kx, art.L.btnY, art.kw / 2, art.L.bth);
		return { k, b };
	});

	/** The tag hangs from the keypad's lower edge, its card kept on the door's face at its widest swing. */
	const eyelet = $derived.by(() => {
		const want = art.kx + art.kw / 2;
		const half = (tagW / 2 + tagH * Math.sin((LAG * Math.PI) / 180)) / art.u;
		return Math.round(Math.max(2 + half, Math.min(want, art.DW - 2 - half)));
	});

	let revealed = false;
	function reveal(event: AnimationEvent) {
		if (event.target !== event.currentTarget || revealed) return;
		revealed = true;
		onreveal?.();
	}
	/** The last puff of smoke is the last motion: when it ends the code is bare, and nothing moves after. */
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
	style:--depth="{camera.depth}px"
	style:--origin="{(art.ml + art.DW * 0.4) * art.u}px {camera.oy}px"
	style:--exit="{(art.ml + art.T + 2) * art.u}px"
	style:--x-off="{w + 2 * art.u}px"
	style:--y-off="{aim.k[0].y - 8 * art.u}px"
	style:--hx="{2 * art.u}px"
	style:--hy="{-2 * art.u}px"
	style:--lift="{-4 * art.u}px"
	style:--k0x="{aim.k[0].x}px"
	style:--k0y="{aim.k[0].y}px"
	style:--k1x="{aim.k[1].x}px"
	style:--k1y="{aim.k[1].y}px"
	style:--k2x="{aim.k[2].x}px"
	style:--k2y="{aim.k[2].y}px"
	style:--bx="{aim.b.x}px"
	style:--by="{aim.b.y}px"
	aria-hidden="true"
>
	{#if w && h}
		<div class="door" style:left="{art.ml * art.u}px" style:top="{art.mt * art.u}px" style:width="{art.DW * art.u}px" style:height="{art.DH * art.u}px">
			<!-- The front: window, keypad, screen, bow. It darkens as it turns from the light at the upper left. -->
			<svg class="front" width={art.DW * art.u} height={art.DH * art.u} viewBox="0 0 {art.DW} {art.DH}">
				<rect class="body" x="0" y="0" width={art.DW} height={art.DH} />
				<path class="rim" d="M0 0h{art.DW}v{art.DH}h{-art.DW}z M1 1v{art.DH - 2}h{art.DW - 2}v{-(art.DH - 2)}z" fill-rule="evenodd" />
				<rect class="lit-edge" x="1" y="1" width={art.DW - 2} height="1" />
				<rect class="lit-edge" x="1" y="1" width="1" height={art.DH - 2} />
				<rect class="frame" x={art.wx0 - 1} y={art.wy0 - 1} width={art.wx1 - art.wx0 + 2} height={art.wy1 - art.wy0 + 2} />
				<rect class="glass" x={art.wx0} y={art.wy0} width={art.wx1 - art.wx0} height={art.wy1 - art.wy0} />
				<path class="mesh" d={art.mesh} />

				<!-- The screen: a lone 0 blinking, then each press's number. -->
				<rect class="frame" x={art.kx} y={art.L.sy} width={art.kw} height={art.L.sh} />
				<rect class="screen" x={art.kx + 1} y={art.L.sy + 1} width={art.kw - 2} height={art.L.sh - 2} />
				<rect class="screen-glow" x={art.kx + 1} y={art.L.sy + 1} width={art.kw - 2} height={art.L.sh - 2} />
				{#each art.screens as screen (screen.i)}
					<g class="flash-{screen.i}">
						<path class="digits digits-{screen.i}" d={screen.d} />
					</g>
				{/each}

				{#each art.keys as key (key.i)}
					<g class="key" class:hovered={key.i === 0} class:pressed={key.press >= 0} style:--at="{key.at}ms">
						<rect class="cap" x={key.x} y={key.y} width={art.L.kcw} height={art.L.kch} />
						<rect class="cap-lit" x={key.x} y={key.y} width={art.L.kcw} height={art.L.kch} />
						{#if !compact}
							<path class="icon" d={key.icon} />
						{/if}
					</g>
				{/each}
				<g class="key button">
					<rect class="cap" x={art.kx} y={art.L.btnY} width={art.kw} height={art.L.bth} />
					<rect class="cap-lit" x={art.kx} y={art.L.btnY} width={art.kw} height={art.L.bth} />
					<rect class="icon" x={art.kx + Math.floor(art.kw / 2) - 3 * art.s} y={art.L.btnY + Math.floor(art.L.bth / 2)} width={6 * art.s} height="1" />
				</g>

				<path class="bow-a" d={art.bow.a} />
				<path class="bow-b" d={art.bow.b} />

				<!-- The latch on the free edge: it slips back as the door button is let go, and the door pops. -->
				<rect class="latch" x={art.DW - 2} y={Math.floor(art.DH / 2) - 2} width="1" height="4" onanimationend={reveal} />
			</svg>

			<!-- The free edge: the door's thickness, standing back from the face, seen as it turns. -->
			<svg class="edge" style:left="{art.DW * art.u}px" width={art.T * art.u} height={art.DH * art.u} viewBox="0 0 {art.T} {art.DH}">
				<rect class="edge-face" x="0" y="0" width={art.T} height={art.DH} />
				<rect class="edge-line" x="0" y="0" width="1" height={art.DH} />
			</svg>

			<!-- The back, seen once the door has swung past edge on: dark steel and the gasket rim. -->
			<svg class="back" width={art.DW * art.u} height={art.DH * art.u} viewBox="0 0 {art.DW} {art.DH}">
				<rect class="back-face" x="0" y="0" width={art.DW} height={art.DH} />
				<path class="gasket" d="M2 2h{art.DW - 4}v{art.DH - 4}h{-(art.DW - 4)}z M3 3v{art.DH - 6}h{art.DW - 6}v{-(art.DH - 6)}z" fill-rule="evenodd" />
				<rect class="back-glass" x={art.DW - art.wx1} y={art.wy0} width={art.wx1 - art.wx0} height={art.wy1 - art.wy0} />
			</svg>

			{#if !compact}
				<!-- The tag on its string, hung from the keypad's lower edge over the door's face; it lags as the door swings. -->
				<div class="tag" style:left="{eyelet * art.u}px" style:top="{(art.L.btnY + art.L.bth) * art.u}px">
					<div class="sway" bind:offsetHeight={tagH}>
						<span class="string"></span>
						<span class="card" bind:offsetWidth={tagW} style:font-size="{fs}px">
							<span class="gt-warm">unwrap the code</span><span class="dim">spoilers inside</span>
						</span>
					</div>
				</div>
			{/if}
		</div>

		<!-- The Elf's finger, off frame at the right until the unwrap starts; in a comic panel it reaches
		     in from behind the panel's frame, never over it. -->
		<div class="hand" style:clip-path="inset({clip.t}px {clip.r}px {clip.b}px {clip.l}px)">
			<div class="fx">
				<div class="fy">
					<svg
						class="finger"
						style:top="{-2 * art.f * art.u}px"
						width={(13 + art.sleeve) * art.f * art.u}
						height={6 * art.f * art.u}
						viewBox="0 0 {(13 + art.sleeve) * art.f} {6 * art.f}"
					>
						<path class="sleeve" d={art.finger.d} />
						<path class="cuff" d={art.finger.c} />
						<path class="skin" d={art.finger.t} />
					</svg>
				</div>
			</div>
		</div>

		<!-- Magic smoke, escaping the top of the oven as the door swings open, rising into the margin
		     above the code; at full swell (scale 1.25) a puff's top stays below the bench. On a narrow
		     screen the room between the bench and the third line of code is one line tall, so the puffs
		     are drawn a step smaller there and stay over the (blank) second line. -->
		{#each PUFFS as puff, i (i)}
			{@const s = Math.max(1, art.s - (narrow && !compact ? 1 : 0))}
			{@const rows = puff.big ? PUFF_B : PUFF_A}
			{@const ph = rows.length * s * art.u}
			{@const y0 = (art.mt + 3) * art.u + ph / 2}
			{@const y1 = bounds(art.u).lo + 0.65 * ph + art.u}
			<div
				class="puff-x"
				style:left="{(art.ml + puff.x * art.DW) * art.u}px"
				style:top="{y0}px"
				style:--dx="{puff.dx * w}px"
				style:--at="{puff.at}ms"
				style:--for="{PUFF_FOR}ms"
			>
				<svg
					class="puff"
					style:--rise="{Math.min(y1 - y0, -4 * art.u)}px"
					style:color="var({puff.tone})"
					width={rows[0].length * s * art.u}
					height={ph}
					viewBox="0 0 {rows[0].length * s} {rows.length * s}"
					onanimationend={i === PUFFS.length - 1 ? finish : undefined}
				>
					<path d={sprite(rows, 0, 0, s).a} />
				</svg>
			</div>
		{/each}
	{/if}
</div>

<style>
	.unwrap {
		--fall: cubic-bezier(0.55, 0, 1, 0.45);
		--body: color-mix(in srgb, var(--line) 52%, var(--bg));
		position: absolute;
		inset: 0;
		overflow: hidden;
		container-type: size;
		perspective: var(--depth);
		perspective-origin: var(--origin);
	}
	svg {
		display: block;
		shape-rendering: crispEdges;
	}

	/* The door: one 3D space for its face, its free edge, its back and the tag. No opacity or filter
	   on the door itself, which would flatten it. */
	.door {
		position: absolute;
		transform-origin: 0 50%;
		transform-style: preserve-3d;
	}
	.front,
	.back {
		position: absolute;
		inset: 0;
		backface-visibility: hidden;
	}
	.back {
		transform: rotateY(180deg);
	}
	.edge {
		position: absolute;
		top: 0;
		transform-origin: 0 50%;
		transform: rotateY(90deg);
	}

	.body {
		fill: var(--body);
	}
	.rim {
		fill: var(--dim);
	}
	/* Light from the upper left catches the top and left of the face. */
	.lit-edge {
		fill: color-mix(in srgb, var(--cool-mid) 40%, var(--body));
	}
	.frame {
		fill: var(--line);
	}
	/* Dark glass, so the replay's line glows through it. */
	.glass {
		fill: color-mix(in srgb, var(--line) 26%, var(--bg));
	}
	.mesh {
		fill: var(--line);
	}
	.screen {
		fill: var(--bg);
	}
	.screen-glow {
		fill: var(--cool-a);
		opacity: 0;
	}
	.digits {
		fill: var(--cool-a);
		filter: drop-shadow(0 0 1.5px var(--cool-a));
	}
	.digits-1,
	.digits-2,
	.digits-3 {
		opacity: 0;
	}
	.cap {
		fill: var(--line);
	}
	.cap-lit {
		fill: var(--cool-mid);
		opacity: 0;
	}
	.icon {
		fill: var(--dim);
	}
	.bow-a {
		fill: var(--warm-a);
	}
	.bow-b {
		fill: var(--warm-b);
	}
	.latch {
		fill: var(--cool-mid);
	}
	.edge-face {
		fill: color-mix(in srgb, var(--dim) 45%, var(--bg));
	}
	.edge-line {
		fill: var(--dim);
	}
	.back-face {
		fill: color-mix(in srgb, var(--line) 38%, var(--bg));
	}
	.gasket {
		fill: var(--line);
	}
	.back-glass {
		fill: color-mix(in srgb, var(--line) 18%, var(--bg));
	}

	/* On the face, a hair in front of it, so it never fights the face for depth. */
	.tag {
		position: absolute;
		transform: translateZ(1px);
		backface-visibility: hidden;
	}
	.sway {
		position: absolute;
		left: 0;
		top: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		translate: -50% 0;
		transform-origin: 50% 0;
	}
	.string {
		display: block;
		width: var(--u);
		height: calc(var(--u) * 3);
		background: var(--warm-b);
	}
	.card {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 1px;
		padding: var(--u) calc(var(--u) * 2.5);
		font-family: var(--pixel);
		line-height: 1;
		white-space: nowrap;
		background: var(--bg);
		border: 1px solid var(--warm-b);
		box-shadow: 0 0 calc(var(--u) * 2) rgba(255, 159, 90, 0.25);
	}
	.card .dim {
		font-size: 0.8em;
	}

	.hand {
		position: absolute;
		inset: 0;
	}
	.fx,
	.fy {
		position: absolute;
		left: 0;
		top: 0;
	}
	.fx {
		translate: var(--x-off) 0;
	}
	.fy {
		translate: 0 var(--y-off);
	}
	.finger {
		position: absolute;
		left: 0;
	}
	.skin {
		fill: var(--text);
	}
	.cuff {
		fill: var(--cool-b);
	}
	.sleeve {
		fill: var(--dim);
	}

	.puff-x {
		position: absolute;
	}
	.puff {
		translate: -50% -50%;
		fill: currentColor;
		filter: drop-shadow(0 0 calc(var(--u) * 2) currentColor);
		opacity: 0;
	}

	@media (prefers-reduced-motion: no-preference) {
		/* Idle: the lone 0 blinks, like a microwave clock nobody set. */
		.digits-0 {
			animation: blink 1200ms step-end infinite;
		}
		@keyframes blink {
			0% {
				opacity: 1;
			}
			50% {
				opacity: 0;
			}
		}

		/* Hover: the digit key dips a pixel and lights faint; the screen flares once. */
		.key .cap,
		.key .cap-lit,
		.key .icon {
			transition:
				translate 150ms var(--ease-out),
				opacity 150ms var(--ease-out);
		}
		:global(.present:hover) .unwrap:not(.opening) .hovered > *,
		:global(.present:focus-visible) .unwrap:not(.opening) .hovered > * {
			translate: 0 1px;
		}
		:global(.present:hover) .unwrap:not(.opening) .hovered .cap-lit,
		:global(.present:focus-visible) .unwrap:not(.opening) .hovered .cap-lit {
			opacity: 0.35;
		}
		:global(.present:hover) .unwrap:not(.opening) .screen-glow,
		:global(.present:focus-visible) .unwrap:not(.opening) .screen-glow {
			animation: flare 200ms var(--ease-out);
		}
		@keyframes flare {
			0%,
			100% {
				opacity: 0;
			}
			30% {
				opacity: 0.3;
			}
		}

		/*
		 * The unwrap, 2880 ms.
		 *   0 to 160      the finger arcs in from the right to the digit key
		 *   160 to 640    three presses: digit 7, times 8, octal; the screen steps 0, 7, 56, 70
		 *   640 to 960    the door button (the screen flashes 70 twice), the finger withdraws, the door
		 *                 tugs in; the latch slips at 960 (`onreveal`) and the door pops out
		 *   960 to 2160   the swing toward the reader, out of the frame on the left; the tag lags
		 *   1640 to 2880  magic smoke escapes the top of the oven as the door clears it, rises into
		 *                 the margin and fades (quiet under the swing; the last puff calls `onopened`)
		 */
		.opening .fx {
			animation: finger-x 960ms both;
		}
		.opening .fy {
			animation: finger-y 960ms both;
		}
		@keyframes finger-x {
			0% {
				translate: var(--x-off) 0;
				animation-timing-function: var(--ease-out);
			}
			15.625% {
				translate: calc(var(--k0x) + var(--hx)) 0;
				animation-timing-function: var(--fall);
			}
			18.75%,
			23.958% {
				translate: var(--k0x) 0;
				animation-timing-function: ease-in-out;
			}
			34.375% {
				translate: calc(var(--k1x) + var(--hx)) 0;
				animation-timing-function: var(--fall);
			}
			35.417%,
			40.625% {
				translate: var(--k1x) 0;
				animation-timing-function: ease-in-out;
			}
			51.042% {
				translate: calc(var(--k2x) + var(--hx)) 0;
				animation-timing-function: var(--fall);
			}
			52.083%,
			57.292% {
				translate: var(--k2x) 0;
				animation-timing-function: ease-in-out;
			}
			71.875% {
				translate: calc(var(--bx) + var(--hx)) 0;
				animation-timing-function: var(--fall);
			}
			75%,
			81.25% {
				translate: var(--bx) 0;
				animation-timing-function: var(--fall);
			}
			100% {
				translate: var(--x-off) 0;
			}
		}
		/* Up and over between keys, down onto each: x and y on their own elements make the arcs. */
		@keyframes finger-y {
			0% {
				translate: 0 var(--y-off);
				animation-timing-function: var(--fall);
			}
			15.625% {
				translate: 0 calc(var(--k0y) + var(--hy));
				animation-timing-function: var(--fall);
			}
			18.75%,
			23.958% {
				translate: 0 var(--k0y);
				animation-timing-function: var(--ease-out);
			}
			29.167% {
				translate: 0 calc(min(var(--k0y), var(--k1y)) + var(--lift));
				animation-timing-function: var(--fall);
			}
			34.375% {
				translate: 0 calc(var(--k1y) + var(--hy));
				animation-timing-function: var(--fall);
			}
			35.417%,
			40.625% {
				translate: 0 var(--k1y);
				animation-timing-function: var(--ease-out);
			}
			45.833% {
				translate: 0 calc(min(var(--k1y), var(--k2y)) + var(--lift));
				animation-timing-function: var(--fall);
			}
			51.042% {
				translate: 0 calc(var(--k2y) + var(--hy));
				animation-timing-function: var(--fall);
			}
			52.083%,
			57.292% {
				translate: 0 var(--k2y);
				animation-timing-function: var(--ease-out);
			}
			64.583% {
				translate: 0 calc(min(var(--k2y), var(--by)) + var(--lift));
				animation-timing-function: var(--fall);
			}
			71.875% {
				translate: 0 calc(var(--by) + var(--hy));
				animation-timing-function: var(--fall);
			}
			75%,
			81.25% {
				translate: 0 var(--by);
				animation-timing-function: var(--ease-out);
			}
			100% {
				translate: 0 calc(var(--by) + var(--lift));
			}
		}

		/* Each press: the key dips a pixel and lights as the finger lands, then springs back. */
		.opening .pressed > * {
			animation: dip 170ms var(--ease-out) var(--at) both;
		}
		.opening .pressed .cap-lit {
			animation:
				dip 170ms var(--ease-out) var(--at) both,
				press-lit 170ms var(--ease-out) var(--at) both;
		}
		@keyframes dip {
			0% {
				translate: 0 0;
			}
			15%,
			55% {
				translate: 0 1px;
			}
			100% {
				translate: 0 0;
			}
		}
		@keyframes press-lit {
			0% {
				opacity: 0;
			}
			15%,
			55% {
				opacity: 1;
			}
			100% {
				opacity: 0;
			}
		}
		.opening .button > * {
			animation: dip 120ms var(--ease-out) 710ms both;
		}
		.opening .button .cap-lit {
			animation:
				dip 120ms var(--ease-out) 710ms both,
				press-lit 120ms var(--ease-out) 710ms both;
		}

		/* The screen: each number replaces the last in one step, as a real display does; the button
		   makes 70 flash twice. Each change flares the screen a little. All four numbers run on one
		   960 ms timeline with their steps at the same keyframes (190, 350, 510 ms), so one number goes
		   out in the very frame the next comes on, at any playback rate. */
		/* Longhands: a shorthand without a name compiles to `animation: none`. */
		.opening .digits {
			animation-duration: 960ms;
			animation-timing-function: step-end;
			animation-fill-mode: both;
			animation-iteration-count: 1;
		}
		.opening .digits-0 {
			animation-name: screen-0;
		}
		.opening .digits-1 {
			animation-name: screen-1;
		}
		.opening .digits-2 {
			animation-name: screen-2;
		}
		.opening .digits-3 {
			animation-name: screen-3;
		}
		.opening .flash-3 {
			animation: twice 160ms step-end 730ms both;
		}
		@keyframes screen-0 {
			0% {
				opacity: 1;
			}
			19.792%,
			100% {
				opacity: 0;
			}
		}
		@keyframes screen-1 {
			0%,
			36.458%,
			100% {
				opacity: 0;
			}
			19.792% {
				opacity: 1;
			}
		}
		@keyframes screen-2 {
			0%,
			53.125%,
			100% {
				opacity: 0;
			}
			36.458% {
				opacity: 1;
			}
		}
		@keyframes screen-3 {
			0% {
				opacity: 0;
			}
			53.125%,
			100% {
				opacity: 1;
			}
		}
		/* Starts lit: with `both`, the first frame also holds the 70 before the flash begins. */
		@keyframes twice {
			0% {
				opacity: 1;
			}
			25% {
				opacity: 0;
			}
			50% {
				opacity: 1;
			}
			75% {
				opacity: 0;
			}
			100% {
				opacity: 1;
			}
		}
		.opening .screen-glow {
			animation: steps-glow 440ms var(--ease-out) 190ms both;
		}
		@keyframes steps-glow {
			0%,
			36.364%,
			72.727% {
				opacity: 0.22;
			}
			20%,
			56%,
			100% {
				opacity: 0;
			}
		}

		/* The latch slips back as the button is let go; its end is the pop, and the code powers on. */
		.opening .latch {
			animation: latch 130ms ease-in 830ms both;
		}
		@keyframes latch {
			to {
				translate: -1px 0;
			}
		}

		/*
		 * The door, 2160 ms: rests through the presses, tugs in a pixel as the latch takes the strain,
		 * springs out 7 deg as it pops and carries that straight into the swing toward the reader, easing
		 * toward edge on but not stopping there, then on past it while it slides off the left edge. The
		 * swing ends as the door leaves the panel. Keyframes at 800, 840, 930, 985, 1880, 2160 ms.
		 */
		.opening .door {
			animation:
				swing 2160ms both,
				slide 2160ms both;
		}
		@keyframes swing {
			0%,
			37.037% {
				transform: rotateY(0deg);
				animation-timing-function: var(--ease-out);
			}
			38.889% {
				transform: rotateY(2deg);
				animation-timing-function: ease-in-out;
			}
			43.056% {
				transform: rotateY(2deg);
				animation-timing-function: cubic-bezier(0.2, 0.8, 0.5, 0.95);
			}
			/* Heavy, but the pop has it moving: most of the time goes to 10 to 70 deg, where the turn
			   reads, and the speed it keeps at 78 deg is the speed the last part starts with. */
			45.602% {
				transform: rotateY(-7deg);
				animation-timing-function: cubic-bezier(0.25, 0.2, 0.6, 0.78);
			}
			87.037% {
				transform: rotateY(-78deg);
				animation-timing-function: cubic-bezier(0.4, 0.29, 0.8, 0.7);
			}
			100% {
				transform: rotateY(-94deg);
			}
		}
		/* Off the left edge: the hinge goes last, so the door leaves the panel as the swing ends. */
		@keyframes slide {
			0%,
			87.037% {
				translate: 0 0;
				animation-timing-function: cubic-bezier(0.7, 0, 1, 0.3);
			}
			100% {
				translate: calc(var(--exit) * -1) 0;
			}
		}
		.opening .front {
			animation: shade 2160ms both;
		}
		@keyframes shade {
			0%,
			45.602% {
				filter: brightness(1);
				animation-timing-function: cubic-bezier(0.25, 0.2, 0.6, 0.78);
			}
			87.037%,
			100% {
				filter: brightness(0.5);
			}
		}
		/* The tag hangs from the door and lags it: it swings back as the door springs, then settles. */
		.opening .sway {
			animation: lag 2160ms both;
		}
		@keyframes lag {
			0%,
			43.056% {
				rotate: 0deg;
				animation-timing-function: ease-in-out;
			}
			49.769% {
				rotate: -12deg;
				animation-timing-function: ease-in-out;
			}
			65.324% {
				rotate: 8deg;
				animation-timing-function: ease-in-out;
			}
			80.88% {
				rotate: -4deg;
				animation-timing-function: ease-in-out;
			}
			100% {
				rotate: 2deg;
			}
		}

		/* Magic smoke: puffs escape the opening gap at the top of the oven, curl and rise into the
		   margin above the code, swelling, and step up to lit and back down to off. */
		.opening .puff-x {
			animation: curl var(--for) ease-in-out var(--at) both;
		}
		@keyframes curl {
			from {
				translate: 0 0;
			}
			to {
				translate: var(--dx) 0;
			}
		}
		.opening .puff {
			animation:
				rise var(--for) var(--ease-out) var(--at) both,
				fade var(--for) step-end var(--at) both;
		}
		@keyframes rise {
			from {
				translate: -50% -50%;
				scale: 0.6;
			}
			to {
				translate: -50% calc(-50% + var(--rise));
				scale: 1.25;
			}
		}
		/* off, faint, lit, faint, off: one step at a time, and no brighter than lit over the code. The
		   step to off is the puff's last frame, so its `animationend` is the last visible change. */
		@keyframes fade {
			0% {
				opacity: 0;
			}
			10% {
				opacity: 0.2;
			}
			22% {
				opacity: 0.45;
			}
			55% {
				opacity: 0.2;
			}
			100% {
				opacity: 0;
			}
		}
	}
</style>

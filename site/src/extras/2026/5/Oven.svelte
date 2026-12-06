<script lang="ts">
	import { Redact, easeInOut, easeOut, glowLevel, glowColor, within } from '#lib/replay/index.js';
	import { ActorTitle, TITLE, type ActorView } from '#lib/replay/stage/index.js';
	import { eventOf } from './staging';
	import { LANE, inputLayout, isPortrait, keysOf, lane, keysShown, kindAt, ovenLayout, pressedAt, screenAt, shown, num, type Oven, type Screen } from './model';
	import { arrive, busy, flurry, spill, still, trick, type Cell } from './tricks';

	/**
	 * `operations`, drawn as the break room microwave: its keypad is the list of operations, one key per
	 * `[...]`, and its screen is a four digit calculator display. Parsing, each key lifts out of the
	 * input and lands on the keypad. A press dips its key with a beep of light, and the screen does that
	 * key's trick on the value (`tricks.ts`) while the turntable turns a little and the oven light comes
	 * on. Three lights under the screen count part 1's rounds. In part 2 it moves aside and stands
	 * upright in the column; a result of five digits spills past the screen's edge in red and is let go.
	 */
	let { view }: { view: ActorView } = $props();

	const keys = $derived(keysOf(view.steps));
	const n = $derived(Math.max(1, keys.length));
	const i = $derived(view.now.index);
	const step = $derived(view.steps[i]);
	const ev = $derived(step ? eventOf(step) : null);
	const u = $derived(view.t);

	/**
	 * Upright or wide is decided by the box it is headed for, never by the size shown mid glide, so the
	 * drawing does not flip over in one frame when the gliding box crosses the threshold.
	 */
	const lay = $derived(ovenLayout(view.size.w, view.size.h, n, isPortrait(view.rect.w, view.rect.h)));
	/** Moving between a wide box and a column, the microwave turns upright: the two drawings cross over the glide. */
	const other = $derived.by(() => {
		const g = view.glide;
		if (!g || isPortrait(g.from.w, g.from.h) === lay.portrait) return null;
		return { lay: ovenLayout(view.size.w, view.size.h, n, !lay.portrait), k: g.k };
	});

	/**
	 * Where the title stands: over the case. Through a crossover it glides from over the drawing that
	 * fades out to over the one that fades in, never jumping over the fading one in the first frame.
	 */
	const head = $derived.by(() => {
		if (!other) return lay.body;
		const k = easeInOut(other.k);
		return { x: other.lay.body.x + (lay.body.x - other.lay.body.x) * k, y: other.lay.body.y + (lay.body.y - other.lay.body.y) * k };
	});

	const count = $derived(keysShown(view.steps, i, keys.length));
	const parsing = $derived(step?.part === 1 && step.line === 89);

	/** The screen before and after this step, and what each digit cell shows now. */
	const before = $derived(screenAt(view.steps, i - 1));
	const after = $derived(screenAt(view.steps, i));
	const cells = $derived.by((): Cell[] => {
		const end = after.busy ? busy(1) : still(after);
		if (u >= 1 || !step) return end;
		const d = step.data;
		switch (ev) {
			case 'zero':
				return arrive(before, after, u, 0.3);
			case 'fly':
			case 'take':
				return arrive(before, after, u);
			case 'trick':
				return trick(before, after, kindAt(view.steps, keys, i), u);
			case 'spill':
				return spill(before, after, u);
			case 'sweep': {
				const list = Array.isArray(d.sweep) ? (d.sweep as Record<string, unknown>[]) : [];
				return flurry(
					list.map((e) => shown(e.newValue, 1)),
					after,
					u,
					0.92
				);
			}
			case 'fan': {
				if (u < 0.3) return arrive(before, after, u / 0.3, 0.7);
				const list = Array.isArray(d.fan) ? (d.fan as Record<string, unknown>[]) : [];
				return flurry(
					list.map((e) => shown(e.newValue, e.digits)),
					after,
					(u - 0.3) / 0.7,
					0.85
				);
			}
			case 'chunk':
				return busy(u);
			default:
				return end;
		}
	});

	/** The key lit now, how it dips and how bright its beep is. */
	const pressed = $derived(pressedAt(view.steps, i));
	function keyLight(j: number): { dip: number; glow: number; lit: boolean } {
		if (!step) return { dip: 0, glow: 0, lit: false };
		if (ev === 'fan' && u < 1) {
			const f = within(u, 0.3, 0.6) * n;
			return { dip: 0, glow: Math.floor(f) === j && f < n ? 1 : 0, lit: Math.floor(f) === j };
		}
		if (ev === 'chunk' && u < 1) return { dip: 0, glow: Math.floor(u * 20) % n === j ? 0.8 : 0, lit: false };
		if (ev === 'parse' && u < 1) return { dip: 0, glow: glowLevel(within(u, j * 0.07, 0.4)) * (1 - within(u, j * 0.07 + 0.4, 0.3)), lit: false };
		if (!pressed || pressed.key !== j) return { dip: 0, glow: 0, lit: false };
		if (pressed.since === i && u < 1) return { dip: Math.sin(Math.PI * within(u, 0, 0.35)), glow: glowLevel(within(u, 0.08, 0.6)), lit: true };
		return { dip: 0, glow: 1, lit: true };
	}

	/** How small a parsed key rides its lane. */
	const SMALL = 0.45;
	/** The newest key, during the parse, flies out of its `[...]` in the input onto the keypad. */
	function flight(j: number, l: Oven) {
		if (!parsing || j !== count - 1 || u >= 1) return null;
		const input = view.now.actors.find((a) => a.id === 'input') ?? view.now.left.find((a) => a.id === 'input');
		const place = view.place('input');
		if (!input || !place) return null;
		const start = view.entering ? 0.45 : 0;
		const f = within(u, start, 0.85 - start);
		const text = typeof input.value === 'string' ? input.value : null;
		// On the developer's input the text is one hidden block: the key drops out from under it, not over it.
		// It starts at the band's foot, clear of the block, so its own hidden face never sits on the block's.
		let from = { x: place.x + place.w / 2, y: place.y + place.h };
		if (text) {
			const il = inputLayout(text, place.w, place.h);
			const g = il.groups[j];
			if (g) {
				const a = il.at(g.from);
				const b = il.at(g.to);
				// It drops out just under its `[...]`, so it never covers the input text it came from.
				from = { x: place.x + (a.x + b.x) / 2, y: place.y + a.y + il.size * 0.9 };
			}
		}
		const k = l.keys[j];
		const to = { x: view.rect.x + k.x + k.w / 2, y: view.rect.y + k.y + k.h / 2 };
		// Its own lane: down into the gap between the input and the microwave's box, along it to over the
		// keypad's empty right column (the strip inside the case between the keys and the case's right
		// edge, where nothing stands), down that strip to its row, and in from the right, where no key
		// stands yet (keys fill in reading order). It never rides the case's or the box's border.
		const top = view.rect.y - LANE;
		const keysRight = Math.max(...l.keys.map((b) => b.x + b.w));
		const caseRight = l.body.x + l.body.w - 1;
		const side = view.rect.x + (keysRight + caseRight) / 2;
		// As small as the strip needs, with 2 px of room each side, so it touches neither the keys nor the case.
		const small = Math.max(0.08, Math.min(SMALL, (caseRight - keysRight - 4) / k.w));
		// It slants from under its `[...]` straight into the gap (a few px drop): a corner that close
		// would turn it on the spot and jerk.
		const points = [from, { x: Math.min(side, from.x + 40), y: top }, { x: side, y: top }, { x: side, y: to.y }, to];
		const p = lane(points, 10)(easeInOut(f));
		// Small while it rides the gap and the strip; it grows back only on its last leg, turning in to its
		// place, so it is still strip sized while it is in the strip.
		const legs = points.slice(1).map((q, m) => Math.hypot(q.x - points[m].x, q.y - points[m].y));
		const total = legs.reduce((a, b) => a + b, 0) || 1;
		const last = 1 - legs[legs.length - 1] / total;
		const along = easeInOut(f);
		const s = small + (1 - small) * easeInOut(within(along, last, 1 - last));
		return { x: p.x - view.rect.x - k.x - k.w / 2, y: p.y - view.rect.y - k.y - k.h / 2, s, f };
	}

	/** Part 1's round, lit on the lights under the screen. */
	const round = $derived(step?.part === 1 ? (num(view.now.partVars.step) ?? 0) : 0);
	const roundGlow = $derived(ev === 'round' && u < 1 ? glowLevel(u) : 1);

	/** The turntable turns a little with every trick; the oven light comes on while the screen works. */
	const RUNS = new Set(['trick', 'sweep', 'fan', 'chunk']);
	const running = $derived(ev !== null && RUNS.has(ev) && u < 1);
	/**
	 * Half a turn per trick. The plate looks the same after every half turn (two spokes, a mark at each
	 * end), so it rests at one angle and steps the run skips over never make it snap to another.
	 */
	const angle = $derived(running ? easeInOut(u) * 180 : 0);
	const light = $derived(running ? Math.sin(Math.PI * u) : 0);

	/** It draws itself in row by row, like a beam, as it enters. */
	const drawn = $derived(view.entering ? Math.floor(Math.min(1, u / 0.45) * 14) / 14 : 1);
	/** The type shows only when it fits both the box shown and the box it glides to, so a glide never cuts it. */
	const typed = $derived(('operations: List<Operation>'.length + 4) * 8 + 16 <= Math.min(view.size.w, view.rect.w, view.glide?.from.w ?? Infinity) - Math.max(0, lay.body.x - 6));
	const hidden = $derived(view.mine);
	/** A key's face fits it: a label, or on the developer's input a block of hidden glyphs as wide as the key allows. */
	const keyFont = (k: { w: number; h: number }, label: string) => Math.max(7, Math.min(k.h * 0.66, (k.w - 4) / (Math.max(2, label.length) * 0.5)));
	const blanks = (k: { w: number }) => Math.max(1, Math.min(3, Math.floor(k.w / 12)));
</script>

<div class="oven" style:clip-path={drawn < 1 ? `inset(0 0 ${(1 - drawn) * 100}% 0)` : null}>
	<!-- The title stands just over the microwave's case, wherever the case sits in its box, never adrift above it. -->
	<div class="head" style:top="{Math.max(0, head.y - TITLE)}px" style:left="{Math.max(0, head.x - 6)}px"><ActorTitle name="operations" type="List<Operation>" typeShown={typed} note={count} /></div>
	<!-- The old drawing fades out over the glide's first half and the new one in over its second, so two microwaves never stand on top of each other. -->
	{#if other}{@render machine(other.lay, 1 - within(other.k, 0, 0.5))}{/if}
	{@render machine(lay, other ? within(other.k, 0.5, 0.5) : 1)}
</div>

{#snippet machine(l: Oven, opacity: number)}
	<div class="body" style:left="{l.body.x}px" style:top="{l.body.y}px" style:width="{l.body.w}px" style:height="{l.body.h}px" style:opacity></div>
	<div class="door" style:left="{l.door.x}px" style:top="{l.door.y}px" style:width="{l.door.w}px" style:height="{l.door.h}px" style:opacity style:--light={light}>
		<svg class="plate" viewBox="-50 -50 100 100" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
			<ellipse cx="0" cy="22" rx="40" ry="11" class="dish" />
			<g transform="translate(0 22) scale(1 0.28) rotate({angle})">
				<line x1="-34" y1="0" x2="34" y2="0" class="spoke" />
				<line x1="0" y1="-34" x2="0" y2="34" class="spoke" />
				<rect x="24" y="-6" width="12" height="12" class="mark" />
				<rect x="-36" y="-6" width="12" height="12" class="mark" />
			</g>
		</svg>
	</div>
	<div class="screen" style:left="{l.screen.x}px" style:top="{l.screen.y}px" style:width="{l.screen.w}px" style:height="{l.screen.h}px" style:opacity></div>
	<div class="digits" style:left="{l.screen.x - l.cell(0).w * 2}px" style:top="{l.screen.y + 2}px" style:width="{l.screen.w + l.cell(0).w * 2}px" style:height="{l.screen.h - 4}px" style:opacity>
		{#each cells as c, k (k)}
			{@const b = l.cell(c.k)}
			<span
				class="digit"
				class:spill={c.spill}
				style:left="{b.x - l.screen.x + l.cell(0).w * 2 + b.w / 2}px"
				style:top="{l.screen.h / 2 - 2}px"
				style:font-size="{l.font}px"
				style:opacity={c.alpha}
				style:transform="translate(-50%, {-50 + c.dy * 100}%) scale({c.sx}, {c.sy})"
				style:filter={c.glow > 1 ? `brightness(${c.glow})` : c.glow < 1 ? `brightness(${0.5 + c.glow / 2})` : null}
			>
				{#if c.ch === '?'}<Redact hidden width={1} />{:else}{c.ch}{/if}
			</span>
		{/each}
	</div>
	<div class="leds" style:left="{l.leds.x}px" style:top="{l.leds.y}px" style:width="{l.leds.w}px" style:height="{l.leds.h}px" style:opacity>
		{#each [1, 2, 3] as r (r)}
			<span class="led" class:on={r <= round} style:opacity={r === round ? 0.35 + 0.65 * roundGlow : null} style:width="{l.leds.h}px" style:height="{l.leds.h}px"></span>
		{/each}
	</div>
	{#each { length: count } as _, j (j)}
		{@const k = l.keys[j]}
		{@const key = keys[j]}
		{@const fly = flight(j, l)}
		{@const lit = keyLight(j)}
		<div
			class="key"
			class:lit={lit.lit}
			style:left="{k.x}px"
			style:top="{k.y}px"
			style:width="{k.w}px"
			style:height="{k.h}px"
			style:font-size="{keyFont(k, key?.label && !hidden ? key.label : 'x'.repeat(blanks(k)))}px"
			style:opacity
			style:transform={fly ? `translate(${fly.x}px, ${fly.y}px) scale(${fly.s})` : lit.dip ? `translateY(${lit.dip * Math.max(1.5, k.h * 0.1)}px)` : null}
			style:--beep={lit.glow}
			style:box-shadow={lit.glow > 0 ? `0 0 ${6 + 10 * lit.glow}px ${glowColor('warm', Math.min(1, lit.glow) * 0.55)}` : null}
		>
			{#if hidden || !key?.label}
				<Redact hidden width={blanks(k)} />
			{:else}
				<span>{key.label}</span>
			{/if}
		</div>
	{/each}
{/snippet}

<style>
	.oven {
		position: absolute;
		inset: 0;
	}
	.head {
		position: absolute;
		right: 0;
		height: 24px;
	}
	.body,
	.door,
	.screen,
	.digits,
	.leds,
	.key {
		position: absolute;
		box-sizing: border-box;
	}
	/* The microwave's case: a quiet frame in the scenery's tone, light from the top left. */
	.body {
		border: 1px solid var(--dim);
		background: linear-gradient(160deg, color-mix(in srgb, var(--cool-a) 8%, transparent), color-mix(in srgb, var(--cool-c) 5%, transparent));
	}
	/* The door's window: dark glass, warm inside while the oven runs. */
	.door {
		border: 1px solid var(--line);
		background:
			radial-gradient(ellipse at 50% 70%, color-mix(in srgb, var(--warm-a) calc(var(--light) * 22%), transparent), transparent 70%),
			color-mix(in srgb, var(--bg) 70%, transparent);
	}
	.plate {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}
	.dish {
		fill: none;
		stroke: var(--dim);
		stroke-width: 1.5;
		vector-effect: non-scaling-stroke;
	}
	.spoke {
		stroke: var(--line);
		stroke-width: 1;
		vector-effect: non-scaling-stroke;
	}
	.mark {
		fill: var(--cool-mid);
	}
	.screen {
		border: 1px solid var(--line);
		background: color-mix(in srgb, var(--bg) 80%, transparent);
	}
	/* The digit row, clipped top and bottom (digits roll through it) but open at the sides, so a fifth digit can spill. */
	.digits {
		clip-path: inset(0 -400px);
	}
	.digit {
		position: absolute;
		font-family: var(--pixel);
		line-height: 1;
		color: var(--warm-a);
		text-shadow: 0 0 8px color-mix(in srgb, var(--warm-a) 55%, transparent);
		transform-origin: 50% 50%;
	}
	.digit.spill {
		color: var(--red-a);
		text-shadow: 0 0 8px color-mix(in srgb, var(--red-a) 55%, transparent);
	}
	.leds {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 6px;
	}
	.led {
		display: block;
		background: var(--line);
	}
	.led.on {
		background: var(--warm-a);
		box-shadow: 0 0 6px color-mix(in srgb, var(--warm-a) 60%, transparent);
	}
	.key {
		display: grid;
		place-items: center;
		border: 1px solid var(--dim);
		background: color-mix(in srgb, var(--cool-a) 6%, transparent);
		font-family: var(--pixel);
		line-height: 1;
		color: var(--text);
		white-space: nowrap;
		overflow: hidden;
	}
	.key.lit {
		border-color: var(--warm-a);
		color: var(--warm-a);
		background: color-mix(in srgb, var(--warm-a) calc(8% + var(--beep) * 10%), transparent);
	}
</style>

<script lang="ts">
	import { easeIn, easeOut, glowLevel } from '#lib/replay/index.js';
	import { wave, type ActorView } from '#lib/replay/stage/index.js';
	import { inkOf, toneOf } from './colors';
	import { barcodeLengths, carry, containerAt, containerCount, deckAt, flightOf, hopOf, TAG_HOP, textLayout, within } from './deck';

	/**
	 * The quay: one shipping container per line of the input, in the order part 1's lazy sequence reads
	 * them. Each rolls up when its line is read, empty, and its characters land on it one by one as the
	 * bars of its barcode (a scoured `?` greys out like static). When the printer has measured it, its
	 * size tag clicks onto the roof. On the developer's input only the sampled barcodes roll up, their
	 * bars in one neutral tone.
	 */
	let { view }: { view: ActorView } = $props();

	const deck = $derived(deckAt(view.steps, view.leaving ? view.prev.index : view.now.index));
	const moving = $derived(!view.leaving && view.now.index === view.prev.index + 1);
	const n = $derived(Math.max(1, containerCount(view.steps)));
	const lengths = $derived(barcodeLengths(view.steps));
	const w = $derived(view.size.w);
	const h = $derived(view.size.h);

	/** Where the input text stands, to lift the newest character out of it. */
	const text = $derived.by(() => {
		const a = view.now.actors.find((x) => x.id === 'input');
		return typeof a?.value === 'string' ? a.value : null;
	});
	const self = $derived(view.place(view.actor.id));
	const source = $derived(view.place('input'));

	/** The newest bar's flight from its character in the input, or null when it is at rest. */
	function flight(k: number, b: number) {
		if (deck.ev !== 'parse' || !moving || k !== deck.current || b !== (deck.barcodes[k]?.length ?? 0) - 1) return null;
		const to = containerAt(k, n, w, h).bar(b, lengths[k] ?? 1);
		const end = { x: to.x + to.w / 2, y: to.y + to.h / 2 };
		if (!text || !source || !self) return { x: end.x, y: end.y, f: easeOut(view.t), letter: null };
		const lines = text.split('\n');
		const j = lines.slice(0, k).reduce((a, l) => a + l.length, 0) + b;
		const lay = textLayout(text, 0, source.w, source.h);
		const p = lay.at(j);
		const start = { x: source.x + p.x - self.x, y: source.y + p.y - self.y };
		const f = within(view.t, 0, 0.85);
		const q = carry(start, end, f, Math.max(24, Math.abs(end.y - start.y) * 0.25));
		return { x: q.x, y: q.y, f, letter: lines[k][b] ?? '' };
	}

	/** A container rolls in from beyond the right end of the quay, starting slowly, and rocks once as it stops. */
	function roll(k: number) {
		if (view.leaving) {
			const f = easeIn(wave(view.t, k, n, { flight: 0.5, gap: 0.06 }));
			return { dx: -f * (w * 0.4), rot: 0, o: 1 - f };
		}
		if (deck.ev !== 'roll' || !moving || k !== deck.current) return { dx: 0, rot: 0, o: 1 };
		const c = containerAt(k, n, w, h);
		// Heavy: it starts slowly and comes to rest (a half cosine), never at full speed from the edge.
		const f = 0.5 - 0.5 * Math.cos(Math.PI * within(view.t, 0, 0.7));
		return { dx: (1 - f) * (w - c.x + 8), rot: -2.5 * Math.sin(Math.PI * within(view.t, 0.6, 0.28)), o: 1 };
	}

	/** The tag clicks down onto the roof and flashes, the moment its size is added. */
	function click(k: number) {
		if (deck.ev !== 'tag' || !moving || k !== deck.current) return { dy: 0, glow: 1 };
		return { dy: 2.5 * Math.sin(Math.PI * within(view.t, 0, 0.45)), glow: glowLevel(within(view.t, 0, 0.8)) };
	}

	/**
	 * As part 1 returns, the tags hop up off their roofs left to right while the input switches off, each
	 * topping out as the result takes it; a tag the result took is no longer here.
	 */
	const finishing = $derived(deck.ev === 'sum');
	/**
	 * During `return size` (41) the printer flies the stamped tag down to this container's roof; once it
	 * lands (the end of the move) the yard holds it there until `sumOf` clicks it on.
	 */
	const landing = (k: number) => deck.ev === 'snip' && deck.part === 1 && k === deck.current && (!moving || view.t >= 1);
	const tagOf = (k: number) => (landing(k) ? deck.size : deck.tags[k]);
	const lifted = (k: number) => finishing && (view.leaving || !moving || flightOf(view.timeOf('result'), k, n) > 0);
	const hop = (k: number) => (finishing && moving ? -TAG_HOP * easeOut(hopOf(view.t, k, n, view.now.beats.result?.start ?? 0.4)) : 0);
</script>

<div class="yard" data-region="quay">
	<span class="ground"></span>
	{#each { length: Math.min(deck.containers, n) } as _, k (k)}
		{@const c = containerAt(k, n, w, h)}
		{@const r = roll(k)}
		{@const bars = deck.barcodes[k] ?? []}
		{@const m = lengths[k] ?? Math.max(1, bars.length)}
		<div class="box" class:on={k === deck.current && !deck.cleared} style:left="{c.x}px" style:top="{c.y}px" style:width="{c.w}px" style:height="{c.h}px" style:transform="translateX({r.dx}px) rotate({r.rot}deg)" style:opacity={r.o}>
			<!-- The roof in the container's own tone, the same as its size tag, so a tag is traced to its container. -->
			<span class="roof" style:--tone={toneOf(k)}></span>
			<span class="band" style:left="{c.w * 0.12 - 2}px" style:top="{c.h * 0.3 - 2}px" style:width="{c.w * 0.76 + 4}px" style:height="{c.h * 0.44 + 4}px"></span>
			{#each bars as bar, b (b)}
				{@const f = flight(k, b)}
				{@const at = c.bar(b, m)}
				{#if !f || f.f >= 0.85}
					<span class="bar" class:gap={bar === null} style:left="{at.x - c.x + 0.5}px" style:top="{at.y - c.y}px" style:width="{Math.max(1, at.w - 1)}px" style:height="{at.h}px" style:--ink={inkOf(bar)} style:transform="scaleY({f ? within(f.f, 0.85, 0.15) : 1})"></span>
				{/if}
			{/each}
		</div>
		{#if tagOf(k) != null && !lifted(k)}
			{@const t = click(k)}
			<span class="tag" style:--tone={toneOf(k)} style:left="{c.tag.x}px" style:top="{c.tag.y}px" style:transform="translate(-50%, calc(-50% + {t.dy + hop(k)}px)) translateX({r.dx}px)" style:opacity={r.o} style:filter={t.glow > 1 ? `brightness(${t.glow})` : null}>{tagOf(k)}</span>
		{/if}
	{/each}
	{#each { length: Math.min(deck.containers, n) } as _, k (k)}
		{#each deck.barcodes[k] ?? [] as bar, b (b)}
			{@const f = flight(k, b)}
			{#if f && f.f < 0.85}
				{#if f.letter}
					<span class="fly" style:left="{f.x}px" style:top="{f.y}px" style:color={within(f.f, 0.4, 0.4) > 0.5 ? inkOf(bar) : 'var(--text)'}>{f.letter}</span>
				{:else}
					<span class="dot" style:left="{f.x}px" style:top="{f.y}px" style:--ink={inkOf(bar)}></span>
				{/if}
			{/if}
		{/each}
	{/each}
</div>

<style>
	/* A container rolls in from beyond the quay's right end and one leaving rolls off its left end: the
	   quay's sides clip them, while the characters flying down from the input above stay visible. */
	.yard {
		position: absolute;
		inset: 0;
		overflow-x: clip;
	}
	/* The quay's edge, with the cold water a shade darker below it. */
	.ground {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 3px;
		height: 1px;
		background: var(--line);
	}
	/* A steel container: ribbed walls, a corner casting at each corner. */
	.box {
		position: absolute;
		box-sizing: border-box;
		transform-origin: 50% 100%;
		border: 1px solid var(--cool-mid);
		background:
			repeating-linear-gradient(90deg, rgba(79, 227, 208, 0.12) 0 1px, transparent 1px 5px),
			rgba(4, 17, 10, 0.85);
		transition: border-color 300ms var(--ease-out);
	}
	.box::before,
	.box::after {
		content: '';
		position: absolute;
		top: 1px;
		width: 3px;
		height: 3px;
		background: var(--cool-mid);
	}
	.box::before {
		left: 1px;
	}
	.box::after {
		right: 1px;
	}
	.box.on {
		border-color: var(--warm-a);
	}
	/* The roof: a painted strip along the top in the container's tone, between its corner castings. */
	.roof {
		position: absolute;
		left: 5px;
		right: 5px;
		top: 1px;
		height: 3px;
		background: var(--tone);
	}
	/* The weathered label the barcode is printed on. */
	.band {
		position: absolute;
		background: rgba(4, 17, 10, 0.95);
		box-shadow: inset 0 0 0 1px rgba(47, 122, 99, 0.6);
	}
	.bar {
		position: absolute;
		background: var(--ink);
		box-shadow: 0 0 4px color-mix(in srgb, var(--ink) 60%, transparent);
		transform-origin: 50% 100%;
	}
	/* A scoured bar: grey static that never settles. */
	.bar.gap {
		background: repeating-linear-gradient(0deg, rgba(122, 156, 140, 0.55) 0 1px, transparent 1px 3px);
		box-shadow: none;
		animation: static 420ms steps(3) infinite;
	}
	@keyframes static {
		to {
			background-position: 0 3px;
		}
	}
	.tag {
		position: absolute;
		min-width: 14px;
		padding: 0 3px;
		box-sizing: border-box;
		font-family: var(--pixel);
		font-size: 15px;
		line-height: 14px;
		text-align: center;
		color: var(--tone);
		border: 1px solid var(--tone);
		background: rgba(4, 17, 10, 0.95);
	}
	.fly {
		position: absolute;
		z-index: 2;
		transform: translate(-50%, -50%);
		font-family: var(--pixel);
		font-size: 18px;
		line-height: 1;
		text-shadow: 0 0 6px var(--glow);
	}
	.dot {
		position: absolute;
		z-index: 2;
		width: 4px;
		height: 10px;
		transform: translate(-50%, -50%);
		background: var(--ink);
	}
	@media (prefers-reduced-motion: reduce) {
		.box {
			transition: none;
		}
		.bar.gap {
			animation: none;
		}
	}
</style>

<script lang="ts">
	import { tick } from 'svelte';
	import Icon from './Icon.svelte';
	import type { CodeLink } from '#lib/replay/index.js';
	import type { DayExtras } from '#lib/extras.js';
	import { shortcuts } from '#lib/keys.svelte.js';

	/**
	 * One version's source, wrapped like a present so it does not spoil the puzzle at a glance.
	 * Unwrapping plays once: the present jiggles, the bow and tag drop off, the ribbons slip away, the
	 * paper rips from the top and both halves swing open like the calendar doors while the code powers
	 * on behind them. It stays unwrapped while the reader switches versions; the day page wraps it
	 * again for another day. This is the default unwrap; a day can bring its own.
	 */
	let {
		html,
		link,
		unwrap: custom,
		onopen,
		wide = false,
		ontoggle
	}: {
		html: string;
		link?: CodeLink;
		unwrap?: DayExtras['unwrap'];
		/** Called as the reader unwraps it. */
		onopen?: () => void;
		/** Whether the code has the full width, for the cursor that says what a click does. */
		wide?: boolean;
		/** Called when the reader clicks the open code anywhere but a line the replay can jump to. */
		ontoggle?: () => void;
	} = $props();
	let phase: 'wrapped' | 'opening' | 'open' = $state('wrapped');
	/**
	 * Whether the code powers on. The default unwrap reveals it as the paper rips; a day's own unwrap
	 * says when (`onreveal`), or the code powers on once the unwrap is done.
	 */
	let revealed = $state(false);

	const OPEN_MS = 1700;
	/** Wide enough for the largest line number, so the gutter takes no more room than it needs. */
	const digits = $derived(String(html.match(/class="line"/g)?.length ?? 1).length);

	/** Scraps of paper thrown from the tear: where along it, how far sideways, how high, how much spin. */
	const scraps = [
		{ y: 4, dx: -90, up: -46, r: -220, s: 9 },
		{ y: 8, dx: 70, up: -60, r: 260, s: 7 },
		{ y: 14, dx: -40, up: -70, r: 160, s: 6 },
		{ y: 20, dx: 120, up: -34, r: -300, s: 10 },
		{ y: 27, dx: -130, up: -28, r: 200, s: 8 },
		{ y: 35, dx: 30, up: -52, r: -140, s: 6 },
		{ y: 44, dx: -70, up: -22, r: 320, s: 7 },
		{ y: 52, dx: 95, up: -18, r: -180, s: 9 }
	];

	shortcuts(() => [{ keys: ['o'], label: 'unwrap the code', group: 'day', run: unwrap, when: () => phase === 'wrapped' }]);

	function unwrap() {
		if (phase !== 'wrapped') return;
		onopen?.();
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
			phase = 'open';
			return;
		}
		phase = 'opening';
		if (!custom) revealed = true;
		if (link) link.opening = true;
		// A day's own unwrap says when it is done; the default one takes OPEN_MS.
		if (!custom) setTimeout(opened, OPEN_MS);
	}

	const GROW_MS = 420;
	/**
	 * On a narrow screen the present is capped (see the styles), so the code grows to its full height
	 * instead of snapping to it in one frame. On a wide screen the height does not change.
	 */
	async function opened() {
		const from = box?.offsetHeight ?? 0;
		revealed = true;
		phase = 'open';
		await tick();
		const to = box?.offsetHeight ?? from;
		if (box && Math.abs(to - from) >= 2 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
			await box.animate(
				[
					{ height: `${from}px`, overflow: 'hidden' },
					{ height: `${to}px`, overflow: 'hidden' }
				],
				{ duration: GROW_MS, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
			).finished.catch(() => {});
		}
		if (link) link.opening = false;
	}

	// The replay beside the code lights the lines of its current step; a click on a lit able line
	// jumps the replay there. Lines are the `.line` spans of the highlighted source, in order.
	let source: HTMLElement | undefined = $state();
	let box: HTMLElement | undefined = $state();
	/** Where the first lit line sits, for the glow that seeps through the wrapping paper. */
	let seep: { top: number; height: number } | null = $state(null);
	$effect(() => {
		void html;
		const lines = source?.querySelectorAll<HTMLElement>('.line');
		if (!lines || !box) return;
		const lit = new Set(link?.lit ?? []);
		const pickable = link?.live ? link.lines : new Set<number>();
		lines.forEach((line, i) => {
			line.classList.toggle('lit', lit.has(i + 1));
			line.classList.toggle('pickable', pickable.has(i + 1));
		});
		const first = link?.lit[0] ? lines[link.lit[0] - 1] : undefined;
		if (!first) {
			seep = null;
			return;
		}
		if (phase === 'open') {
			const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
			first.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
		}
		seep = { top: first.offsetTop - box.scrollTop, height: first.offsetHeight };
	});

	/**
	 * A click on a line the replay can jump to seeks there; any other click on the open code widens or
	 * narrows it. Selecting text to copy is not a click.
	 */
	function pick(event: MouseEvent) {
		if (phase !== 'open' || !source) return;
		if (window.getSelection()?.toString()) return;
		const line = (event.target as HTMLElement).closest('.line');
		if (line?.classList.contains('pickable') && link) {
			link.pick([...source.querySelectorAll('.line')].indexOf(line) + 1);
			return;
		}
		ontoggle?.();
	}
</script>

<div class="code {phase}" class:revealed class:own={custom} style:--digits={digits} bind:this={box}>
	<!-- eslint-disable-next-line svelte/no-at-html-tags: shiki output from our own repository's source -->
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions: the replay's own controls step it by keyboard -->
	<div class="source" class:toggles={ontoggle} class:wide inert={phase === 'wrapped'} bind:this={source} onclick={pick}>{@html html}</div>
	{#if phase !== 'open' && seep}
		<!-- The replay's line glows through the paper, so it shows where without spoiling what. -->
		<span class="seep" style:top="{seep.top}px" style:height="{seep.height}px" aria-hidden="true"></span>
	{/if}
	{#if phase !== 'open' && custom}
		<button class="present custom" onclick={unwrap} disabled={phase === 'opening'} aria-label="Unwrap the code (spoilers inside)">
			{#await custom() then { default: Unwrap }}
				<Unwrap opening={phase === 'opening'} onopened={opened} onreveal={() => (revealed = true)} />
			{/await}
		</button>
	{:else if phase !== 'open'}
		<button class="present" onclick={unwrap} disabled={phase === 'opening'} aria-label="Unwrap the code (spoilers inside)">
			<span class="box">
				<span class="paper left"></span>
				<span class="paper right"></span>
				<span class="ribbon across"></span>
				<span class="ribbon down"></span>
				<span class="bow"><Icon name="gift" size={44} tone="warm" /></span>
				<span class="label"><span class="gt-warm">unwrap the code</span><span class="dim">spoilers inside</span></span>
			</span>
			{#if phase === 'opening'}
				{#each scraps as scrap, i (i)}
					<span class="scrap" style:--y="{scrap.y}%" style:--dx="{scrap.dx}px" style:--up="{scrap.up}px" style:--r="{scrap.r}deg" style:--s="{scrap.s}px">
						<i></i>
					</span>
				{/each}
			{/if}
		</button>
	{/if}
</div>

<style>
	.code {
		position: relative;
		flex: 1;
		min-height: 0;
		overflow: auto;
		--shiki-foreground: #b9ffd6;
		--shiki-background: transparent;
		--shiki-token-keyword: #9ad8ff;
		--shiki-token-function: #7dffa8;
		--shiki-token-string: #ffe27a;
		--shiki-token-string-expression: #ffe27a;
		--shiki-token-constant: #ff9f5a;
		--shiki-token-comment: #3f8f76;
		--shiki-token-parameter: #d6fff0;
		--shiki-token-punctuation: #6fbfa3;
		--shiki-token-link: #4fe3d0;
	}
	.wrapped,
	.opening {
		overflow: hidden;
	}
	.source :global(pre) {
		margin: 0;
		font-family: var(--mono);
		font-size: 13px;
		line-height: 1.7;
		text-shadow: 0 0 4px rgba(110, 255, 190, 0.25);
		background: none !important;
		counter-reset: line;
	}
	.source :global(.line)::before {
		counter-increment: line;
		content: counter(line);
		display: inline-block;
		width: calc(var(--digits) * 1ch);
		margin-right: 1.5ch;
		text-align: right;
		color: var(--dim);
		text-shadow: none;
	}
	.wrapped .source {
		visibility: hidden;
	}
	/* Lines the replay is on: a phosphor bar behind the text, fading as the replay moves on. */
	.source :global(.line) {
		display: inline-block;
		min-width: 100%;
		transition:
			background-color 0.35s var(--ease-out),
			box-shadow 0.35s var(--ease-out);
	}
	.source :global(.line.lit) {
		background-color: rgba(79, 227, 208, 0.12);
		box-shadow: inset 2px 0 0 var(--cool-a), 0 0 12px rgba(79, 227, 208, 0.12);
		transition-duration: 0.12s;
	}
	.open .source.toggles {
		cursor: zoom-in;
	}
	.open .source.toggles.wide {
		cursor: zoom-out;
	}
	.source :global(.line.pickable) {
		cursor: pointer;
	}
	.source :global(.line.pickable:hover) {
		background-color: rgba(79, 227, 208, 0.06);
	}
	.seep {
		position: absolute;
		z-index: 2;
		left: 0;
		right: 0;
		pointer-events: none;
		background: linear-gradient(90deg, transparent, rgba(125, 255, 168, 0.22) 20%, rgba(125, 255, 168, 0.22) 80%, transparent);
		box-shadow: 0 0 18px rgba(125, 255, 168, 0.25);
		mix-blend-mode: screen;
		transition: top 0.3s var(--ease-out);
	}
	.custom {
		z-index: 1;
	}
	/* The code powers on as the paper rips, so the tear already glows; behind a day's own unwrap it
	   powers on when that unwrap says, and stays dark until then. */
	.opening .source {
		opacity: 0;
	}
	.revealed .source {
		opacity: 1;
		animation: power 0.7s var(--ease-out) 0.55s both;
	}
	.revealed.own .source {
		animation-delay: 0s;
	}
	@keyframes power {
		from {
			clip-path: inset(0 45% 0 45%);
			filter: brightness(2.4) blur(2px);
		}
		50% {
			clip-path: inset(0 0 0 0);
		}
		to {
			filter: none;
		}
	}

	.present {
		all: unset;
		position: absolute;
		inset: 0;
		cursor: pointer;
		overflow: hidden;
	}
	.present:focus-visible {
		outline: 1px dashed var(--cool-b);
		outline-offset: -6px;
	}
	.box {
		position: absolute;
		inset: 0;
		transition: transform 0.25s var(--ease-out);
	}
	.present:active .box {
		transform: scale(0.99);
	}
	.paper {
		position: absolute;
		inset: -2% 0;
		background:
			repeating-linear-gradient(45deg, transparent 0 18px, rgba(255, 226, 122, 0.16) 18px 20px),
			repeating-linear-gradient(45deg, #0f3d2e 0 20px, #0b2f24 20px 40px);
		backface-visibility: hidden;
	}
	/* Both halves cover the whole present and split along one shared tear, so no seam shows. Each
	   turns on its outer bottom corner: first a small tilt that opens the tear from the top, then a
	   swing out of the frame. */
	.left {
		transform-origin: 0 100%;
		clip-path: polygon(0 0, 50% 0%, 47% 9%, 51% 18%, 46% 30%, 50% 41%, 47% 53%, 52% 64%, 47% 76%, 51% 88%, 48% 100%, 0 100%);
	}
	.right {
		transform-origin: 100% 100%;
		clip-path: polygon(100% 0, 50% 0%, 47% 9%, 51% 18%, 46% 30%, 50% 41%, 47% 53%, 52% 64%, 47% 76%, 51% 88%, 48% 100%, 100% 100%);
	}
	.ribbon {
		position: absolute;
		background: linear-gradient(90deg, var(--warm-b), var(--warm-a), var(--warm-b));
		box-shadow: 0 0 10px rgba(255, 200, 100, 0.45);
	}
	.across {
		left: 0;
		right: 0;
		top: calc(42% - 9px);
		height: 18px;
		background: linear-gradient(180deg, var(--warm-b), var(--warm-a), var(--warm-b));
	}
	.down {
		top: 0;
		bottom: 0;
		left: calc(50% - 9px);
		width: 18px;
	}
	.bow {
		position: absolute;
		left: 50%;
		top: 42%;
		transform: translate(-50%, -78%);
		filter: drop-shadow(0 0 1px #2a1406) drop-shadow(0 0 1px #2a1406) drop-shadow(0 0 8px rgba(255, 200, 100, 0.6));
		transition: transform 0.3s var(--ease-out);
	}
	.present:hover .bow {
		transform: translate(-50%, -84%) rotate(-6deg);
	}
	/* A gift tag hanging under the knot, opaque so the ribbon never runs through the words. */
	.label {
		position: absolute;
		left: 50%;
		top: calc(42% + 34px);
		transform: translateX(-50%) rotate(-3deg);
		transform-origin: 50% 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 2px;
		padding: 8px 16px;
		font-size: 1.35rem;
		white-space: nowrap;
		background: #04110a;
		border: 1px solid var(--warm-b);
		box-shadow: 0 0 12px rgba(255, 159, 90, 0.25);
	}

	/* 1. A jiggle, as if the box were picked up. */
	.opening .box {
		animation: jiggle 0.3s ease-in-out both;
	}
	@keyframes jiggle {
		30% {
			transform: rotate(-1deg) scale(1.01);
		}
		65% {
			transform: rotate(0.8deg) scale(1.01);
		}
	}
	/* 2. The bow hops off and drops; the tag swings and follows it down. */
	.opening .bow {
		animation: hop 0.75s 0.15s both;
	}
	@keyframes hop {
		0% {
			animation-timing-function: var(--ease-out);
		}
		25% {
			transform: translate(-50%, -120%) rotate(-12deg);
			animation-timing-function: cubic-bezier(0.55, 0, 1, 0.45);
		}
		100% {
			transform: translate(-30%, 380%) rotate(70deg);
			opacity: 0;
		}
	}
	.opening .label {
		animation: drop-tag 0.7s cubic-bezier(0.55, 0, 1, 0.45) 0.2s both;
	}
	@keyframes drop-tag {
		30% {
			transform: translateX(-50%) rotate(8deg);
		}
		100% {
			transform: translate(-50%, 300%) rotate(-24deg);
			opacity: 0;
		}
	}
	/* 3. The ribbons, untied, slip off under their own weight. */
	.opening .down {
		animation: slip-down 0.5s cubic-bezier(0.55, 0, 1, 0.45) 0.3s both;
	}
	.opening .across {
		animation: slip-across 0.55s cubic-bezier(0.55, 0, 1, 0.45) 0.36s both;
	}
	@keyframes slip-down {
		to {
			transform: translateY(105%);
		}
	}
	@keyframes slip-across {
		to {
			transform: translateY(800%) rotate(4deg);
			opacity: 0;
		}
	}
	/* 4. A quick rip opens the tear from the top, then 5. the halves swing out like doors. */
	.opening .left {
		animation: rip-left 1.15s 0.55s both;
	}
	.opening .right {
		animation: rip-right 1.15s 0.58s both;
	}
	@keyframes rip-left {
		0% {
			transform: perspective(900px) rotateY(0deg) rotate(0deg);
			animation-timing-function: cubic-bezier(0.2, 0.9, 0.3, 1);
		}
		18% {
			transform: perspective(900px) rotateY(0deg) rotate(-3deg);
			animation-timing-function: cubic-bezier(0.5, 0, 0.3, 1);
		}
		100% {
			transform: perspective(900px) rotateY(-92deg) rotate(-6deg);
			filter: brightness(0.4);
		}
	}
	@keyframes rip-right {
		0% {
			transform: perspective(900px) rotateY(0deg) rotate(0deg);
			animation-timing-function: cubic-bezier(0.2, 0.9, 0.3, 1);
		}
		18% {
			transform: perspective(900px) rotateY(0deg) rotate(3deg);
			animation-timing-function: cubic-bezier(0.5, 0, 0.3, 1);
		}
		100% {
			transform: perspective(900px) rotateY(92deg) rotate(6deg);
			filter: brightness(0.4);
		}
	}
	/* Scraps thrown from the tear: sideways at an easing speed, up and then down under gravity. */
	.scrap {
		position: absolute;
		left: 50%;
		top: var(--y);
		animation: scrap-x 0.95s cubic-bezier(0.2, 0.6, 0.4, 1) 0.58s both;
	}
	.scrap i {
		display: block;
		width: var(--s);
		height: calc(var(--s) * 0.7);
		background: linear-gradient(45deg, #0f3d2e 0 60%, rgba(255, 226, 122, 0.5) 60% 70%, #0b2f24 70%);
		box-shadow: 0 0 4px rgba(0, 0, 0, 0.5);
		animation: scrap-y 0.95s 0.58s both;
	}
	@keyframes scrap-x {
		from {
			transform: translateX(0);
		}
		to {
			transform: translateX(var(--dx));
		}
	}
	@keyframes scrap-y {
		/* Hidden until the rip throws it. */
		0% {
			transform: translateY(0) rotate(0deg);
			opacity: 0;
			animation-timing-function: cubic-bezier(0.2, 0.8, 0.4, 1);
		}
		3% {
			opacity: 1;
		}
		30% {
			transform: translateY(var(--up)) rotate(calc(var(--r) * 0.3));
			animation-timing-function: cubic-bezier(0.5, 0, 1, 0.6);
		}
		100% {
			transform: translateY(260px) rotate(var(--r));
			opacity: 0;
		}
	}

	@media (max-width: 899px) {
		.code {
			overflow: visible;
		}
		.wrapped,
		.opening {
			max-height: 340px;
			overflow: hidden;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.bow,
		.box {
			transition: none;
		}
	}
</style>

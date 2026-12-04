<script lang="ts">
	import { tick } from 'svelte';
	import GiftWrap from './GiftWrap.svelte';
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
			<GiftWrap opening={phase === 'opening'}><span class="gt-warm">unwrap the code</span><span class="dim">spoilers inside</span></GiftWrap>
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
</style>

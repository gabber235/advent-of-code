<script lang="ts">
	import Icon from './Icon.svelte';

	/**
	 * One version's source, wrapped like a present so it does not spoil the puzzle at a glance.
	 * Unwrapping plays once: the bow pops, the ribbon snaps, the paper tears and flies apart, and the
	 * code powers on. Once unwrapped it stays unwrapped while the reader switches versions. This is
	 * the default unwrap; a day can bring its own.
	 */
	let { html, source }: { html: string; source: string } = $props();
	let state: 'wrapped' | 'opening' | 'open' = $state('wrapped');

	const OPEN_MS = 1150;

	function unwrap() {
		if (state !== 'wrapped') return;
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
			state = 'open';
			return;
		}
		state = 'opening';
		setTimeout(() => (state = 'open'), OPEN_MS);
	}
</script>

<div class="code {state}">
	<!-- eslint-disable-next-line svelte/no-at-html-tags: shiki output from our own repository's source -->
	<div class="source" inert={state === 'wrapped'}>{@html html}</div>
	{#if state !== 'open'}
		<button class="present" onclick={unwrap} disabled={state === 'opening'} aria-label="Unwrap the code (spoilers inside)">
			<span class="paper left"></span>
			<span class="paper right"></span>
			<span class="ribbon across"></span>
			<span class="ribbon down"></span>
			<span class="bow"><Icon name="gift" size={44} tone="warm" /></span>
			<span class="label"><span class="gt-warm">unwrap the code</span><span class="dim">spoilers inside</span></span>
		</button>
	{/if}
</div>
<p class="path dim">{source}</p>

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
		width: 2.6em;
		margin-right: 0.6em;
		text-align: right;
		color: var(--dim);
		text-shadow: none;
	}
	.wrapped .source {
		visibility: hidden;
	}
	/* The code powers on behind the flying paper, like a CRT warming up. */
	.opening .source {
		animation: power 0.6s var(--ease-out) 0.5s both;
	}
	@keyframes power {
		from {
			clip-path: inset(50% 0 50% 0);
			filter: brightness(2.4) blur(2px);
		}
		45% {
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
	.paper {
		position: absolute;
		inset: -2% 0;
		background:
			repeating-linear-gradient(45deg, transparent 0 18px, rgba(255, 226, 122, 0.16) 18px 20px),
			repeating-linear-gradient(45deg, #0f3d2e 0 20px, #0b2f24 20px 40px);
	}
	/* Both halves cover the whole present and split along one shared tear, so no seam shows. */
	.left {
		clip-path: polygon(0 0, 50% 0%, 47% 9%, 51% 18%, 46% 30%, 50% 41%, 47% 53%, 52% 64%, 47% 76%, 51% 88%, 48% 100%, 0 100%);
	}
	.right {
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

	/* Opening: bow pops, ribbons snap to the knot, the paper rips and falls away to each side. */
	.opening .bow {
		animation: pop 0.32s var(--ease-out) both;
	}
	.opening .label {
		animation: fade 0.15s linear both;
	}
	.opening .across {
		animation: snap-x 0.28s cubic-bezier(0.6, 0, 0.9, 0.4) 0.12s both;
	}
	.opening .down {
		animation: snap-y 0.28s cubic-bezier(0.6, 0, 0.9, 0.4) 0.12s both;
	}
	.opening .left {
		animation: fly-left 0.8s cubic-bezier(0.5, -0.25, 0.75, 0.6) 0.32s both;
	}
	.opening .right {
		animation: fly-right 0.8s cubic-bezier(0.5, -0.25, 0.75, 0.6) 0.36s both;
	}
	@keyframes pop {
		40% {
			transform: translate(-50%, -78%) scale(1.35);
		}
		to {
			transform: translate(-50%, -78%) scale(0.2);
			opacity: 0;
		}
	}
	@keyframes fade {
		to {
			opacity: 0;
		}
	}
	@keyframes snap-x {
		to {
			transform: scaleX(0);
			opacity: 0;
		}
	}
	@keyframes snap-y {
		to {
			transform: scaleY(0);
			opacity: 0;
		}
	}
	@keyframes fly-left {
		to {
			transform: translate(-75%, 40%) rotate(-24deg);
			opacity: 0;
		}
	}
	@keyframes fly-right {
		to {
			transform: translate(75%, 46%) rotate(20deg);
			opacity: 0;
		}
	}

	.path {
		margin: 8px 0 0;
		font-size: 0.85rem;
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
		.bow {
			transition: none;
		}
	}
</style>

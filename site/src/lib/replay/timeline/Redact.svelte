<script lang="ts" module>
	import { createSubscriber } from 'svelte/reactivity';

	/** One clock for every hidden block on the page, running only while one is on screen. */
	let frame = 0;
	const subscribe = createSubscriber((update) => {
		const id = setInterval(() => {
			frame++;
			update();
		}, 140);
		return () => clearInterval(id);
	});
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import { HIDDEN_WIDTH, isHidden, scramble } from './redact';

	/**
	 * A value that may be private. On an example it shows `value` (or the children); hidden, it is a
	 * block of phosphor noise: glyphs that keep scrambling like a signal that will not lock, with a
	 * brighter band sweeping through as if the beam tried to resolve it. Under reduced motion the noise
	 * holds still.
	 */
	let {
		value,
		hidden = false,
		width,
		children
	}: { value?: unknown; hidden?: boolean; width?: number; children?: Snippet } = $props();

	/** Stable between the prerendered page and the browser, so the first frame matches. */
	const id = $props.id();
	const seed = [...id].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0;
	const isSecret = $derived(hidden || isHidden(value));
	const size = $derived(width ?? (isHidden(value) ? value.width : HIDDEN_WIDTH));
	const glyphs = $derived.by(() => {
		if (prefersReducedMotion.current) return scramble(size, seed, 0);
		subscribe();
		return scramble(size, seed, frame);
	});
</script>

{#if isSecret}
	<span class="redact" role="img" aria-label="hidden" title="hidden: from the developer's own input">{glyphs}</span>
{:else if children}
	{@render children()}
{:else}
	{String(value ?? '')}
{/if}

<style>
	.redact {
		display: inline-block;
		font-family: var(--pixel);
		white-space: pre;
		letter-spacing: 0.02em;
		vertical-align: baseline;
		background-image: linear-gradient(100deg, var(--dim) 0 38%, var(--cool-mid) 48%, var(--cool-b) 50%, var(--cool-mid) 52%, var(--dim) 62% 100%);
		background-size: 300% 100%;
		background-position: 100% 0;
		background-clip: text;
		-webkit-background-clip: text;
		color: transparent;
		text-shadow: none;
		filter: drop-shadow(0 0 2px rgba(79, 227, 208, 0.35));
		animation: shimmer 2.4s var(--ease-out) infinite;
		user-select: none;
	}
	@keyframes shimmer {
		from {
			background-position: 100% 0;
		}
		70%,
		to {
			background-position: 0% 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.redact {
			animation: none;
			background-position: 50% 0;
		}
	}
</style>

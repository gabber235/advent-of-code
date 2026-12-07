<script lang="ts">
	import { emblemLayers, type Emblem } from '#lib/extras.js';
	import { frozen } from '#lib/replay/mark/clock.svelte.js';

	/**
	 * A day's pixel emblem, drawn crisp at `size` pixels. While `playing`, an emblem with several
	 * frames loops through them at its own pace; otherwise, and under reduced motion, it shows its still.
	 * While the page's time is frozen (the frame tool), it shows the frame for that time instead, plus
	 * `shift` ms (a recording that films one long loop in parts starts each part where the last ended).
	 */
	let {
		emblem,
		size = 44,
		playing = false,
		label,
		shift = 0
	}: { emblem: Emblem; size?: number; playing?: boolean; label?: string; shift?: number } = $props();

	const fps = $derived(emblem.fps ?? 4);
	let live = $state(0);
	$effect(() => {
		if (!playing || emblem.frames.length < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) {
			live = 0;
			return;
		}
		const timer = setInterval(() => live++, 1000 / fps);
		return () => clearInterval(timer);
	});
	const frame = $derived(playing && emblem.frames.length > 1 && typeof frozen.time === 'number' ? Math.floor(((frozen.time + shift) * fps) / 1000) : live);
	const layers = $derived(emblemLayers(emblem, frame));
</script>

<svg
	width={size}
	height={size}
	viewBox="0 0 {emblem.size} {emblem.size}"
	shape-rendering="crispEdges"
	role={label ? 'img' : undefined}
	aria-label={label}
	aria-hidden={label ? undefined : 'true'}
>
	{#each layers as layer (layer.color)}
		<path d={layer.d} fill={layer.color} />
	{/each}
</svg>

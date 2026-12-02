<script lang="ts">
	import { emblemLayers, type Emblem } from '#lib/extras.js';

	/**
	 * A day's pixel emblem, drawn crisp at `size` pixels. While `playing`, an emblem with several
	 * frames loops through them at its own pace; otherwise, and under reduced motion, it shows its still.
	 */
	let { emblem, size = 44, playing = false, label }: { emblem: Emblem; size?: number; playing?: boolean; label?: string } = $props();

	let frame = $state(0);
	$effect(() => {
		if (!playing || emblem.frames.length < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) {
			frame = 0;
			return;
		}
		const timer = setInterval(() => frame++, 1000 / (emblem.fps ?? 4));
		return () => clearInterval(timer);
	});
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

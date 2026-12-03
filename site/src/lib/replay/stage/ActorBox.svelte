<script lang="ts">
	import type { Snippet } from 'svelte';
	import { SizeTween } from '../motion/size.svelte';
	import { DURATION } from '../motion/motion';
	import type { Rect } from './layout';

	/**
	 * The box an actor stands in. When its slot changes or the stage reflows around it, the box glides
	 * to its new place and size like a soft spring (`SizeTween` on each edge), never jumping; a change
	 * mid glide carries on from where it is. The actor draws inside at the size shown now.
	 */
	let { rect, duration = DURATION.small * 3, children }: { rect: Rect; duration?: number; children: Snippet<[{ w: number; h: number }]> } = $props();

	const x = new SizeTween(() => rect.x, () => duration);
	const y = new SizeTween(() => rect.y, () => duration);
	const w = new SizeTween(() => rect.w, () => duration);
	const h = new SizeTween(() => rect.h, () => duration);
</script>

<div class="actor" style:transform="translate({x.value}px, {y.value}px)" style:width="{w.value}px" style:height="{h.value}px">
	{@render children({ w: w.value, h: h.value })}
</div>

<style>
	.actor {
		position: absolute;
		left: 0;
		top: 0;
	}
</style>

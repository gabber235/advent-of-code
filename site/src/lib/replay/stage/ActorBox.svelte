<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { Rect } from './layout';

	/**
	 * The box an actor stands in, at the place and size the stage gives it for this moment. The stage
	 * drives a glide between slots from the step's own time (see `glide`), so seeking, stepping back and
	 * a frozen frame all show the same box, and a renderer knows exactly how far the glide has come.
	 */
	let { rect, children }: { rect: Rect; children: Snippet<[{ w: number; h: number }]> } = $props();
</script>

<div class="actor" style:transform="translate({rect.x}px, {rect.y}px)" style:width="{rect.w}px" style:height="{rect.h}px">
	{@render children({ w: rect.w, h: rect.h })}
</div>

<style>
	.actor {
		position: absolute;
		left: 0;
		top: 0;
	}
</style>

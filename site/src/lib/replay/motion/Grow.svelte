<script lang="ts">
	import type { Snippet } from 'svelte';
	import { DURATION } from './motion';
	import { SizeTween } from './size.svelte';

	/**
	 * A box that glides to the size of what it holds. It measures its content and glides its own width,
	 * height or both like a soft spring (`SizeTween`), so a counter gaining a digit or a list gaining a row pushes
	 * its neighbours aside smoothly instead of jumping. While it moves, content past the box is clipped:
	 * with `anchor` at `start` the new part is uncovered from the far edge, at `end` from the near edge
	 * (a number grows to the left). Under reduced motion it follows the content at once.
	 */
	let {
		axis = 'width',
		anchor = 'start',
		block = false,
		duration = DURATION.small * 2,
		children
	}: {
		axis?: 'width' | 'height' | 'both';
		anchor?: 'start' | 'end';
		/** A block box (fills the line) instead of an inline one. */
		block?: boolean;
		duration?: number;
		children: Snippet;
	} = $props();

	let measured = $state<{ w: number; h: number } | null>(null);
	const w = new SizeTween(
		() => measured?.w ?? null,
		() => duration
	);
	const h = new SizeTween(
		() => measured?.h ?? null,
		() => duration
	);
	const doW = $derived(axis !== 'height');
	const doH = $derived(axis !== 'width');

	function measure(node: HTMLElement) {
		const read = () => (measured = { w: node.offsetWidth, h: node.offsetHeight });
		read();
		const observer = new ResizeObserver(read);
		observer.observe(node);
		return () => observer.disconnect();
	}
</script>

<span
	class="grow"
	class:block
	class:end={anchor === 'end'}
	class:column={axis === 'height'}
	style:width={doW && measured ? `${w.value}px` : null}
	style:height={doH && measured ? `${h.value}px` : null}
	style:overflow-x={doW && w.moving ? 'clip' : null}
	style:overflow-y={doH && h.moving ? 'clip' : null}
>
	<span class="inner" class:fit={doW} {@attach measure}>{@render children()}</span>
</span>

<style>
	.grow {
		display: inline-flex;
		vertical-align: bottom;
		max-width: 100%;
	}
	.grow.block {
		display: flex;
	}
	.grow.column {
		flex-direction: column;
	}
	.grow.end {
		justify-content: flex-end;
	}
	.inner {
		display: block;
		flex: none;
	}
	.grow.column > .inner {
		width: 100%;
	}
	.inner.fit {
		width: max-content;
	}
</style>

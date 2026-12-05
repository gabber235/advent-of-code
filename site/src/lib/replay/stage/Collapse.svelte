<script lang="ts">
	import type { Snippet } from 'svelte';

	/**
	 * A piece of a label that folds away (and back) when there is no room for it: it slides shut over
	 * its own width while it fades, so the text around it never jumps and never spills out. `max` is at
	 * least the piece's width (a `ch` count); spaces in it are kept (` · 12`), so it reads the same open
	 * as it would inline. Under reduced motion it shuts at once.
	 */
	let { open, max = '20ch', children }: { open: boolean; max?: string; children: Snippet } = $props();
</script>

<span class="collapse" class:shut={!open} style:--most={max}>{@render children()}</span>

<style>
	.collapse {
		display: inline-block;
		vertical-align: bottom;
		overflow: hidden;
		max-width: var(--most);
		white-space: pre;
		transition:
			max-width 320ms var(--ease-out),
			opacity 320ms var(--ease-out);
	}
	.shut {
		max-width: 0;
		opacity: 0;
	}
	@media (prefers-reduced-motion: reduce) {
		.collapse {
			transition: none;
		}
	}
</style>

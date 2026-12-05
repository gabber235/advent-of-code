<script lang="ts">
	import type { Snippet } from 'svelte';

	/**
	 * An actor's title in its band (`titled`): the code's name for it, and its type dimmed after it
	 * (`input: String`). `children` follows the type (a count that fades in); `bottom` sets the title at
	 * the foot of the box instead, for an actor whose top edge things fly through.
	 */
	let { name, type, bottom = false, children }: { name: string; type?: string; bottom?: boolean; children?: Snippet } = $props();
</script>

<span class="title" class:bottom>{name}{#if type}<span class="type">: {type}</span>{/if}{@render children?.()}</span>

<style>
	.title {
		position: absolute;
		left: 8px;
		top: 4px;
		font-family: var(--mono);
		font-size: 12px;
		color: var(--cool-b);
		white-space: nowrap;
	}
	.bottom {
		top: auto;
		bottom: 4px;
	}
	.type {
		color: var(--dim);
	}
</style>

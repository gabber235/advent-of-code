<script lang="ts">
	import type { Snippet } from 'svelte';
	import Collapse from './Collapse.svelte';

	/**
	 * An actor's title in its band (`titled`): the code's name for it, then dimmed its `type`
	 * (`input: String`) and a `note` (`trees · 12`, `return · part 2`). Each folds away when told there is
	 * no room (`typeShown`, `noteShown`; see `Collapse`). `children` follows them; `bottom` sets the
	 * title at the foot of the box instead, for an actor whose top edge things fly through.
	 */
	let {
		name,
		type,
		note,
		typeShown,
		noteShown,
		opacity = 1,
		bottom = false,
		children
	}: {
		name: string;
		type?: string;
		note?: string | number;
		/** Set to fold the type when false; left out, it never folds. */
		typeShown?: boolean;
		noteShown?: boolean;
		opacity?: number;
		bottom?: boolean;
		children?: Snippet;
	} = $props();
</script>

<span class="title" class:bottom style:opacity={opacity === 1 ? null : opacity}
	>{name}{#if type !== undefined}{@render piece(`: ${type}`, typeShown)}{/if}{#if note !== undefined}{@render piece(` · ${note}`, noteShown)}{/if}{@render children?.()}</span
>

{#snippet piece(text: string, shown: boolean | undefined)}
	{#if shown === undefined}<span class="dim">{text}</span>{:else}<Collapse open={shown} max="{text.length + 1}ch"><span class="dim">{text}</span></Collapse>{/if}
{/snippet}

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
	.dim {
		color: var(--dim);
	}
</style>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { IconName } from '#lib/icons.js';
	import Icon from './Icon.svelte';

	/**
	 * A box whose title sits on its top border, like a terminal UI pane. `head` replaces the plain
	 * title when the title holds controls; `aside` sits on the border at the right.
	 */
	let {
		title = '',
		icon,
		tone = 'cool',
		head,
		aside,
		class: className = '',
		children
	}: {
		title?: string;
		icon?: IconName;
		tone?: 'cool' | 'warm' | 'red';
		head?: Snippet;
		aside?: Snippet;
		class?: string;
		children: Snippet;
	} = $props();
</script>

<section class="panel {className}">
	<h2 class="title">
		{#if head}
			{@render head()}
		{:else}
			{#if icon}<Icon name={icon} size={13} {tone} />{/if}
			<span class="gt-{tone}">{title}</span>
		{/if}
	</h2>
	{#if aside}<div class="aside">{@render aside()}</div>{/if}
	{@render children()}
</section>

<style>
	.panel {
		position: relative;
		border: 1px solid var(--line);
		border-radius: 6px;
		padding: 18px 16px 12px;
		background: rgba(6, 23, 18, 0.55);
		min-width: 0;
		min-height: 0;
	}
	.title,
	.aside {
		position: absolute;
		top: -0.75em;
		margin: 0;
		padding: 0 6px;
		display: flex;
		align-items: center;
		gap: 6px;
		font-size: 1.15rem;
		font-weight: 400;
		line-height: 1.3;
		background: var(--bg);
		white-space: nowrap;
	}
	.title {
		left: 12px;
	}
	.aside {
		right: 12px;
	}
</style>

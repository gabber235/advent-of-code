<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { IconName } from '#lib/icons.js';
	import Icon from './Icon.svelte';

	/**
	 * A box whose title sits in a gap in its top border, like a terminal UI pane. `head` replaces the plain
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
	<!-- The top border is drawn in pieces around the title, so the title sits in a real gap. -->
	<div class="top">
		<span class="rule start"></span>
		<h2 class="title">
			{#if head}
				{@render head()}
			{:else}
				{#if icon}<Icon name={icon} size={13} {tone} />{/if}
				<span class="gt-{tone}">{title}</span>
			{/if}
		</h2>
		<span class="rule grow"></span>
		{#if aside}<div class="aside">{@render aside()}</div><span class="rule end"></span>{/if}
	</div>
	{@render children()}
</section>

<style>
	.panel {
		position: relative;
		border: 1px solid var(--line);
		border-top: none;
		padding: 18px 16px 12px;
		background: rgba(6, 23, 18, 0.55);
		min-width: 0;
		min-height: 0;
	}
	/* A row whose rules line up with the box's top edge; it spans the side borders too. */
	/* Above the panel's content, so a door swinging out of its frame never hides the title. */
	.top {
		position: absolute;
		z-index: 5;
		left: -1px;
		right: -1px;
		top: 0;
		height: 0;
		display: flex;
		align-items: center;
		gap: 6px;
	}
	.rule {
		border-top: 1px solid var(--line);
		height: 0;
	}
	.start,
	.end {
		width: 10px;
	}
	.grow {
		flex: 1;
	}
	.title,
	.aside {
		margin: 0;
		display: flex;
		align-items: center;
		gap: 6px;
		font-size: 1.15rem;
		font-weight: 400;
		line-height: 1.3;
		white-space: nowrap;
	}
</style>

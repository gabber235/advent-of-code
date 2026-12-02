<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { IconName } from '#lib/icons.js';
	import Icon from './Icon.svelte';

	/** A box whose title sits on its top border, like a terminal UI pane. */
	let { title, icon, tone = 'cool', children }: { title: string; icon?: IconName; tone?: 'cool' | 'warm' | 'red'; children: Snippet } = $props();
</script>

<section class="panel">
	<h2 class="title">
		{#if icon}<Icon name={icon} size={13} {tone} />{/if}
		<span class="gt-{tone}">{title}</span>
	</h2>
	{@render children()}
</section>

<style>
	.panel {
		position: relative;
		border: 1px solid var(--line);
		border-radius: 6px;
		padding: 18px 16px 12px;
		margin-top: 18px;
	}
	.title {
		position: absolute;
		top: -0.75em;
		left: 12px;
		margin: 0;
		padding: 0 6px;
		display: flex;
		align-items: center;
		gap: 6px;
		font-size: 1.15rem;
		font-weight: 400;
		background: var(--bg);
	}
</style>

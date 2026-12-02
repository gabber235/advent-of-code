<script lang="ts">
	import type { Version } from '#lib/server/results.js';
	import Icon from './Icon.svelte';

	/** The solution's source per version, wrapped like a present so it does not spoil the puzzle at a glance. */
	let { versions, language }: { versions: (Version & { html: string })[]; language: string } = $props();
	let selected = $state(0);
	let unwrapped = $state(false);
	const shown = $derived(versions[Math.min(selected, versions.length - 1)]);
</script>

{#if versions.length > 1}
	<div class="tabs" role="tablist">
		{#each versions as version, i (version.version)}
			<button role="tab" aria-selected={i === selected} class:active={i === selected} onclick={() => (selected = i)}>v{version.version}</button>
		{/each}
	</div>
{/if}
<div class="code" class:wrapped={!unwrapped}>
	<p class="path dim">{shown.source} · {language}</p>
	<!-- eslint-disable-next-line svelte/no-at-html-tags: shiki output from our own repository's source -->
	<div class="source" inert={!unwrapped}>{@html shown.html}</div>
	{#if !unwrapped}
		<button class="unwrap" onclick={() => (unwrapped = true)}>
			<Icon name="gift" size={22} tone="warm" />
			<span class="gt-warm">unwrap the code</span>
			<span class="dim">spoilers inside</span>
		</button>
	{/if}
</div>

<style>
	.tabs {
		display: flex;
		gap: 4px;
		margin-bottom: 8px;
	}
	button {
		font: inherit;
		color: inherit;
		background: none;
		border: 1px solid var(--line);
		padding: 0 10px;
		cursor: pointer;
		text-shadow: inherit;
	}
	.tabs .active {
		border-color: var(--cool-b);
		box-shadow: 0 0 8px var(--glow);
	}
	.code {
		position: relative;
	}
	.path {
		margin: 0 0 6px;
		font-size: 0.9rem;
	}
	.source :global(pre) {
		margin: 0;
		padding: 12px;
		overflow-x: auto;
		font-family: var(--mono);
		font-size: 13px;
		line-height: 1.55;
		text-shadow: 0 0 4px rgba(110, 255, 190, 0.25);
		background: rgba(0, 0, 0, 0.25) !important;
		border-radius: 4px;
	}
	.wrapped .source {
		filter: blur(6px);
		max-height: 260px;
		overflow: hidden;
		user-select: none;
	}
	.unwrap {
		position: absolute;
		inset: 28px 0 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 6px;
		border: none;
		font-size: 1.3rem;
	}
	.unwrap:hover .gt-warm {
		text-decoration: underline;
	}
	.code {
		--shiki-foreground: #b9ffd6;
		--shiki-background: transparent;
		--shiki-token-keyword: #9ad8ff;
		--shiki-token-function: #7dffa8;
		--shiki-token-string: #ffe27a;
		--shiki-token-string-expression: #ffe27a;
		--shiki-token-constant: #ff9f5a;
		--shiki-token-comment: #2f7a63;
		--shiki-token-parameter: #d6fff0;
		--shiki-token-punctuation: #6fbfa3;
		--shiki-token-link: #4fe3d0;
	}
</style>

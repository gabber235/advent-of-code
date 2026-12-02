<script lang="ts">
	import Icon from './Icon.svelte';

	/**
	 * One version's source, wrapped like a present so it does not spoil the puzzle at a glance.
	 * Once unwrapped it stays unwrapped while the reader switches versions.
	 */
	let { html, source }: { html: string; source: string } = $props();
	let unwrapped = $state(false);
</script>

<div class="code" class:wrapped={!unwrapped}>
	<!-- eslint-disable-next-line svelte/no-at-html-tags: shiki output from our own repository's source -->
	<div class="source" inert={!unwrapped}>{@html html}</div>
	{#if !unwrapped}
		<button class="unwrap" onclick={() => (unwrapped = true)}>
			<Icon name="gift" size={40} tone="warm" />
			<span class="gt-warm">unwrap the code</span>
			<span class="dim">spoilers inside</span>
		</button>
	{/if}
</div>
<p class="path dim">{source}</p>

<style>
	.code {
		position: relative;
		flex: 1;
		min-height: 0;
		overflow: auto;
		--shiki-foreground: #b9ffd6;
		--shiki-background: transparent;
		--shiki-token-keyword: #9ad8ff;
		--shiki-token-function: #7dffa8;
		--shiki-token-string: #ffe27a;
		--shiki-token-string-expression: #ffe27a;
		--shiki-token-constant: #ff9f5a;
		--shiki-token-comment: #3f8f76;
		--shiki-token-parameter: #d6fff0;
		--shiki-token-punctuation: #6fbfa3;
		--shiki-token-link: #4fe3d0;
	}
	.source :global(pre) {
		margin: 0;
		font-family: var(--mono);
		font-size: 13px;
		line-height: 1.7;
		text-shadow: 0 0 4px rgba(110, 255, 190, 0.25);
		background: none !important;
		counter-reset: line;
	}
	.source :global(.line)::before {
		counter-increment: line;
		content: counter(line);
		display: inline-block;
		width: 2.6em;
		margin-right: 0.6em;
		text-align: right;
		color: var(--dim);
		text-shadow: none;
	}
	.wrapped {
		overflow: hidden;
	}
	.wrapped .source {
		filter: blur(7px);
		user-select: none;
	}
	.unwrap {
		all: unset;
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 6px;
		cursor: pointer;
		font-size: 1.4rem;
	}
	.unwrap:hover .gt-warm {
		text-decoration: underline;
	}
	.unwrap:focus-visible {
		outline: 1px dashed var(--cool-b);
		outline-offset: -6px;
	}
	.path {
		margin: 8px 0 0;
		font-size: 0.85rem;
	}
	@media (max-width: 899px) {
		.code {
			overflow: visible;
		}
		.wrapped {
			max-height: 340px;
			overflow: hidden;
		}
	}
</style>

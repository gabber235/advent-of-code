<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface View {
		id: string;
		label: string;
		body: Snippet;
	}
</script>

<script lang="ts">
	import Panel from './Panel.svelte';

	/**
	 * The area beside the code that takes turns showing one view at a time (the replay or the bench).
	 * Switching, by a tab or by the page (`picked`), wipes the new view in like a CRT redrawing. With
	 * one view there is no switch.
	 */
	let { views, picked = $bindable(null), class: className = '' }: { views: View[]; picked?: string | null; class?: string } = $props();
	const current = $derived(views.find((v) => v.id === picked)?.id ?? views[0]?.id);
	/** Bumped on every switch so the shown view replays its entrance. */
	let turn = $state(0);
	let shown: string | undefined;
	$effect.pre(() => {
		if (shown !== undefined && current !== shown) turn++;
		shown = current;
	});

	function show(id: string) {
		picked = id;
	}
</script>

<Panel class="stage {className}">
	{#snippet head()}
		{#if views.length > 1}
			<span class="switch" role="tablist">
				{#each views as view (view.id)}
					<button role="tab" aria-selected={view.id === current} class:on={view.id === current} onclick={() => show(view.id)}>{view.label}</button>
				{/each}
			</span>
		{:else}
			<span class="gt-cool">{views[0]?.label}</span>
		{/if}
	{/snippet}
	{#each views as view (view.id)}
		{#if view.id === current}
			{#key turn}
				<div class="view" class:enter={turn > 0} role="tabpanel">
					{@render view.body()}
					<span class="sweep" aria-hidden="true"></span>
				</div>
			{/key}
		{/if}
	{/each}
</Panel>

<style>
	:global(.stage) {
		display: flex;
		flex-direction: column;
	}
	.switch {
		display: flex;
		gap: 2px;
	}
	.switch button {
		all: unset;
		cursor: pointer;
		padding: 0 8px;
		color: var(--dim);
		transition:
			color 0.3s var(--ease-out),
			background 0.3s var(--ease-out);
	}
	.switch button.on {
		color: #03110b;
		background: linear-gradient(90deg, var(--cool-a), var(--cool-b));
		box-shadow: 0 0 8px var(--glow);
	}
	.switch button:focus-visible {
		outline: 1px dashed var(--cool-b);
	}
	.view {
		position: relative;
		flex: 1;
		min-height: 0;
		overflow: auto;
	}
	.enter {
		animation: wipe 0.55s var(--ease-out) both;
	}
	@keyframes wipe {
		from {
			clip-path: inset(0 0 100% 0);
			filter: brightness(2.2);
		}
		to {
			clip-path: inset(0 0 0 0);
			filter: none;
		}
	}
	.sweep {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 2px;
		background: #d6fff0;
		box-shadow: 0 0 12px var(--cool-b);
		opacity: 0;
		pointer-events: none;
	}
	.enter .sweep {
		animation: sweep 0.55s var(--ease-out) both;
	}
	@keyframes sweep {
		from {
			top: 0;
			opacity: 1;
		}
		to {
			top: 100%;
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.enter,
		.enter .sweep,
		.switch button {
			animation: none;
			transition: none;
		}
	}
</style>

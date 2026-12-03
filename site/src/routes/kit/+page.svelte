<script lang="ts">
	import { onMount, type Component } from 'svelte';
	import { installFreeze } from '#lib/replay/mark/index.js';
	import Panel from '#lib/components/Panel.svelte';

	// Every demo in the kit, found by name so parts added later show up without a list to keep. Each panel has the
	// class `demo-<Name>`, so a capture can crop one: `--crop .demo-Particles`, and `demo-<group>-<Name>` for a
	// name two groups share (the Stacks space and the Stacks recipe): `--crop .demo-recipe-Stacks`.
	const modules = import.meta.glob<{ default: Component }>('/src/lib/replay/**/*.demo.svelte', { eager: true });
	const ORDER = ['timeline', 'surface', 'space', 'mark', 'meter', 'motion', 'recipe'];
	const demos = Object.entries(modules)
		.map(([path, module]) => {
			const parts = path.split('/');
			return { path, group: parts.at(-2) ?? '', title: parts.at(-1)!.replace('.demo.svelte', ''), Demo: module.default };
		})
		.sort((a, b) => {
			const ga = ORDER.indexOf(a.group) === -1 ? ORDER.length : ORDER.indexOf(a.group);
			const gb = ORDER.indexOf(b.group) === -1 ? ORDER.length : ORDER.indexOf(b.group);
			return ga - gb || a.group.localeCompare(b.group) || a.path.localeCompare(b.path);
		});

	// `/kit?t=<ms>` is short for `/kit?frames&t=<ms>`: the page's freeze hook (see the root layout and
	// docs/extras/tools.md) holds every demo at that time, and `window.frames.freeze` steps it.
	onMount(() => {
		const t = new URLSearchParams(location.search).get('t');
		if (t !== null) installFreeze().freeze(Number(t) || 0);
	});
</script>

<svelte:head><title>Replay kit</title></svelte:head>

<h1 class="gt-cool">replay kit</h1>
<div class="gallery">
	{#each demos as { path, group, title, Demo } (path)}
		<Panel {title} class="demo demo-{title} demo-{group}-{title}">
			{#snippet aside()}<span class="dim">{group === 'recipe' ? 'recipes' : group}</span>{/snippet}
			<div class="stage"><Demo /></div>
		</Panel>
	{/each}
</div>

<style>
	h1 {
		font-family: var(--pixel);
		font-weight: 400;
		font-size: 2rem;
		margin: 8px 0 20px;
	}
	.gallery {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 380px), 1fr));
		gap: 24px 16px;
	}
	.stage {
		display: grid;
		place-items: center;
		min-height: 220px;
	}
</style>

<script lang="ts">
	import type { Component } from 'svelte';
	import Panel from '#lib/components/Panel.svelte';
	import { freezeClocks, type Frozen } from '#lib/replay/mark/index.js';

	// Every demo in the kit, found by name so parts added later show up without a list to keep.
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

	// `?t=<ms>` freezes every demo clock at that time, and `window.kitClock` steps it, for frame strips.
	const frozen: Frozen = $state({ time: null });
	freezeClocks(frozen);
	$effect(() => {
		const t = new URL(location.href).searchParams.get('t');
		if (t === null) return;
		frozen.time = Number(t) || 0;
		Object.assign(window, { kitClock: frozen });
	});
</script>

<svelte:head><title>Replay kit</title></svelte:head>

<h1 class="gt-cool">replay kit</h1>
<div class="gallery">
	{#each demos as { path, group, title, Demo } (path)}
		<Panel {title} class="demo">
			{#snippet aside()}<span class="dim">{group}</span>{/snippet}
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

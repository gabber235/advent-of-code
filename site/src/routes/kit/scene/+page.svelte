<script lang="ts">
	import Panel from '#lib/components/Panel.svelte';
	import PanelScene from '#lib/components/PanelScene.svelte';
	import { extras } from '#lib/extras.js';
	import type { PanelSize } from '#lib/comic.js';
	import type { PanelScene as Scene } from '#lib/scene.js';
	import { DESKTOP_BOX, PHONE_WIDTH } from '#lib/scene-check.js';

	// Every day's comic panel scene on its own, idle and hovered, in a box the size of a tall panel's
	// scene on a desktop and of its own panel's scene on a 390 px phone (half the width for a small or
	// tall panel, the full width for a wide or splash one), as tall as the scene asks for there, as the
	// comic page lets it grow; so makers and critics can watch one. `?year=2026&day=3` shows just that
	// scene. The query is read in the browser, so this one page prerenders whether or not any scene
	// exists yet.
	const scenes = Object.entries(import.meta.glob<Scene>('/src/extras/*/*/scene.ts', { eager: true }))
		.map(([path, scene]) => {
			const [, , , year, day] = path.split('/');
			const size = extras(Number(year), Number(day)).panel?.size ?? 'small';
			return { year: Number(year), day: Number(day), scene, size };
		})
		.sort((a, b) => a.year - b.year || a.day - b.day);
	const boxes = (size: PanelSize) => [
		{ name: 'desktop', ...DESKTOP_BOX },
		{ name: 'phone', width: PHONE_WIDTH[size], height: null }
	];
	/** The height each phone box's scene asks for, as the comic page measures it. */
	let needs: Record<string, number | undefined> = $state({});

	let query = $state(new URLSearchParams());
	$effect(() => {
		query = new URL(location.href).searchParams;
	});
	const shown = $derived(
		scenes.filter((s) => (!query.get('year') || String(s.year) === query.get('year')) && (!query.get('day') || String(s.day) === query.get('day')))
	);
</script>

<svelte:head><title>Panel scenes</title></svelte:head>

<h1 class="gt-cool">panel scenes</h1>
{#if shown.length === 0}
	<p class="dim">No panel scene matches.</p>
{/if}
{#each shown as { year, day, scene, size } (`${year}/${day}`)}
	<Panel title="{year} day {day}">
		<div class="boxes">
			{#each boxes(size) as box (box.name)}
				{#each [false, true] as hovered (hovered)}
					{@const key = `${year}/${day}/${box.name}/${hovered}`}
					<figure>
						<div
							class="box"
							data-box={box.name}
							data-hovered={hovered}
							style:width="{box.width}px"
							style:height="{box.height ?? needs[key] ?? 300}px"
						>
							{#if box.height}<PanelScene {scene} {hovered} />{:else}<PanelScene {scene} {hovered} bind:need={needs[key]} />{/if}
						</div>
						<figcaption class="dim">{box.name}, {hovered ? 'hovered' : 'idle'}</figcaption>
					</figure>
				{/each}
			{/each}
		</div>
	</Panel>
{/each}

<style>
	h1 {
		font-family: var(--pixel);
		font-weight: 400;
		font-size: 2rem;
		margin: 8px 0 20px;
	}
	.boxes {
		display: flex;
		flex-wrap: wrap;
		gap: 20px;
		align-items: flex-start;
	}
	figure {
		margin: 0;
		max-width: 100%;
	}
	.box {
		position: relative;
		max-width: 100%;
		background: #06170f;
	}
	figcaption {
		margin-top: 4px;
	}
</style>

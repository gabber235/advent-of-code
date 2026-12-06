<script lang="ts">
	import EmblemView from '#lib/components/Emblem.svelte';
	import Panel from '#lib/components/Panel.svelte';
	import { emblemPreview, emblemSizes, type PreviewDay } from '#lib/emblem-preview.js';
	import type { Emblem } from '#lib/extras.js';

	// Every day's emblem at the sizes the site draws it, its loop playing, and beside the other emblems
	// of its year, from `emblem.json` alone: no results and no scene needed, so a draft emblem can be
	// recorded on day one. `?year=2026&day=4` shows just that one (`--crop .emblem-2026-4` and the like).
	// The query is read in the browser, so this one page prerenders whether or not any emblem exists.
	const all: PreviewDay[] = Object.entries(import.meta.glob<Emblem>('/src/extras/*/*/emblem.json', { eager: true, import: 'default' })).map(([path, emblem]) => {
		const [, , , year, day] = path.split('/');
		return { year: Number(year), day: Number(day), emblem };
	});

	let query = $state(new URLSearchParams());
	$effect(() => {
		query = new URL(location.href).searchParams;
	});
	const preview = $derived(emblemPreview(all, query.get('year'), query.get('day')));
</script>

<svelte:head><title>Emblems</title></svelte:head>

<h1 class="gt-cool">emblems</h1>
{#if preview.shown.length === 0}
	<p class="dim">No emblem matches.</p>
{/if}
{#each preview.shown as { year, day, emblem } (`${year}/${day}`)}
	<Panel title="{year} day {day}">
		<div class="emblem-{year}-{day} preview" data-year={year} data-day={day}>
			<div class="row sizes">
				{#each emblemSizes(emblem) as size (size.px + size.use)}
					<figure>
						<div class="ground {size.look}" style:min-height="{Math.max(size.px, 48) + 16}px">
							<span class="mark {size.look}"><EmblemView {emblem} size={size.px} label="{year} day {day} emblem at {size.px} px" /></span>
						</div>
						<figcaption class="dim">{size.px} px, {size.use}</figcaption>
					</figure>
				{/each}
				{#if emblem.frames.length > 1}
					<figure>
						<div class="ground panel" style:min-height="112px">
							<span class="mark panel playing"><EmblemView {emblem} size={96} playing /></span>
						</div>
						<figcaption class="dim">96 px, its loop ({emblem.frames.length} frames at {emblem.fps ?? 4} fps)</figcaption>
					</figure>
				{/if}
			</div>
			<div class="row year">
				{#each preview.peers.get(year) ?? [] as peer (peer.day)}
					<figure class:own={peer.day === day}>
						<div class="ground panel">
							<span class="mark panel"><EmblemView emblem={peer.emblem} size={96} /></span>
							<span class="mark seal small"><EmblemView emblem={peer.emblem} size={48} /></span>
						</div>
						<figcaption class="dim">day {peer.day}{peer.day === day ? ' (this one)' : ''}</figcaption>
					</figure>
				{/each}
			</div>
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
	.preview {
		display: grid;
		gap: 20px;
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		gap: 16px;
		align-items: flex-end;
	}
	figure {
		margin: 0;
		max-width: 100%;
	}
	.ground {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 16px;
		padding: 8px 16px;
		background: #06170f;
	}
	.own .ground {
		outline: 1px solid var(--warm-a);
	}
	.mark :global(svg) {
		display: block;
	}
	/* As the comic page draws them (Comic.svelte): the panel's glow, and the seal's tilt and outline. */
	.mark.panel {
		filter: drop-shadow(0 0 10px rgba(125, 255, 168, 0.25));
	}
	.mark.seal {
		rotate: -8deg;
		filter: drop-shadow(1.5px 0 0 #04110a) drop-shadow(-1.5px 0 0 #04110a) drop-shadow(0 1.5px 0 #04110a) drop-shadow(0 -1.5px 0 #04110a)
			drop-shadow(2px 2px 0 #010805);
	}
	figcaption {
		margin-top: 4px;
	}
</style>

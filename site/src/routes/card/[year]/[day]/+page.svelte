<script lang="ts">
	import LinkCard, { type CardLayer } from '#lib/components/LinkCard.svelte';
	import { extras } from '#lib/extras.js';
	import type { PageProps } from './$types';

	/**
	 * A day's link preview card on its own, with no site chrome (the root layout leaves it out here),
	 * for the recorder in site/tools/cards/ to film. The query picks what it draws: `layer=static` or
	 * `layer=motion` (both by default), `top` and `bottom` the frame's colour tokens, `hover` plays the
	 * scene's hover loop, `shift` runs the emblem's frozen time ahead by that many ms. The query is read
	 * in the browser, and the card waits for it, so the scene mounts already hovered or not (a hover
	 * that starts later would draw in over the idle picture).
	 */
	let { data }: PageProps = $props();
	const found = $derived(extras(data.facts.year, data.facts.day));

	const token = (value: string | null) => (value && /^--[\w-]+$/.test(value) ? value : undefined);
	let options: { layer: CardLayer; top?: string; bottom?: string; hovered: boolean; shift: number } | null = $state(null);
	$effect(() => {
		const query = new URLSearchParams(location.search);
		const asked = query.get('layer');
		const layer = asked === 'static' || asked === 'motion' ? asked : 'both';
		options = {
			layer,
			top: token(query.get('top')),
			bottom: token(query.get('bottom')),
			hovered: query.has('hover'),
			shift: Number(query.get('shift')) || 0
		};
		// The motion layer is filmed on nothing, so the page's own background goes too.
		if (layer === 'motion') for (const element of [document.documentElement, document.body]) element.style.background = 'transparent';
	});
</script>

<svelte:head>
	<title>Day {data.facts.day} ({data.facts.year}) card</title>
	<meta name="robots" content="noindex" />
</svelte:head>

{#if options}
	<!-- The scene's loop lengths ride along for the recorder, which reads them here. -->
	<div class="frame" data-card-ready data-period={found.scene?.PERIOD} data-hover={found.scene?.HOVER} data-still={found.scene?.STILL}>
		<LinkCard facts={data.facts} title={found.panel?.title} emblem={found.emblem} scene={found.scene} {...options} />
	</div>
{/if}

<style>
	.frame {
		position: fixed;
		inset: 0 auto auto 0;
	}
</style>

<script lang="ts" module>
	/** Which part of the card to draw: all of it, only what never moves, or only what moves. */
	export type CardLayer = 'both' | 'static' | 'motion';
</script>

<script lang="ts">
	import Emblem from '#lib/components/Emblem.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import PanelScene from '#lib/components/PanelScene.svelte';
	import type { Emblem as EmblemData } from '#lib/extras.js';
	import type { PanelScene as Scene } from '#lib/scene.js';
	import type { LinkCardFacts } from '#lib/server/card.js';

	/**
	 * A day's link preview card, 1200 by 630: the URL, the day's emblem playing beside the day and its
	 * title, the stats and the languages on the left; the day's panel scene, phone sized, in a slab
	 * frame on the right. The recorder (site/tools/cards/) films it in two layers from the same page so
	 * they line up exactly: `static` (everything that never moves, on the card's background) and
	 * `motion` (only the scene and the emblem, on nothing). The frame's colours, top to bottom, are the
	 * ones the recorder measured in the scene.
	 */
	let {
		facts,
		title,
		emblem,
		scene,
		layer = 'both',
		top = '--cool-mid',
		bottom = '--warm-a',
		hovered = false,
		shift = 0
	}: {
		facts: LinkCardFacts;
		title?: string;
		emblem?: EmblemData;
		scene?: Scene;
		layer?: CardLayer;
		top?: string;
		bottom?: string;
		hovered?: boolean;
		/** Ms the emblem's frozen time runs ahead (`Emblem`'s `shift`). */
		shift?: number;
	} = $props();

	const STROKE = 3;
	const SLANT = 44;
	const NOTCH = 9;
	let w = $state(0);
	let h = $state(0);
	/** The slab's outline, `inset` px inside the box: a slanted left edge, a straight right one, stepped corners. */
	function outline(w: number, h: number, inset: number): [number, number][] {
		const [l, r, t, b, n] = [inset, w - inset, inset, h - inset, NOTCH];
		const left = (y: number) => l + (SLANT * (b - y)) / (b - t);
		const a = left(t + n);
		const k = left(b - n);
		return [[a, t + n], [a + n, t + n], [a + n, t], [r - n, t], [r - n, t + n], [r, t + n], [r, b - n], [r - n, b - n], [r - n, b], [l + n, b], [l + n, b - n], [k, b - n]];
	}
	const points = (pts: [number, number][]) => pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
	const clip = (pts: [number, number][]) => `polygon(${pts.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(', ')})`;
</script>

<div class="card {layer}">
	<div class="info">
		<p class="url">{facts.url}</p>
		<div class="head">
			{#if emblem}<span class="emblem moving"><Emblem {emblem} size={96} playing {shift} /></span>{/if}
			<div>
				<p class="day">
					day {String(facts.day).padStart(2, '0')}
					<span class="stars">
						{#each { length: 2 } as _, i (i)}<span class:unlit={i >= facts.stars}><Icon name="star" size={26} tone="warm" /></span>{/each}
					</span>
				</p>
				<h1 class="gt-cool" class:long={(title ?? '').length > 12}>{title ?? `Day ${facts.day}`}</h1>
			</div>
		</div>
		{#if facts.stats.length}
			<dl class="stats">
				{#each facts.stats as stat (stat.label)}
					<div><dt>{stat.label}</dt><dd>{stat.value}</dd></div>
				{/each}
			</dl>
		{/if}
		<p class="foot"><span>Advent of Code {facts.year}</span><span>{facts.languages}</span></p>
	</div>
	{#if scene}
		<div class="scene">
			<div class="box" bind:clientWidth={w} bind:clientHeight={h}>
				{#if w && h}
					<div class="screen" style:clip-path={clip(outline(w, h, STROKE))}>
						<div class="play moving"><PanelScene {scene} {hovered} max={30} /></div>
					</div>
					<svg class="edge" width={w} height={h} aria-hidden="true">
						<defs>
							<linearGradient id="edge" x1="0" y1="0" x2="0" y2="1">
								<stop offset="0" style:stop-color="var({top})" />
								<stop offset="1" style:stop-color="var({bottom})" />
							</linearGradient>
						</defs>
						<polygon points={points(outline(w, h, STROKE / 2))} fill="none" stroke="url(#edge)" stroke-width={STROKE} stroke-linejoin="miter" opacity="0.75" />
					</svg>
				{/if}
			</div>
		</div>
	{/if}
</div>

<style>
	.card {
		position: relative;
		width: 1200px;
		height: 630px;
		display: grid;
		grid-template-columns: 1fr 430px;
		gap: 40px;
		padding: 48px 56px 44px 64px;
		background:
			radial-gradient(ellipse 70% 90% at 25% 0%, rgba(79, 227, 208, 0.1), transparent 70%),
			linear-gradient(180deg, #06180f, #020805);
		font-family: var(--pixel);
		overflow: hidden;
	}
	/* The layers: hidden parts keep their place, so both layers lay out the same. */
	.card.static .moving {
		visibility: hidden;
	}
	.card.motion {
		visibility: hidden;
		background: none;
	}
	.card.motion .moving {
		visibility: visible;
	}
	.info {
		display: flex;
		flex-direction: column;
		min-width: 0;
	}
	.url {
		margin: 0;
		font-size: 30px;
		color: var(--cool-mid);
		opacity: 0.85;
	}
	.head {
		margin-top: auto;
		display: flex;
		align-items: center;
		gap: 32px;
	}
	.emblem {
		display: inline-flex;
		filter: drop-shadow(0 0 12px rgba(125, 255, 168, 0.35));
	}
	.day {
		margin: 0;
		display: flex;
		align-items: center;
		gap: 18px;
		font-size: 34px;
		letter-spacing: 0.08em;
		color: var(--cool-mid);
	}
	.stars {
		display: inline-flex;
		gap: 6px;
	}
	.unlit {
		opacity: 0.25;
	}
	h1 {
		margin: 4px 0 0;
		font-size: 96px;
		font-weight: 400;
		line-height: 0.95;
	}
	/* A long title takes two lines at a smaller size rather than running under the scene. */
	h1.long {
		font-size: 72px;
	}
	.stats {
		margin: 44px 0 0;
		display: flex;
		gap: 44px;
	}
	.stats div {
		display: flex;
		flex-direction: column;
	}
	dt {
		font-size: 26px;
		letter-spacing: 0.06em;
		color: var(--cool-mid);
	}
	dd {
		margin: 0;
		font-size: 44px;
		color: var(--warm-a);
		text-shadow: 0 0 10px rgba(255, 190, 90, 0.35);
	}
	.foot {
		margin: auto 0 0;
		display: flex;
		justify-content: space-between;
		font-size: 30px;
		color: var(--cool-mid);
		opacity: 0.85;
	}
	.scene {
		position: relative;
		margin: -48px -56px -44px 0;
	}
	.box {
		position: absolute;
		inset: 22px 22px 22px 0;
	}
	.screen {
		position: absolute;
		inset: 0;
		overflow: hidden;
		background: linear-gradient(180deg, rgba(79, 227, 208, 0.04), rgba(255, 159, 90, 0.03));
	}
	.play {
		position: absolute;
		inset: 12px 18px 12px 30px;
	}
	.edge {
		position: absolute;
		inset: 0;
		overflow: visible;
	}
</style>

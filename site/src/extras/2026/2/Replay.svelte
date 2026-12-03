<script lang="ts">
	import { stage, type CodeLink } from '#lib/replay/index.js';
	import Chips from './Chips.svelte';
	import ColorRing from './ColorRing.svelte';
	import InputText from './InputText.svelte';
	import Piles from './Piles.svelte';
	import Result from './Result.svelte';
	import { INK, LETTER, isColor } from './colors';
	import script from './staging';

	/** Day 2: the staging script plays on the stage; this file only says how each actor looks. */
	let { link }: { link: CodeLink } = $props();
</script>

{#snippet input(view: stage.ActorView)}<InputText {view} />{/snippet}
{#snippet chips(view: stage.ActorView)}<Chips {view} />{/snippet}
{#snippet ring(view: stage.ActorView)}<ColorRing {view} />{/snippet}
{#snippet piles(view: stage.ActorView)}<Piles {view} />{/snippet}
{#snippet result(view: stage.ActorView)}<Result {view} />{/snippet}

{#snippet value({ value, mine }: stage.WatchEntry)}
	{#if isColor(value)}
		<span class="color" style:--ink={INK[value]}><i>{LETTER[value]}</i>{value}</span>
	{:else}
		<stage.WatchValue {value} {mine} />
	{/if}
{/snippet}

<stage.StageReplay {link} year={2026} day={2} {script} renderers={{ input, chips, ring, piles, result }} {value} />

<style>
	/* A new colour fades in, so the value changes without a jump in colour. */
	.color {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		color: var(--ink);
		transition: color 300ms var(--ease-out);
	}
	.color i {
		display: grid;
		place-items: center;
		width: 18px;
		height: 18px;
		font-style: normal;
		font-size: 16px;
		line-height: 1;
		border: 1px solid var(--ink);
		background: color-mix(in srgb, var(--ink) 14%, transparent);
		transition:
			border-color 300ms var(--ease-out),
			background-color 300ms var(--ease-out);
	}
	@media (prefers-reduced-motion: reduce) {
		.color,
		.color i {
			transition: none;
		}
	}
</style>

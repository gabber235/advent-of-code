<script lang="ts">
	import { Redact, isHidden, stage, type CodeLink } from '#lib/replay/index.js';
	import InputText from './InputText.svelte';
	import Lens from './Lens.svelte';
	import { grouped } from './model';
	import PassCard from './PassCard.svelte';
	import Result from './Result.svelte';
	import Ribbon from './Ribbon.svelte';
	import Tray from './Tray.svelte';
	import script, { pace } from './staging';

	/** Day 8: the staging script plays on the stage; this file only says how each actor looks. */
	let { link }: { link: CodeLink } = $props();
</script>

{#snippet input(view: stage.ActorView)}<InputText {view} />{/snippet}
{#snippet pass(view: stage.ActorView)}<PassCard {view} />{/snippet}
{#snippet ribbon(view: stage.ActorView)}<Ribbon {view} />{/snippet}
{#snippet lens(view: stage.ActorView)}<Lens {view} />{/snippet}
{#snippet tray(view: stage.ActorView)}<Tray {view} />{/snippet}
{#snippet result(view: stage.ActorView)}<Result {view} />{/snippet}

<!-- The seed and its letters are hidden on the developer's input (traced as null); positions and counts show. -->
{#snippet value({ value, mine }: stage.WatchEntry)}
	{#if isHidden(value) || (mine && value === null)}
		<Redact hidden width={3} />
	{:else if typeof value === 'number' && value >= 1e7}
		<!-- Part 2's positions run to fifteen digits: written out with separators, not on fifteen wheels. -->
		<span class="text">{grouped(value)}</span>
	{:else if typeof value === 'number' || value === undefined}
		<stage.WatchValue {value} {mine} />
	{:else}
		<span class="text">{String(value)}</span>
	{/if}
{/snippet}

<stage.StageReplay {link} year={2026} day={8} {script} renderers={{ input, pass, ribbon, lens, tray, result }} {value} {pace} />

<style>
	.text {
		color: var(--text);
		white-space: nowrap;
	}
</style>

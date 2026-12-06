<script lang="ts">
	import { Redact, isHidden, stage, type CodeLink } from '#lib/replay/index.js';
	import Belt from './Belt.svelte';
	import Found from './Found.svelte';
	import InputText from './InputText.svelte';
	import Oven from './Oven.svelte';
	import Result from './Result.svelte';
	import ScreenMap from './ScreenMap.svelte';
	import Sets from './Sets.svelte';
	import script, { pace } from './staging';

	/** Day 5: the staging script plays on the stage; this file only says how each actor looks. */
	let { link }: { link: CodeLink } = $props();
</script>

{#snippet input(view: stage.ActorView)}<InputText {view} />{/snippet}
{#snippet oven(view: stage.ActorView)}<Oven {view} />{/snippet}
{#snippet sets(view: stage.ActorView)}<Sets {view} />{/snippet}
{#snippet found(view: stage.ActorView)}<Found {view} />{/snippet}
{#snippet belt(view: stage.ActorView)}<Belt {view} />{/snippet}
{#snippet map(view: stage.ActorView)}<ScreenMap {view} />{/snippet}
{#snippet result(view: stage.ActorView)}<Result {view} />{/snippet}

{#snippet value({ value, mine }: stage.WatchEntry)}
	{#if isHidden(value) || (mine && value === null)}
		<!-- Narrow, so five hidden values still share one row of the watch. -->
		<Redact hidden width={3} />
	{:else if typeof value === 'string'}
		<span class="text">{value}</span>
	{:else}
		<stage.WatchValue {value} {mine} />
	{/if}
{/snippet}

<stage.StageReplay {link} year={2026} day={5} {script} renderers={{ input, oven, sets, found, belt, map, result }} {value} {pace} />

<style>
	.text {
		color: var(--text);
	}
</style>

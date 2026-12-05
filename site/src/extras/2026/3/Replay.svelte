<script lang="ts">
	import { Redact, stage, type CodeLink } from '#lib/replay/index.js';
	import Forest from './Forest.svelte';
	import InputText from './InputText.svelte';
	import Result from './Result.svelte';
	import Trees from './Trees.svelte';
	import scripts, { pace } from './staging';

	/** Day 3: the staging script of the version shown plays on the stage; this file only says how each actor looks. */
	let { link }: { link: CodeLink } = $props();

	const isPoint = (v: unknown): v is { x: number; y: number } => !!v && typeof v === 'object' && typeof (v as { x: unknown }).x === 'number' && typeof (v as { y: unknown }).y === 'number';
</script>

{#snippet input(view: stage.ActorView)}<InputText {view} />{/snippet}
{#snippet map1(view: stage.ActorView)}<Forest {view} version={1} />{/snippet}
{#snippet map2(view: stage.ActorView)}<Forest {view} version={2} />{/snippet}
{#snippet trees(view: stage.ActorView)}<Trees {view} />{/snippet}
{#snippet result(view: stage.ActorView)}<Result {view} />{/snippet}

<!--
	Points read as the code prints them, without the space; `places`, the list of corners, is one small
	square per place in it, so the row stays short. On the developer's input every place on the map
	stays hidden. A value the trace sets to null was left behind by a step that is not one statement
	(a tree's pin, a sweep, a count): it clears to a dim dot, as before the code first set it.
-->
{#snippet value({ name, value, mine }: stage.WatchEntry)}
	{#if (value === null && (!mine || name === 'count')) || (value === undefined && name === 'count')}
		<span class="val"><span class="unset">·</span></span>
	{:else if mine && (isPoint(value) || value === undefined || value === null)}
		<span class="val"><Redact hidden width={4} /></span>
	{:else if isPoint(value)}
		<span class="val">({value.x},{value.y})</span>
	{:else if Array.isArray(value) && value.every(isPoint)}
		<span class="val list" title={value.map((p) => `(${p.x}, ${p.y})`).join(' ')}>[{#each value as _, i (i)}<i></i>{/each}]</span>
	{:else if typeof value === 'boolean'}
		<span class="val" class:yes={value} class:no={!value}>{value}</span>
	{:else}
		<span class="val"><stage.WatchValue {value} {mine} /></span>
	{/if}
{/snippet}

<stage.StageReplay {link} year={2026} day={3} script={scripts} {pace} renderers={{ input, map1, map2, trees, result }} {value} />

<style>
	/* Every value keeps a steady width, so the watch never rewraps as values change, and the height of
	   a number's wheels, so a row of text values (a point, a dot) is no taller than a row of numbers. */
	.val {
		display: inline-flex;
		align-items: center;
		min-width: 5.4ch;
		height: 20px;
		line-height: 20px;
		white-space: nowrap;
	}
	.list {
		gap: 2px;
		min-width: 7.5ch;
	}
	.list i {
		width: 6px;
		height: 6px;
		background: var(--cool-b);
	}
	.unset {
		color: var(--dim);
	}
	.yes {
		color: var(--warm-a);
	}
	.no {
		color: var(--dim);
	}
</style>

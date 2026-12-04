<script lang="ts">
	import { stage, type CodeLink } from '#lib/replay/index.js';
	import Cars from './Cars.svelte';
	import Chain from './Chain.svelte';
	import Engine3 from './Engine3.svelte';
	import Floor from './Floor.svelte';
	import Input from './Input.svelte';
	import Train1 from './Train1.svelte';
	import Train2 from './Train2.svelte';
	import { pace, scripts, SETUP, TAKES } from './staging';

	/** Day 1: each version's staging script plays on the stage; this file only says how each actor looks. */
	let { link }: { link: CodeLink } = $props();
	const takes = $derived(TAKES[link.version ?? 1] ?? TAKES[1]);
	const setup = $derived(SETUP[link.version ?? 1] ?? null);
</script>

{#snippet input(view: stage.ActorView)}<Input {view} {takes} {setup} />{/snippet}
{#snippet chain(view: stage.ActorView)}<Chain {view} />{/snippet}
{#snippet train1(view: stage.ActorView)}<Train1 {view} />{/snippet}
{#snippet floor(view: stage.ActorView)}<Floor {view} />{/snippet}
{#snippet train2(view: stage.ActorView)}<Train2 {view} />{/snippet}
{#snippet cars(view: stage.ActorView)}<Cars {view} />{/snippet}
{#snippet engine3(view: stage.ActorView)}<Engine3 {view} />{/snippet}
<!-- A loop variable out of scope (v3's `i` and `j` when a return starts) is traced as "·" and shows unset, never its last loop value. -->
{#snippet value(entry: stage.WatchEntry)}{#if entry.value === '·'}<span class="unset">·</span>{:else}<stage.WatchValue value={entry.value} mine={entry.mine} />{/if}{/snippet}

<stage.StageReplay {link} year={2026} day={1} script={scripts} renderers={{ input, chain, train1, floor, train2, cars, engine3 }} {pace} {value} />

<style>
	.unset {
		color: var(--dim);
	}
</style>

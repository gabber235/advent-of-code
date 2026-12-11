<script lang="ts">
	import { Redact, compact, isHidden, stage, type CodeLink } from '#lib/replay/index.js';
	import Hall from './Hall.svelte';
	import InputText from './InputText.svelte';
	import Program from './Program.svelte';
	import Result from './Result.svelte';
	import RowText from './RowText.svelte';
	import script, { pace } from './staging';

	/** Day 11: the staging script plays on the stage; this file only says how each actor looks. */
	let { link }: { link: CodeLink } = $props();

	/** Names whose values are the developer's input or come from it: hidden on `mine`. Sizes and outcomes show. */
	const PRIVATE = new Set(['acc', 'segment.range', 'segment.count', 'applyingRange', 'passiveRange', 'range', 'count', 'start', 'end', 'it']);
	/** A shelf number written short: a long one (the band's ends) as `-100P`. */
	const shelf = (v: unknown) => (typeof v === 'number' ? (Math.abs(v) >= 1e6 ? compact(v) : String(v)) : '·');
	const isSpan = (v: unknown): v is [number, number] => Array.isArray(v) && v.length === 2 && v.every((x) => typeof x === 'number');
</script>

{#snippet input(view: stage.ActorView)}<InputText {view} />{/snippet}
{#snippet program(view: stage.ActorView)}<Program {view} />{/snippet}
{#snippet hall(view: stage.ActorView)}<Hall {view} />{/snippet}
{#snippet result(view: stage.ActorView)}<Result {view} />{/snippet}

{#snippet value({ name, value, mine }: stage.WatchEntry)}
	{#if value === undefined}
		<stage.WatchValue {value} {mine} />
	{:else if isHidden(value) || (mine && PRIVATE.has(name))}
		<Redact hidden width={4} />
	{:else if name === 'instruction'}
		<RowText raw={value} {mine} />
	{:else if name === 'segments' && Array.isArray(value)}
		<span class="text">{value.length}</span>
	{:else if isSpan(value)}
		<span class="text">{shelf(value[0])}..{shelf(value[1])}</span>
	{:else if value === null}
		<span class="text dim">null</span>
	{:else if typeof value === 'boolean'}
		<span class="text" class:no={!value}>{value}</span>
	{:else if name === 'bound' && typeof value === 'number'}
		<span class="text">{compact(value)}</span>
	{:else if typeof value === 'string'}
		<span class="text">{value}</span>
	{:else}
		<stage.WatchValue {value} {mine} />
	{/if}
{/snippet}

<stage.StageReplay {link} year={2026} day={11} {script} renderers={{ input, program, hall, result }} {value} {pace} />

<style>
	.text {
		color: var(--text);
		white-space: nowrap;
	}
	.dim {
		color: var(--dim);
	}
	.no {
		color: var(--red-b);
	}
</style>

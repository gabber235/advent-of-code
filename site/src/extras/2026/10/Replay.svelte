<script lang="ts">
	import { Redact, isHidden, stage, type CodeLink } from '#lib/replay/index.js';
	import InputText from './InputText.svelte';
	import Lake from './Lake.svelte';
	import Ledger from './Ledger.svelte';
	import Result from './Result.svelte';
	import script, { pace } from './staging';

	/** Day 10: the staging script plays on the stage; this file only says how each actor looks. */
	let { link }: { link: CodeLink } = $props();

	/** A value as the code would print it, short: a tile as (x, y). */
	function show(v: unknown): string {
		if (Array.isArray(v) && v.length === 2 && typeof v[0] === 'number') return `(${v[0]}, ${v[1]})`;
		return String(v);
	}
	/** The widest value each watched name takes, in letters: its slot keeps that width, so the row never shifts. */
	const SLOT: Record<string, number> = { robot: 8, shelter: 8, point: 8, nextSpot: 8, direction: 5, block: 5 };
</script>

{#snippet input(view: stage.ActorView)}<InputText {view} />{/snippet}
{#snippet lake(view: stage.ActorView)}<Lake {view} />{/snippet}
{#snippet ledger(view: stage.ActorView)}<Ledger {view} />{/snippet}
{#snippet result(view: stage.ActorView)}<Result {view} />{/snippet}

{#snippet value({ name, value, mine }: stage.WatchEntry)}
	<span class="slot" style:min-width={SLOT[name] ? `${SLOT[name]}ch` : null}>
		{#if isHidden(value) || (mine && value === null)}
			<Redact hidden width={3} />
		{:else if typeof value === 'number' || value === undefined}
			<stage.WatchValue {value} {mine} />
		{:else}
			<span class="text">{show(value)}</span>
		{/if}
	</span>
{/snippet}

<stage.StageReplay {link} year={2026} day={10} {script} renderers={{ input, lake, ledger, result }} {value} {pace} />

<style>
	.slot {
		display: inline-flex;
		align-items: center;
	}
	.text {
		color: var(--text);
		white-space: nowrap;
	}
</style>

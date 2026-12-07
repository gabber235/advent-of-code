<script lang="ts">
	import { Redact, isHidden, stage, type CodeLink } from '#lib/replay/index.js';
	import Chain from './Chain.svelte';
	import Field from './Field.svelte';
	import InputText from './InputText.svelte';
	import Ledger from './Ledger.svelte';
	import Note from './Note.svelte';
	import Result from './Result.svelte';
	import script, { pace } from './staging';

	/** Day 7: the staging script plays on the stage; this file only says how each actor looks. */
	let { link }: { link: CodeLink } = $props();

	/** The longest text a watched value shows; past it, it folds into an ellipsis (the whole value in its tooltip), so a clue never outgrows a phone's row. */
	const TEXT_MAX = 16;

	/** A value as the code would print it, short: a point as (x, y). */
	function show(v: unknown): string {
		if (v && typeof v === 'object' && 'x' in v && 'y' in v) return `(${(v as { x: number }).x}, ${(v as { y: number }).y})`;
		return String(v);
	}
	const fold = (s: string) => (s.length <= TEXT_MAX ? s : `${s.slice(0, TEXT_MAX - 1)}…`);
</script>

{#snippet input(view: stage.ActorView)}<InputText {view} />{/snippet}
{#snippet note(view: stage.ActorView)}<Note {view} mode="note" />{/snippet}
{#snippet clues(view: stage.ActorView)}<Note {view} mode="clues" />{/snippet}
{#snippet chain(view: stage.ActorView)}<Chain {view} />{/snippet}
{#snippet field(view: stage.ActorView)}<Field {view} />{/snippet}
{#snippet solver(view: stage.ActorView)}<Ledger {view} />{/snippet}
{#snippet result(view: stage.ActorView)}<Result {view} />{/snippet}

{#snippet value({ value, mine }: stage.WatchEntry)}
	{#if isHidden(value) || (mine && value === null)}
		<Redact hidden width={3} />
	{:else if typeof value === 'number' || value === undefined}
		<stage.WatchValue {value} {mine} />
	{:else}
		<span class="text" title={show(value)}>{fold(show(value))}</span>
	{/if}
{/snippet}

<stage.StageReplay {link} year={2026} day={7} {script} renderers={{ input, note, clues, chain, field, solver, result }} {value} {pace} />

<style>
	.text {
		color: var(--text);
		white-space: nowrap;
	}
</style>

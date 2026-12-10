<script lang="ts">
	import { Redact, isHidden, stage, type CodeLink } from '#lib/replay/index.js';
	import Board from './Board.svelte';
	import Result from './Result.svelte';
	import Sketch from './Sketch.svelte';
	import Stack from './Stack.svelte';
	import Todo from './Todo.svelte';
	import script, { pace } from './staging';

	/** Day 9: the staging script plays on the stage; this file only says how each actor looks. */
	let { link }: { link: CodeLink } = $props();

	/** A value as the code would print it, short: a point as (x, y), a shape set in braces. */
	function show(name: string, v: unknown): string {
		if (Array.isArray(v) && v.length === 2 && v.every((n) => typeof n === 'number')) return `(${v[0]}, ${v[1]})`;
		if (name === 'possible' && typeof v === 'string') return v === 'all' ? 'all' : `{${[...v].join(' ')}}`;
		if (name === 'direction' && typeof v === 'string') return v;
		// An open path closes no loop: a dash, not a bare `null` that reads like a bug.
		if (name === 'loopSize' && v === null) return '-';
		return String(v);
	}
	/** The widest value each watched name takes, in letters: its slot keeps that width, so the row never shifts as the value changes. */
	const SLOT: Record<string, number> = { point: 6, possible: 9, newPlacement: 11, 'Placement.of(char)': 9, direction: 5 };
</script>

{#snippet input(view: stage.ActorView)}<Sketch {view} />{/snippet}
{#snippet board(view: stage.ActorView)}<Board {view} />{/snippet}
{#snippet todo(view: stage.ActorView)}<Todo {view} />{/snippet}
{#snippet stack(view: stage.ActorView)}<Stack {view} />{/snippet}
{#snippet result(view: stage.ActorView)}<Result {view} />{/snippet}

{#snippet value({ name, value, mine }: stage.WatchEntry)}
	<span class="slot" style:min-width={SLOT[name] ? `${SLOT[name]}ch` : null}>
		{#if isHidden(value) || (mine && value === null && (name === 'point' || name === 'char' || name === 'result'))}
			<Redact hidden width={3} />
		{:else if typeof value === 'number' || value === undefined}
			<stage.WatchValue {value} {mine} />
		{:else}
			<span class="text">{show(name, value)}</span>
		{/if}
	</span>
{/snippet}

<stage.StageReplay {link} year={2026} day={9} {script} renderers={{ input, board, todo, stack, result }} {value} {pace} />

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

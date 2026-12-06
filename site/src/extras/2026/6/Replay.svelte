<script lang="ts">
	import { Redact, isHidden, stage, type CodeLink } from '#lib/replay/index.js';
	import Field from './Field.svelte';
	import InputText from './InputText.svelte';
	import Result from './Result.svelte';
	import Todo from './Todo.svelte';
	import Tries from './Tries.svelte';
	import script, { pace } from './staging';

	/** Day 6: the staging script plays on the stage; this file only says how each actor looks. */
	let { link }: { link: CodeLink } = $props();

	/** The longest a list shows in the watch: past it, its tail folds into an ellipsis, so one value never outgrows a phone's row. */
	const LIST_MAX = 18;

	/** A value as the code would print it, short: a point as (x, y), a short list in brackets. */
	function show(v: unknown): string {
		if (Array.isArray(v)) {
			const inner = v.map((x) => (Array.isArray(x) ? `(${x.join(', ')})` : show(x)));
			const full = `[${inner.join(', ')}]`;
			if (full.length <= LIST_MAX) return full;
			let keep = 1;
			while (keep < inner.length - 1 && `[${inner.slice(0, keep + 1).join(', ')}, …]`.length <= LIST_MAX) keep++;
			return `[${inner.slice(0, keep).join(', ')}, …]`;
		}
		if (v && typeof v === 'object' && 'x' in v && 'y' in v) return `(${(v as { x: number }).x}, ${(v as { y: number }).y})`;
		return String(v);
	}
</script>

{#snippet input(view: stage.ActorView)}<InputText {view} />{/snippet}
{#snippet field(view: stage.ActorView)}<Field {view} />{/snippet}
{#snippet todo(view: stage.ActorView)}<Todo {view} />{/snippet}
{#snippet tries(view: stage.ActorView)}<Tries {view} />{/snippet}
{#snippet result(view: stage.ActorView)}<Result {view} />{/snippet}

{#snippet value({ value, mine }: stage.WatchEntry)}
	{#if isHidden(value) || (mine && value === null)}
		<Redact hidden width={3} />
	{:else if typeof value === 'number' || value === undefined}
		<stage.WatchValue {value} {mine} />
	{:else}
		<span class="text">{show(value)}</span>
	{/if}
{/snippet}

<stage.StageReplay {link} year={2026} day={6} {script} renderers={{ input, field, todo, tries, result }} {value} {pace} />

<style>
	.text {
		color: var(--text);
		white-space: nowrap;
	}
</style>

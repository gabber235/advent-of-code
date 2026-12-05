<script lang="ts">
	import { Redact, isHidden, type CodeLink } from '#lib/replay/index.js';
	import { stage } from '#lib/replay/index.js';
	import InputText from './InputText.svelte';
	import Printer from './Printer.svelte';
	import Result from './Result.svelte';
	import Yard from './Yard.svelte';
	import script, { pace } from './staging';

	/** Day 4: the staging script plays on the stage; this file only says how each actor looks. */
	let { link }: { link: CodeLink } = $props();

</script>

{#snippet input(view: stage.ActorView)}<InputText {view} />{/snippet}
{#snippet yard(view: stage.ActorView)}<Yard {view} />{/snippet}
{#snippet printer(view: stage.ActorView)}<Printer {view} />{/snippet}
{#snippet result(view: stage.ActorView)}<Result {view} />{/snippet}

{#snippet value({ name, value, mine }: stage.WatchEntry)}
	<!-- A colour is the kit's chip alone (`WatchValue`), a fixed width at every size, so the watch never wraps or cuts a name. -->
	{#if isHidden(value) || (mine && value === null)}
		<!-- Narrow, so five hidden values still share one row of the watch. -->
		<Redact hidden width={3} />
	{:else if value === '\n'}
		<span class="char">'\n'</span>
	{:else if typeof value === 'string' && value.length === 1}
		<span class="char">'{value}'</span>
	{:else if value === null && !mine && (name === 'color' || name === 'patternColor' || name === 'it.toColor()')}
		<span class="none">null</span>
	{:else}
		<stage.WatchValue {value} {mine} />
	{/if}
{/snippet}

<stage.StageReplay {link} year={2026} day={4} {script} renderers={{ input, yard, printer, result }} {value} {pace} />

<style>
	.char {
		color: var(--text);
	}
	.none {
		color: var(--dim);
	}
</style>

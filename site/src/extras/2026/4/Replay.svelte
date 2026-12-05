<script lang="ts">
	import { Redact, isHidden, type CodeLink } from '#lib/replay/index.js';
	import { stage } from '#lib/replay/index.js';
	import InputText from './InputText.svelte';
	import Printer from './Printer.svelte';
	import Result from './Result.svelte';
	import Yard from './Yard.svelte';
	import { INK, LETTER, isColor } from './colors';
	import { pace } from './deck';
	import script from './staging';

	/** Day 4: the staging script plays on the stage; this file only says how each actor looks. */
	let { link }: { link: CodeLink } = $props();

</script>

{#snippet input(view: stage.ActorView)}<InputText {view} />{/snippet}
{#snippet yard(view: stage.ActorView)}<Yard {view} />{/snippet}
{#snippet printer(view: stage.ActorView)}<Printer {view} />{/snippet}
{#snippet result(view: stage.ActorView)}<Result {view} />{/snippet}

{#snippet value({ name, value, mine }: stage.WatchEntry)}
	{#if isColor(value)}
		<!-- A colour is its chip alone, a fixed width at every size, so the watch never wraps or cuts a name. -->
		<span class="color" style:--ink={INK[value]} title={value} aria-label={value}><i>{LETTER[value]}</i></span>
	{:else if isHidden(value) || (mine && value === null)}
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
	/* A new colour fades in, so the value changes without a jump in colour. */
	.color {
		display: inline-flex;
		align-items: center;
		color: var(--ink);
		transition: color 300ms var(--ease-out);
	}
	.color i {
		display: grid;
		place-items: center;
		width: 18px;
		height: 18px;
		font-style: normal;
		font-size: 16px;
		line-height: 1;
		border: 1px solid var(--ink);
		background: color-mix(in srgb, var(--ink) 14%, transparent);
		transition:
			border-color 300ms var(--ease-out),
			background-color 300ms var(--ease-out);
	}
	.char {
		color: var(--text);
	}
	.none {
		color: var(--dim);
	}
	@media (prefers-reduced-motion: reduce) {
		.color,
		.color i {
			transition: none;
		}
	}
</style>

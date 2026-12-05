<script lang="ts">
	import { stage, type CodeLink } from '#lib/replay/index.js';
	import Cars from './Cars.svelte';
	import Chain from './Chain.svelte';
	import Engine3 from './Engine3.svelte';
	import Floor from './Floor.svelte';
	import Input from './Input.svelte';
	import Train1 from './Train1.svelte';
	import Train2 from './Train2.svelte';
	import { scripts, SETUP, TAKES } from './staging';
	import { paceTable, stepsOf } from './pace';
	import { finalCounts, heatColour, heatOf, placeColour, SEALED } from './heat';
	import type { Trace } from '#lib/replay/index.js';

	/** Day 1: each version's staging script plays on the stage; this file only says how each actor looks. */
	let { link }: { link: CodeLink } = $props();
	const takes = $derived(TAKES[link.version ?? 1] ?? TAKES[1]);
	const setup = $derived(SETUP[link.version ?? 1] ?? null);

	// Every step's time, worked out from the whole run so each long stretch eases in and out (see
	// pace.ts). The traces are the same modules the replay loads, so their step data match by identity.
	const all = Object.values(import.meta.glob<Trace<unknown>>('./trace-*.json', { eager: true, import: 'default' }));
	const table = paceTable(all, scripts);
	const pace = { hold: (step: stage.StageStep) => (step.data && typeof step.data === 'object' ? table.get(step.data) : undefined) };

	/**
	 * The watch on the developer's input writes no value either (see heat.ts): a count is its colour
	 * on the run's cool to hot scale, an index (`i`, `j` over the cars) how far along it is on the same
	 * scale, and everything else (a code, a product, an answer, the input's size) sealed.
	 */
	const COUNTS = new Set(['v', 'value', 'it.value', 'targetCounts[i]', 'current', 'previous']);
	const mineTrace = all.find((t) => t.input === 'mine');
	const mineSteps = $derived(mineTrace && link.version !== null ? stepsOf(mineTrace, link.version) : []);
	const heat = $derived(heatOf(mineSteps));
	/** How many places `i` and `j` run over: v2's three cars, v3's cars that hold a code. */
	const places = $derived(link.version === 2 ? 3 : link.version === 3 ? finalCounts(mineSteps).length : 0);
	const swatch = (name: string, v: unknown): string => {
		if (typeof v !== 'number') return SEALED;
		if (COUNTS.has(name)) return heatColour(heat, v) ?? SEALED;
		if ((name === 'i' || name === 'j') && places > 0) return placeColour(v, places);
		return SEALED;
	};
</script>

{#snippet input(view: stage.ActorView)}<Input {view} {takes} {setup} />{/snippet}
{#snippet chain(view: stage.ActorView)}<Chain {view} />{/snippet}
{#snippet train1(view: stage.ActorView)}<Train1 {view} />{/snippet}
{#snippet floor(view: stage.ActorView)}<Floor {view} />{/snippet}
{#snippet train2(view: stage.ActorView)}<Train2 {view} />{/snippet}
{#snippet cars(view: stage.ActorView)}<Cars {view} />{/snippet}
{#snippet engine3(view: stage.ActorView)}<Engine3 {view} />{/snippet}
<!-- A loop variable out of scope (v3's `i` and `j` when a return starts) is traced as "·" and shows unset, never its last loop value. -->
{#snippet value(entry: stage.WatchEntry)}{#if entry.value === '·' || entry.value === undefined}<span class="unset">·</span>{:else if entry.mine}<span class="swatch" style:--fill={swatch(entry.name, entry.value)} role="img" aria-label="{entry.name}: a colour, not its value"></span>{:else}<stage.WatchValue value={entry.value} mine={entry.mine} />{/if}{/snippet}

<stage.StageReplay {link} year={2026} day={1} script={scripts} renderers={{ input, chain, train1, floor, train2, cars, engine3 }} {value} {pace} />

<style>
	.unset {
		color: var(--dim);
	}
	/* A watched value on the developer's input: its colour, nothing written. */
	.swatch {
		display: inline-block;
		width: 18px;
		height: 14px;
		vertical-align: middle;
		background: color-mix(in srgb, var(--fill) 62%, var(--bg));
		border: 1px solid color-mix(in srgb, var(--fill) 80%, var(--line));
		transition:
			background-color 300ms var(--ease-out),
			border-color 300ms var(--ease-out);
	}
	@media (prefers-reduced-motion: reduce) {
		.swatch {
			transition: none;
		}
	}
</style>

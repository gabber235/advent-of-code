<script lang="ts">
	import { stage, type CodeLink } from '#lib/replay/index.js';
	import Cars from './Cars.svelte';
	import Chain from './Chain.svelte';
	import Engine3 from './Engine3.svelte';
	import Floor from './Floor.svelte';
	import Input from './Input.svelte';
	import Train1 from './Train1.svelte';
	import Train2 from './Train2.svelte';
	import scripts, { pace, SETUP, TAKES } from './staging';
	import { heatColour, heatOf, SEALED, stepsOf } from './heat';
	import type { Trace } from '#lib/replay/index.js';

	/** Day 1: each version's staging script plays on the stage; this file only says how each actor looks. */
	let { link }: { link: CodeLink } = $props();
	const takes = $derived(TAKES[link.version ?? 1] ?? TAKES[1]);
	const setup = $derived(SETUP[link.version ?? 1] ?? null);

	const all = Object.values(import.meta.glob<Trace<unknown>>('./trace-*.json', { eager: true, import: 'default' }));

	/**
	 * The watch on the developer's input writes no value either (see heat.ts): a count is its colour
	 * on the run's cool to hot scale, and everything else (a code, a product, an answer, the input's
	 * size) sealed. A position is no count, so `i` and `j` never take the count scale: each shows its
	 * own mark as the stage draws it, `i` the warm scan lamp and `j` the deep block (a reduce's `i` is a
	 * code, sealed).
	 */
	const COUNTS = new Set(['v', 'value', 'it.value', 'targetCounts[i]', 'current', 'previous']);
	const mineTrace = all.find((t) => t.input === 'mine');
	const mineSteps = $derived(mineTrace && link.version !== null ? stepsOf(mineTrace, link.version) : []);
	const heat = $derived(heatOf(mineSteps));
	/**
	 * The marks of v2's and v3's positions: `i` over the cars, `j` walking back. A position is traced as
	 * a number; a reduce's `i` is a code, which the trace withholds (null), so it stays sealed.
	 */
	const MARKS: Record<string, string> = { i: 'lamp', j: 'deep' };
	const markOf = (name: string, v: unknown): string | null => (typeof v === 'number' ? (MARKS[name] ?? null) : null);
	const swatch = (name: string, v: unknown): string => {
		if (typeof v !== 'number') return SEALED;
		if (COUNTS.has(name)) return heatColour(heat, v) ?? SEALED;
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
{#snippet value(entry: stage.WatchEntry)}{#if entry.value === '·' || entry.value === undefined}<span class="unset">·</span>{:else if entry.mine && markOf(entry.name, entry.value) === 'lamp'}<span class="mark" role="img" aria-label="{entry.name}: the scan lamp, not its value"><span class="lamp"></span></span>{:else if entry.mine && markOf(entry.name, entry.value) === 'deep'}<span class="mark" role="img" aria-label="{entry.name}: its mark, not its value"><span class="jmark">j</span></span>{:else if entry.mine}<span class="swatch" style:--fill={swatch(entry.name, entry.value)} role="img" aria-label="{entry.name}: a colour, not its value"></span>{:else}<stage.WatchValue value={entry.value} mine={entry.mine} />{/if}{/snippet}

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
	/* A position on the developer's input: the mark the stage draws for it, never a count's colour. */
	.mark {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 18px;
		height: 14px;
		vertical-align: middle;
	}
	.lamp {
		width: 12px;
		height: 4px;
		background: var(--warm-a);
		box-shadow: 0 0 8px rgba(255, 226, 122, 0.7);
	}
	.jmark {
		padding: 0 4px;
		font-family: var(--pixel);
		font-size: 14px;
		line-height: 14px;
		color: var(--bg);
		background: var(--cool-c);
	}
	@media (prefers-reduced-motion: reduce) {
		.swatch {
			transition: none;
		}
	}
</style>

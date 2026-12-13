<script lang="ts">
	import { Redact, isHidden, stage, type CodeLink } from '#lib/replay/index.js';
	import InputText from './InputText.svelte';
	import Ledger from './Ledger.svelte';
	import { ARROWS, SIDES, short } from './model';
	import Plan from './Plan.svelte';
	import Result from './Result.svelte';
	import script, { pace } from './staging';

	/** Day 12: the staging script plays on the stage; this file only says how each actor looks. */
	let { link }: { link: CodeLink } = $props();

	/** Names whose values are the developer's input or lead to the answer: hidden on `mine`. */
	const PRIVATE = new Set(['title', 'steps[room.door(to)]', 'steps[Spot.Door(room.outerBlock(to), to)]', "level['T']!![Direction.Left, Direction.Right]"]);
	/** A door spot `[x, y, side]` as the code prints it: the block and the side's arrow. */
	const spot = (v: unknown[]) => `(${v[0]}, ${v[1]}) ${ARROWS[Number(v[2])] ?? ''}`;
	/** A row of steps, short: `0 4 6 8`, `-` where no way joins. */
	const row = (v: unknown[]) => v.map((x) => (typeof x === 'number' ? short(x) : '-')).join(' ');
	/**
	 * The widest value each watched name takes, in letters of the value's font: its slot keeps that
	 * width on every step and input, so the row never shifts as a value changes or goes unset.
	 */
	const SLOT: Record<string, number> = {
		title: 9,
		// A letter, or the three-glyph redaction it is on the developer's input.
		name: 3,
		rooms: 2,
		'room.name': 3,
		from: 7,
		point: 6,
		spot: 8,
		'table[spot.side, to]': 5,
		next: 6,
		'steps[room.door(to)]': 7,
		'steps[Spot.Door(room.outerBlock(to), to)]': 11
	};
</script>

{#snippet input(view: stage.ActorView)}<InputText {view} />{/snippet}
{#snippet ledger(view: stage.ActorView)}<Ledger {view} />{/snippet}
{#snippet plan(view: stage.ActorView)}<Plan {view} />{/snippet}
{#snippet result(view: stage.ActorView)}<Result {view} />{/snippet}

{#snippet value({ name, value, mine }: stage.WatchEntry)}
	<span class="slot" style:min-width={SLOT[name] ? `${SLOT[name]}ch` : null}>{@render shown({ name, value, mine })}</span>
{/snippet}

{#snippet shown({ name, value, mine }: stage.WatchEntry)}
	{#if value === undefined}
		<stage.WatchValue {value} {mine} />
	{:else if isHidden(value) || (mine && (PRIVATE.has(name) || value === null))}
		<Redact hidden width={3} />
	{:else if name === 'from' && typeof value === 'string'}
		<span class="text">{ARROWS[SIDES.indexOf(value as (typeof SIDES)[number])] ?? ''} {value}</span>
	{:else if name === 'spot' && Array.isArray(value)}
		<span class="text">{spot(value)}</span>
	{:else if (name === 'point' || name === 'next') && Array.isArray(value)}
		<span class="text">({value[0]}, {value[1]})</span>
	{:else if Array.isArray(value)}
		<span class="text">{row(value)}</span>
	{:else if value === null}
		<span class="text dim">null</span>
	{:else if typeof value === 'number'}
		<span class="text">{name.startsWith('level[') ? value : short(value)}</span>
	{:else}
		<span class="text">{String(value)}</span>
	{/if}
{/snippet}

<stage.StageReplay {link} year={2026} day={12} {script} renderers={{ input, ledger, plan, result }} {value} {pace} stacked />

<style>
	.slot {
		display: inline-flex;
		align-items: center;
	}
	.text {
		color: var(--text);
		white-space: nowrap;
	}
	.dim {
		color: var(--dim);
	}
</style>

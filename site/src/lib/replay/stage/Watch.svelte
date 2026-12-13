<script lang="ts" module>
	/** One watched variable as a day's `value` snippet gets it. */
	export interface WatchEntry {
		name: string;
		value: unknown;
		mine: boolean;
	}

	/** The longest a name stays at each fit level; longer names keep their start and an ellipsis. */
	export const NAME_MAX = [Infinity, 7, Infinity, 7, 5];
	/** The first fit level that folds away the entries marked `fold`. */
	export const FOLD_LEVEL = 2;

	/** A name shortened to at most `max` letters plus an ellipsis, so the watch keeps the code's words as far as they fit. */
	export function shorten(name: string, max: number): string {
		return name.length > max + 1 ? `${name.slice(0, max).trimEnd()}…` : name;
	}

	/** An entry's name as the row shows it at fit `level`: shortened, unless the script keeps it `full`. */
	export const nameAt = (entry: { name: string; full?: boolean }, level: number): string => (entry.full ? entry.name : shorten(entry.name, NAME_MAX[level]));

	/**
	 * The first fit level at or after `from` whose row fits `room` px: 0 shows every name in full, 1
	 * shortens long names, 2 folds the entries marked `fold` and shows the rest in full, 3 shortens
	 * those, 4 shortens them further. `need` gives a level's row width.
	 */
	export function fitLevel(room: number, need: (level: number) => number, from = 0): number {
		for (let level = from; level < NAME_MAX.length; level++) if (need(level) <= room) return level;
		return NAME_MAX.length - 1;
	}

	/**
	 * The last rule, when even the tightest level overflows (five names on a phone): how many entries
	 * stay, from the start, so they and a `+N` chip for the rest fit `room`. Each entry is `widths[i]`
	 * px wide with `gap` px between neighbours; the chip is `chip` px. Never under one, so the row
	 * always names something.
	 */
	export function fitCount(widths: readonly number[], room: number, gap: number, chip: number): number {
		const total = widths.reduce((s, w, i) => s + w + (i ? gap : 0), 0);
		if (total <= room) return widths.length;
		let used = 0;
		for (let k = 0; k < widths.length; k++) {
			used += widths[k] + (k ? gap : 0);
			if (used + gap + chip > room) return Math.max(1, k);
		}
		return widths.length;
	}
</script>

<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import WatchValue from './WatchValue.svelte';

	/**
	 * The watch: the code's important variables, under their names in the code, always in view, like a
	 * debugger's watch pane on a terminal. Numbers roll on odometer wheels; a day can draw values its own
	 * way (`value`, which may use `WatchValue` for the ones it leaves alone). On the developer's input a
	 * value the trace recorded as null was withheld there (an answer), and shows as hidden.
	 *
	 * It is always one row, so the stage above keeps its height. When the row does not fit, long names
	 * shorten (the full name stays in a tooltip), then entries the staging script marks `fold` fold
	 * away, then names shorten further; text is never cut by the edge. A variable that comes or goes
	 * fades first and then folds its room shut, and one that arrives waits for that, opens its room and
	 * then fades in, so leaving and arriving names never overlap. On a phone the names stand above their
	 * values.
	 */
	let {
		entries,
		value,
		mine = false,
		stacked = false
	}: {
		entries: readonly { name: string; value: unknown; fold?: boolean; full?: boolean }[];
		value?: Snippet<[WatchEntry]>;
		mine?: boolean;
		/** Each name over its value at every width, as on a phone: a row of long names holds more. */
		stacked?: boolean;
	} = $props();

	let row = $state<HTMLDListElement>();
	let ruler = $state<HTMLSpanElement>();
	let room = $state(0);
	/** Every entry's value as drawn in the hidden measuring row, so a name is fitted before it shows. */
	const values: Record<string, HTMLElement> = {};

	/** The fit level; it only rises while the same names stay, so the row never flickers between two fits. */
	let level = $state(0);
	/**
	 * The entries on screen. They change only once the fit for the new names is known, so an entry the
	 * fit folds away never shows for a moment (and never overflows the row) on its way out.
	 */
	let shown = $state<typeof entries>([]);
	/** How many entries the row keeps, and the names folded into the `+N` chip past them. */
	let count = $state(Infinity);
	let more = $state<string[]>([]);
	/** Measures the widest chip (`+00`) out of sight. */
	let chip = $state<HTMLSpanElement>();
	/** Until the first fit has shown its entries: a watch that just mounted (a new run) shows them at once. */
	let first = true;
	let fitted = { names: '', room: 0 };
	$effect(() => {
		const names = entries.map((e) => e.name).join('\n');
		void entries.map((e) => e.value);
		if (!row || !ruler || room <= 0) return;
		if (first) requestAnimationFrame(() => (first = false));
		const restart = names !== fitted.names || room > fitted.room;
		fitted = { names, room };
		const stacked = getComputedStyle(row).getPropertyValue('--stacked').trim() === '1';
		const letter = ruler.getBoundingClientRect().width / 10;
		const gap = stacked ? 18 : 22;
		const widthOf = (e: (typeof entries)[number], l: number) => {
			const name = nameAt(e, l).length * letter;
			const val = values[e.name]?.scrollWidth ?? 0;
			return stacked ? Math.max(name, val) : name + 2 * letter + 8 + val;
		};
		const poolOf = (l: number) => (l >= FOLD_LEVEL ? entries.filter((e) => !e.fold) : entries);
		const need = (l: number) => poolOf(l).reduce((sum, e, i) => sum + widthOf(e, l) + (i ? gap : 0), 0);
		const next = fitLevel(room, need, restart ? 0 : untrack(() => level));
		level = next;
		// When even the tightest level overflows, the entries past the edge fold into a `+N` chip, so no
		// name or value is ever cut; while the same names stay, the count only falls (no flicker).
		const pool = poolOf(next);
		let keep = fitCount(
			pool.map((e) => widthOf(e, next)),
			room,
			gap,
			chip?.getBoundingClientRect().width ?? 0
		);
		if (!restart) keep = Math.min(keep, untrack(() => count));
		count = keep;
		shown = pool.slice(0, keep);
		more = pool.slice(keep).map((e) => e.name);
	});

	/**
	 * Comes in or goes out in two beats: going, it fades and then folds its room shut; coming, it waits
	 * for that, opens its room and then fades in.
	 */
	function fold(node: HTMLElement, { delay = 0 }: { delay?: number } = {}) {
		const width = node.offsetWidth;
		const margin = parseFloat(getComputedStyle(node).marginRight) || 0;
		const still = prefersReducedMotion.current || first;
		return {
			delay: still ? 0 : delay,
			duration: still ? 0 : 340,
			css: (t: number) => {
				const open = Math.min(1, t * 2);
				const seen = Math.max(0, t * 2 - 1);
				return `overflow: hidden; max-width: ${open * width}px; margin-right: ${open * margin}px; opacity: ${seen}`;
			}
		};
	}
</script>

<dl class="watch" class:stacked aria-label="Variables" bind:this={row} bind:clientWidth={room}>
	<span class="ruler" aria-hidden="true" bind:this={ruler}>0000000000</span>
	<div class="measure" aria-hidden="true">
		{#each entries as entry (entry.name)}
			<dd bind:this={values[entry.name]}>
				{#if value}
					{@render value({ ...entry, mine })}
				{:else}
					<WatchValue value={entry.value} {mine} />
				{/if}
			</dd>
		{/each}
	</div>
	{#each shown as entry (entry.name)}
		<div class="var" in:fold={{ delay: 170 }} out:fold>
			<dt title={entry.name}>{nameAt(entry, level)}</dt>
			<dd>
				{#if value}
					{@render value({ ...entry, mine })}
				{:else}
					<WatchValue value={entry.value} {mine} />
				{/if}
			</dd>
		</div>
	{/each}
	<span class="chip ruler-chip" aria-hidden="true" bind:this={chip}>+00</span>
	{#if more.length}
		<span class="chip" title={more.join(', ')} aria-label="{more.length} more: {more.join(', ')}" in:fold={{ delay: 170 }} out:fold>+{more.length}</span>
	{/if}
</dl>

<style>
	.watch {
		--stacked: 0;
		position: relative;
		display: flex;
		flex-wrap: nowrap;
		align-items: center;
		margin: 0;
		height: 34px;
		min-width: 0;
		overflow: hidden;
	}
	/* Measures one letter of a name, so the fit is worked out without moving anything on screen. */
	.ruler {
		position: absolute;
		visibility: hidden;
		pointer-events: none;
		font-family: var(--mono);
		font-size: 12px;
		white-space: pre;
	}
	/* The entries past the row's edge, folded into one chip; its full list is in the tooltip. */
	.chip {
		flex: none;
		align-self: center;
		padding: 0 5px;
		border: 1px solid var(--dim);
		font-family: var(--pixel);
		font-size: 18px;
		line-height: 1.1;
		color: var(--cool-b);
		white-space: nowrap;
	}
	.ruler-chip {
		position: absolute;
		visibility: hidden;
		pointer-events: none;
	}
	/* The values drawn once more out of sight, one after another, each at its own width. */
	.measure {
		position: absolute;
		left: 0;
		top: 0;
		display: flex;
		align-items: flex-start;
		width: max-content;
		visibility: hidden;
		pointer-events: none;
	}
	.var {
		display: inline-flex;
		flex: none;
		white-space: nowrap;
		margin-right: 22px;
		align-items: center;
		gap: 8px;
	}
	dt {
		font-family: var(--mono);
		font-size: 12px;
		color: var(--cool-b);
		white-space: nowrap;
	}
	dt::after {
		content: ' =';
		color: var(--dim);
	}
	dd {
		margin: 0;
		display: inline-flex;
		align-items: center;
		font-family: var(--pixel);
		font-size: 22px;
		color: var(--text);
		min-width: 1ch;
	}
	/* On a phone each name stands above its value. */
	/* A day with long names stacks them over their values at every width (`stacked`), at the wide sizes. */
	.watch.stacked {
		--stacked: 1;
		height: 50px;
	}
	.stacked .var {
		flex-direction: column;
		align-items: flex-start;
		gap: 3px;
		margin-right: 18px;
	}
	.stacked dt::after {
		content: none;
	}
	@media (max-width: 560px) {
		.watch,
		.watch.stacked {
			--stacked: 1;
			height: 46px;
		}
		.ruler {
			font-size: 11px;
		}
		.var {
			flex-direction: column;
			align-items: flex-start;
			gap: 3px;
			margin-right: 18px;
		}
		dt {
			font-size: 11px;
		}
		dt::after {
			content: none;
		}
		dd {
			font-size: 18px;
		}
	}
</style>

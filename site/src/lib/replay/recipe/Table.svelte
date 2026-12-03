<script lang="ts">
	import type { ComponentProps, Snippet } from 'svelte';
	import Counter from '../meter/Counter.svelte';
	import Progress from '../meter/Progress.svelte';
	import TableSpace from '../space/Table.svelte';
	import type { Cell } from '../space/table';
	import type { Tone } from '../surface/ascii';
	import type { Hidden } from '../timeline/redact';
	import Scene from './Scene.svelte';

	/**
	 * A DP table filling cell by cell: the Table space (the current cell's sources light up, arrows are
	 * drawn from them, the value is typed in) with how many cells are filled and, given `total`, how far
	 * through it is. Thin by design: the motion is all in Table; `fillOrder` and `sources` give the order
	 * and the arrows.
	 */
	let {
		rows,
		cols,
		value,
		current = null,
		from = [],
		tone,
		rowLabels,
		colLabels,
		filled,
		total,
		label,
		tableProps,
		counterProps,
		meters
	}: {
		rows: number;
		cols: number;
		value: (row: number, col: number) => string | number | Hidden | undefined;
		current?: Cell | null;
		from?: readonly Cell[];
		tone?: (row: number, col: number) => Tone | undefined;
		rowLabels?: readonly string[];
		colLabels?: readonly string[];
		/** Cells computed so far. */
		filled: number;
		total?: number;
		label: string;
		tableProps?: Partial<ComponentProps<typeof TableSpace>>;
		counterProps?: Partial<ComponentProps<typeof Counter>>;
		meters?: Snippet<[{ filled: number; total: number | undefined }]>;
	} = $props();
</script>

{#snippet readout()}
	{#if meters}{@render meters({ filled, total })}{:else}
		<Counter label="filled" value={filled} digits={String(total ?? 99).length} {...counterProps} />
		{#if total}<Progress value={filled / total} blocks={Math.min(16, total)} />{/if}
	{/if}
{/snippet}

<Scene meters={readout}>
	<TableSpace {rows} {cols} {value} {current} {from} {tone} {rowLabels} {colLabels} {label} {...tableProps} />
</Scene>

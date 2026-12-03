<script lang="ts">
	import Table from './Table.svelte';
	import { fillOrder, sources } from './table';
	import { Beat } from './structural-demo.svelte';

	// The longest common subsequence of two short words, filled row by row.
	const a = 'GIFT';
	const b = 'SLEIGH';
	const size = { rows: a.length + 1, cols: b.length + 1 };
	const grid: number[][] = Array.from({ length: size.rows }, () => new Array(size.cols).fill(0));
	const order = fillOrder(size, 'rows').filter((c) => c.row > 0 && c.col > 0);
	const steps = order.map((cell) => {
		const match = a[cell.row - 1] === b[cell.col - 1];
		grid[cell.row][cell.col] = match ? grid[cell.row - 1][cell.col - 1] + 1 : Math.max(grid[cell.row - 1][cell.col], grid[cell.row][cell.col - 1]);
		const from = match ? sources(cell, [[-1, -1]], size) : sources(cell, [[-1, 0], [0, -1]], size);
		return { cell, from, match };
	});
	const beat = new Beat(steps.length + 3, 650);
	const at = $derived(Math.min(beat.i, steps.length - 1));
	const filled = $derived(new Set(order.slice(0, at + 1).map((c) => `${c.row},${c.col}`)));
</script>

<Table
	label="a longest common subsequence table filling"
	rows={size.rows}
	cols={size.cols}
	value={(r, c) => (r === 0 || c === 0 || filled.has(`${r},${c}`) ? grid[r][c] : undefined)}
	current={steps[at].cell}
	from={steps[at].from}
	tone={(r, c) => (r > 0 && c > 0 && a[r - 1] === b[c - 1] ? 'ice' : undefined)}
	rowLabels={['', ...a]}
	colLabels={['', ...b]}
/>

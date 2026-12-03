<script lang="ts">
	import { Clock } from '../mark/clock.svelte';
	import { crt, loop } from '../mark/demo';
	import { fillOrder, sources } from '../space/table';
	import Table from './Table.svelte';

	// A made up count: the ways to walk right and down across a yard with two blocked squares, filled one
	// anti-diagonal at a time; each square adds the ways from above and from the left.
	const size = { rows: 5, cols: 6 };
	const blocked = new Set(['1,2', '3,1']);
	const ways: number[][] = Array.from({ length: size.rows }, () => new Array(size.cols).fill(0));
	const order = fillOrder(size, 'diagonals');
	const steps = order.map((cell) => {
		const key = `${cell.row},${cell.col}`;
		const from = blocked.has(key) || (cell.row === 0 && cell.col === 0) ? [] : sources(cell, [[-1, 0], [0, -1]], size);
		ways[cell.row][cell.col] = blocked.has(key) ? 0 : from.length ? from.reduce((n, c) => n + ways[c.row][c.col], 0) : 1;
		return { cell, from };
	});

	const STEP = 700;
	const PERIOD = STEP * steps.length + 2000;
	const clock = new Clock({ still: PERIOD - 900 });
	const t = $derived(loop(clock.now, PERIOD).t);
	const at = $derived(Math.min(steps.length - 1, Math.floor(t / STEP)));
	const done = $derived(new Set(order.slice(0, at + 1).map((c) => `${c.row},${c.col}`)));
</script>

<div class="tube" style={crt(t, PERIOD)}>
	<Table
		label="the ways across a yard, counted square by square"
		rows={size.rows}
		cols={size.cols}
		value={(r, c) => (done.has(`${r},${c}`) ? (blocked.has(`${r},${c}`) ? '#' : ways[r][c]) : undefined)}
		current={steps[at].cell}
		from={steps[at].from}
		tone={(r, c) => (blocked.has(`${r},${c}`) ? 'dim' : undefined)}
		filled={at + 1}
		total={steps.length}
	/>
</div>

<style>
	.tube {
		width: 100%;
	}
</style>

<script lang="ts">
	import Ring from './Ring.svelte';
	import { Beat } from './structural-demo.svelte';

	// A safe dial of 100: turn left or right by an amount; the replay counts landings on 0.
	const turns = [-68, -30, 48, -5, 60, -55, -1, -99, 14, -82];
	const dial = [50];
	for (const by of turns) dial.push(dial[dial.length - 1] + by);
	const spin = new Beat(dial.length, 1100);

	// A circular list mixing: each number moves by its own value.
	const start = [1, 2, -3, 3, -2, 0, 4];
	const mixes = [start.map((value, id) => ({ value, id }))];
	for (const id of start.keys()) {
		const list = mixes[mixes.length - 1].slice();
		const from = list.findIndex((x) => x.id === id);
		const [item] = list.splice(from, 1);
		const to = (((from + item.value) % list.length) + list.length) % list.length;
		list.splice(to === 0 && item.value !== 0 ? list.length : to, 0, item);
		mixes.push(list);
	}
	const mixing = new Beat(mixes.length + 2, 1100);
</script>

<div class="pair">
	<Ring label="a dial turning" size={100} pointer={dial[spin.i]} turn="exact" tickTone={(p) => (p === 0 ? 'warm' : undefined)} />
	<Ring
		label="a circular list mixing"
		size={7}
		items={mixes[Math.min(mixing.i, mixes.length - 1)]}
		keyOf={(x) => x.id}
		text={(x) => String(x.value)}
		tone={(x) => (x.value < 0 ? 'ice' : 'cool')}
		ticks={false}
	/>
</div>

<style>
	.pair {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 12px;
	}
</style>

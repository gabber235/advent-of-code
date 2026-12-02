<script lang="ts">
	import Machine from './Machine.svelte';
	import { Beat } from './structural-demo.svelte';

	// A tiny CPU drawing a sprite on a 40 by 6 screen: addx moves the sprite, every cycle draws a pixel.
	const program = ['noop', 'addx 3', 'addx -5', 'noop', 'addx 8', 'addx -1', 'noop', 'jnz 0'];
	type State = { x: number; cycle: number; pc: number; pixels: boolean[] };
	const states: State[] = [];
	let s: State = { x: 1, cycle: 0, pc: 0, pixels: new Array(240).fill(false) };
	const draw = (st: State) => {
		const col = st.cycle % 40;
		st.pixels[st.cycle % 240] = Math.abs(col - st.x) <= 1;
		st.cycle++;
	};
	for (let n = 0; n < 40; n++) {
		const next: State = { ...s, pixels: s.pixels.slice() };
		const op = program[s.pc];
		draw(next);
		if (op.startsWith('addx')) {
			draw(next);
			next.x += Number(op.split(' ')[1]);
		}
		next.pc = op.startsWith('jnz') ? 0 : s.pc + 1;
		states.push(next);
		s = next;
	}
	const beat = new Beat(states.length, 650);
	const now = $derived(states[beat.i]);
</script>

<Machine
	label="a tiny CPU drawing to its screen"
	{program}
	pc={now.pc}
	registers={{ x: now.x, cycle: now.cycle }}
	screen={{ cols: 40, rows: 6, lit: (x, y) => now.pixels[y * 40 + x], beam: { x: now.cycle % 40, y: Math.floor((now.cycle % 240) / 40) } }}
	memory={{ cells: Array.from({ length: 16 }, (_, i) => (i === now.pc ? 1 : 0)), cursor: now.pc }}
	output={'#'.repeat(Math.floor(now.cycle / 12))}
	lines={6}
/>

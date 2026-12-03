<script lang="ts">
	import { Clock } from '../mark/clock.svelte';
	import { crt, loop } from '../mark/demo';
	import Machine from './Machine.svelte';

	// A made up little program: count `a` down from 5, add each value to `b`, and write every running sum
	// to memory and the output, jumping back until `a` is zero.
	const program = ['set a 5', 'set b 0', 'add b a', 'out b', 'dec a', 'jnz a 2', 'halt'];
	type State = { a: number; b: number; pc: number; mem: (number | null)[]; out: number[] };
	const states: State[] = [{ a: 0, b: 0, pc: 0, mem: new Array(8).fill(null), out: [] }];
	for (let s = states[0]; program[s.pc] !== 'halt'; states.push(s)) {
		const [op, r, v] = program[s.pc].split(' ');
		const n: State = { ...s, mem: s.mem.slice(), out: s.out.slice(), pc: s.pc + 1 };
		if (op === 'set') n[r as 'a' | 'b'] = Number(v);
		if (op === 'add') n.b += n.a;
		if (op === 'dec') n.a -= 1;
		if (op === 'out') (n.mem[n.out.length] = n.b), n.out.push(n.b);
		if (op === 'jnz' && n.a !== 0) n.pc = Number(v);
		s = n;
	}
	const STEP = 650;
	const PERIOD = STEP * states.length + 1800;
	const clock = new Clock({ still: PERIOD - 900 });

	const t = $derived(loop(clock.now, PERIOD).t);
	const i = $derived(Math.min(states.length - 1, Math.floor(t / STEP)));
	const now = $derived(states[i]);
</script>

<div class="tube" style={crt(t, PERIOD)}>
	<Machine
		label="a little program counting down and summing"
		{program}
		pc={now.pc}
		registers={{ a: now.a, b: now.b }}
		memory={{ cells: now.mem, cursor: Math.max(0, now.out.length - 1) }}
		output={now.out.join(' ')}
		steps={i}
		machineProps={{ lines: 7 }}
	/>
</div>

<style>
	.tube {
		width: 100%;
	}
</style>

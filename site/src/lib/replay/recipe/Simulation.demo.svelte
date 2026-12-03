<script lang="ts">
	import { Clock } from '../mark/clock.svelte';
	import { crt } from '../mark/demo';
	import type { Pos } from '../space/space';
	import Simulation, { type SimAgent } from './Simulation.svelte';

	// Three made up robots on patrol: each walks straight and turns right at a wall, leaving the floor it
	// crossed lit. A tick is one step for every robot.
	const W = 20;
	const H = 11;
	const TICKS = 64;
	const TICK = 420;
	const walls: Pos[] = [];
	for (let x = 4; x < 9; x++) walls.push({ x, y: 3 });
	for (let y = 5; y < 10; y++) walls.push({ x: 13, y });
	for (let x = 15; x < 19; x++) walls.push({ x, y: 2 });
	const blocked = (p: Pos) => p.x < 0 || p.y < 0 || p.x >= W || p.y >= H || walls.some((w) => w.x === p.x && w.y === p.y);

	type Bot = { x: number; y: number; dx: number; dy: number };
	const right = (b: Bot): Bot => ({ ...b, dx: -b.dy, dy: b.dx });
	function step(b: Bot): Bot {
		for (let turn = 0, c = b; turn < 4; turn++, c = right(c)) {
			const next = { x: c.x + c.dx, y: c.y + c.dy };
			if (!blocked(next)) return { ...c, ...next };
		}
		return b;
	}
	const ticks: Bot[][] = [
		[
			{ x: 1, y: 1, dx: 1, dy: 0 },
			{ x: 10, y: 8, dx: 0, dy: -1 },
			{ x: 17, y: 6, dx: -1, dy: 0 }
		]
	];
	for (let i = 1; i <= TICKS; i++) ticks.push(ticks[i - 1].map(step));
	const tones = ['warm', 'ice', 'hot'] as const;

	const PERIOD = TICK * TICKS;
	const clock = new Clock({ still: TICK * 12 });
	const tick = $derived(1 + (Math.floor(clock.now / TICK) % TICKS));
	const t = $derived((clock.now % TICK) / TICK);
	const agents: SimAgent[] = $derived(
		ticks[tick].map((b, i) => ({
			key: i,
			from: ticks[tick - 1][i],
			to: b,
			trail: ticks.slice(Math.max(0, tick - 6), tick).map((s) => s[i]),
			tone: tones[i]
		}))
	);
	const cells = $derived.by(() => {
		const seen = new Map<string, Pos & { ink: 'dim' }>();
		for (const s of ticks.slice(0, tick)) for (const b of s) seen.set(`${b.x},${b.y}`, { x: b.x, y: b.y, ink: 'dim' });
		return [...seen.values()];
	});
</script>

<div class="tube" style={crt(clock.now % PERIOD, PERIOD)}>
	<Simulation label="robots on patrol, turning at walls" cols={W} rows={H} {walls} {cells} {agents} {t} {tick} />
</div>

<style>
	.tube {
		width: 100%;
	}
</style>

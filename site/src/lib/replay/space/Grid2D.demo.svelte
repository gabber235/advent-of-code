<script lang="ts">
	import Agent from '../mark/Agent.svelte';
	import { Clock } from '../mark/clock.svelte';
	import { easeOut } from '../motion/motion';
	import Grid2D from './Grid2D.svelte';
	import type { Camera } from './grid';

	// A 150 by 150 map repainted every frame: tide water creeping over a terrain while a walker crosses
	// it; the camera leans in and dollies after the walker, then pulls back out.
	const N = 150;
	const PERIOD = 12000;
	const clock = new Clock({ still: 3000 });

	const height = new Float32Array(N * N);
	for (let y = 0; y < N; y++)
		for (let x = 0; x < N; x++)
			height[y * N + x] = Math.sin(x / 9) * Math.cos(y / 11) + 0.5 * Math.sin((x + y) / 5.3) + 0.3 * Math.cos((x - 2 * y) / 7.1);
	const values = new Uint8Array(N * N);
	const palette = [undefined, '--line', '--dim', '--cool-a', '--cool-mid'];

	// The walker's route: a lap round a rounded square, one cell per step.
	const route: { x: number; y: number }[] = [];
	for (let i = 0; i < 400; i++) {
		const a = (i / 400) * Math.PI * 2;
		route.push({ x: Math.round(75 + 52 * Math.cos(a)), y: Math.round(75 + 40 * Math.sin(a) + 8 * Math.sin(3 * a)) });
	}
	const STEP = PERIOD / route.length;

	const now = $derived(clock.now % PERIOD);
	// STEP is fractional, so the floor can land on route.length just before the period wraps.
	const index = $derived(Math.floor(now / STEP) % route.length);
	const from = $derived(route[index]);
	const to = $derived(route[(index + 1) % route.length]);
	const t = $derived((now % STEP) / STEP);
	const trail = $derived(route.slice(Math.max(0, index - 24), index + 1));

	// Lean in over the first sixth, hold close, pull out over the last sixth.
	const zoom = $derived.by(() => {
		const f = now / PERIOD;
		if (f < 0.15) return 1 + 2.5 * easeOut(f / 0.15);
		if (f > 0.82) return 1 + 2.5 * (1 - easeOut((f - 0.82) / 0.18));
		return 3.5;
	});

	// The camera trails the walker like a dolly: it aims at where the walker was a moment ago, averaged
	// over a short window, so it starts and stops softly. A pure function of time, so frames can be stepped.
	const at = (ms: number) => {
		const m = ((ms % PERIOD) + PERIOD) % PERIOD;
		const i = Math.floor(m / STEP) % route.length;
		const a = route[i];
		const b = route[(i + 1) % route.length];
		const f = (m % STEP) / STEP;
		return { x: a.x + (b.x - a.x) * f + 0.5, y: a.y + (b.y - a.y) * f + 0.5 };
	};
	const camera: Camera = $derived.by(() => {
		let x = 0;
		let y = 0;
		for (let k = 0; k < 8; k++) {
			const p = at(clock.now - 150 - k * 60);
			x += p.x / 8;
			y += p.y / 8;
		}
		return { x, y, zoom };
	});

	function paint(p: { grid: (v: ArrayLike<number>, pal: readonly (string | undefined)[]) => void }) {
		const tide = 0.2 * Math.sin((now / PERIOD) * Math.PI * 4) - 0.1;
		for (let i = 0; i < values.length; i++) {
			const h = height[i];
			values[i] = h < tide ? 2 : h < tide + 0.12 ? 3 : h > 1.1 ? 4 : 1;
		}
		p.grid(values, palette);
	}
</script>

<Grid2D cols={N} rows={N} {paint} {camera} label="A 150 by 150 map with a walker">
	<Agent {from} {to} {t} {trail} trailLength={24} mode="step" tone="warm" size={1.6} />
</Grid2D>

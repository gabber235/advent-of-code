<script module lang="ts">
	import type { Tone } from './ascii';
	import type { AsciiFrame, Beat } from './beat';

	// A cabin in falling snow with smoke curling from the chimney. Every motion repeats a whole number
	// of times per period, so the loop has no seam.
	const cols = 40;
	const rows = 12;
	const PERIOD = 6000;
	const CABIN = ['     ||    ', '   /----\\  ', '  /      \\ ', ' /________\\', '  | [] |  |', '  |    |__|'];
	const CX = 15;
	const CY = rows - CABIN.length - 1;
	const FLAKES = Array.from({ length: 22 }, (_, i) => ({ x: (i * 17 + 5) % cols, y: (i * 7) % rows, laps: 1 + (i % 2) }));
	const SMOKE = '~°o.';

	function frame(t: number): AsciiFrame {
		const grid = Array.from({ length: rows }, () => [...' '.repeat(cols)]);
		const tones: (Tone | undefined)[][] = Array.from({ length: rows }, () => []);
		const put = (x: number, y: number, ch: string, tone: Tone) => {
			if (y < 0 || y >= rows || x < 0 || x >= cols || ch === ' ') return;
			grid[y][x] = ch;
			tones[y][x] = tone;
		};
		const u = t / PERIOD;
		for (const f of FLAKES) {
			const y = Math.floor(f.y + u * rows * f.laps) % rows;
			const x = (f.x + Math.round(Math.sin((u * f.laps + f.y / rows) * Math.PI * 2) * 1.2) + cols) % cols;
			put(x, y, f.laps > 1 ? '*' : '.', f.laps > 1 ? 'ice' : 'dim');
		}
		// Three puffs a loop, each rising four rows and fading through the smoke glyphs.
		for (let p = 0; p < 3; p++) {
			const k = (u * 3 + p / 3) % 1;
			const rise = Math.floor(k * 4);
			put(CX + 5 + Math.round(Math.sin(k * Math.PI) * 2), CY - 1 - rise, SMOKE[rise], 'dim');
		}
		CABIN.forEach((line, y) => [...line].forEach((ch, x) => put(CX + x, CY + y, ch, ch === '[' || ch === ']' ? 'warm' : 'line')));
		grid[rows - 1] = [...'_'.repeat(cols)];
		tones[rows - 1] = Array(cols).fill('line');
		return { lines: grid.map((r) => r.join('')), tones };
	}

	const demo: Beat = { cols, rows, PERIOD, STILL: 1200, frame };
</script>

<script lang="ts">
	import AsciiBeat from './AsciiBeat.svelte';
</script>

<AsciiBeat beat={demo} label="A cabin in falling snow" />

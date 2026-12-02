<script lang="ts">
	import NumberLine from './NumberLine.svelte';
	import { mergeSpans, shiftSpan, splitSpan, type LineSpan } from './numberLine';
	import { Beat } from './structural-demo.svelte';

	// Seed ranges pushed through a map: cut at the map's edges, shifted, then merged.
	const seeds: LineSpan[] = [
		{ from: 79, to: 93, key: 'a', tone: 'cool' },
		{ from: 55, to: 68, key: 'b', tone: 'ice' }
	];
	const rule = { from: 50, to: 98, by: 2 };
	const map: LineSpan = { from: rule.from, to: rule.to, key: 'map', lane: 1, tone: 'dim', label: 'map' };
	const cut = [...splitSpan(seeds[0], 90), seeds[1]];
	const shifted = cut.map((s) => (s.from >= rule.from && s.to <= 90 ? shiftSpan(s, rule.by) : s));
	const moved = shifted.map((s) => (s.key === 'a.1' ? shiftSpan(s, -20) : s));
	const merged = mergeSpans(moved);
	const states: LineSpan[][] = [seeds, [...seeds, map], [...cut, map], [...shifted, map], [...moved, map], merged, []];
	const step = new Beat(states.length, 1300);

	// Huge ranges on a log axis.
	const huge: LineSpan[][] = [
		[{ from: 3e3, to: 4e7, key: 'x', tone: 'warm' }],
		[{ from: 3e3, to: 4e7, key: 'x', tone: 'warm' }, { from: 5e10, to: 2e14, key: 'y', tone: 'mid', lane: 1 }],
		[{ from: 2e9, to: 7e12, key: 'x', tone: 'warm' }, { from: 5e10, to: 2e14, key: 'y', tone: 'mid', lane: 1 }],
		[{ from: 2e9, to: 2e14, key: 'x', tone: 'warm' }]
	];
	const big = new Beat(huge.length, 1500);
</script>

<NumberLine label="seed ranges cut, shifted and merged" domain={[40, 100]} spans={states[step.i]} lanes={2} />
<NumberLine label="huge ranges on a log axis" domain={[0, 1e15]} scale="log" spans={huge[big.i]} ticks={4} lanes={2} />

<script lang="ts">
	import { Clock } from '../mark/clock.svelte';
	import { crt, loop } from '../mark/demo';
	import { mergeSpans, shiftSpan, splitSpan, type LineSpan } from '../space/numberLine';
	import Ranges from './Ranges.svelte';

	// Two made up ranges pushed through a rule that moves everything inside it up by 22: cut at the
	// rule's edges, the inside parts shifted, the rule lifted, and what touches welded.
	const start: LineSpan[] = [
		{ from: 10, to: 34, key: 'a', tone: 'cool' },
		{ from: 50, to: 72, key: 'b', tone: 'ice' }
	];
	const rule: LineSpan = { from: 22, to: 60, key: 'rule', label: '+22' };
	const inside = (s: LineSpan) => s.from >= rule.from && s.to <= rule.to;
	const cut = start.flatMap((s) => splitSpan(s, s.key === 'a' ? rule.from : rule.to));
	const moved = cut.map((s) => (inside(s) ? shiftSpan(s, 22) : s));
	const steps: { ranges: LineSpan[]; rules: LineSpan[] }[] = [
		{ ranges: start, rules: [] },
		{ ranges: start, rules: [rule] },
		{ ranges: cut, rules: [rule] },
		{ ranges: moved, rules: [rule] },
		{ ranges: moved, rules: [] },
		{ ranges: mergeSpans(moved), rules: [] }
	];

	const STEP = 1300;
	const PERIOD = STEP * steps.length + 900;
	const clock = new Clock({ still: STEP * 3 + 100 });
	const t = $derived(loop(clock.now, PERIOD).t);
	const at = $derived(steps[Math.min(steps.length - 1, Math.floor(t / STEP))]);
</script>

<div class="tube" style={crt(t, PERIOD)}>
	<Ranges label="ranges cut, shifted and welded by a rule" domain={[0, 90]} ranges={at.ranges} rules={at.rules} lanes={1} ruleLanes={1} />
</div>

<style>
	.tube {
		width: 100%;
	}
</style>

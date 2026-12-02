<script lang="ts">
	import Tape from './Tape.svelte';
	import { Beat } from './structural-demo.svelte';

	// A disk: files as runs of blocks, compacted by moving the last block into the first gap.
	type Block = { file: number; n: number };
	const disk: (Block | null)[] = [];
	[2, 3, 1, 3, 2, 4].forEach((size, file) => {
		for (let n = 0; n < size; n++) disk.push({ file, n });
		for (let gap = 0; gap < (file % 3) + 1; gap++) disk.push(null);
	});
	const states = [disk.slice()];
	for (let s = disk.slice(); ; ) {
		const gap = s.indexOf(null);
		let last = s.length - 1;
		while (last >= 0 && s[last] === null) last--;
		if (gap < 0 || gap > last) break;
		s = s.slice();
		[s[gap], s[last]] = [s[last], null];
		states.push(s);
	}
	const compact = new Beat(states.length + 3, 900);

	// A stream read through a window of four, looking for four different letters.
	const stream = 'mjqjpqmgbljsphdztnvjfqwrcgsmlb'.split('');
	const scan = new Beat(stream.length - 3, 700);
</script>

<Tape
	label="disk blocks compacting"
	cells={states[Math.min(compact.i, states.length - 1)]}
	keyOf={(b) => `${b.file}.${b.n}`}
	text={(b) => String(b.file)}
	tone={(b) => (['cool', 'mid', 'ice', 'warm', 'cool', 'mid'] as const)[b.file]}
	numbers={false}
/>
<Tape
	label="a window of four sliding along a stream"
	cells={stream}
	cell={24}
	window={{ from: scan.i, to: scan.i + 4 }}
	cursor={scan.i + 3}
	tone={(_, i) => (i >= scan.i && i < scan.i + 4 ? 'ice' : 'dim')}
/>

<script lang="ts">
	import Buckets from './Buckets.svelte';
	import { bucketOf, type BucketItem } from './buckets';
	import { Beat } from './structural-demo.svelte';

	// Lenses put in, replaced and taken out of boxes picked by a hash of their label.
	const ops = ['rn=1', 'cm=2', 'qp=3', 'cm-', 'pc=4', 'ot=9', 'ab=5', 'pc-', 'pc=6', 'ot=7', 'qp-'];
	const states: BucketItem[][][] = [Array.from({ length: 4 }, () => [])];
	for (const op of ops) {
		const boxes = states[states.length - 1].map((b) => b.slice());
		const [name, focal] = op.split(/[=-]/);
		const box = boxes[bucketOf(name, 4)];
		const at = box.findIndex((l) => l.key === name);
		if (op.includes('-')) {
			if (at >= 0) box.splice(at, 1);
		} else if (at >= 0) box[at] = { ...box[at], text: `${name} ${focal}`, tone: 'warm' };
		else box.push({ key: name, text: `${name} ${focal}` });
		states.push(boxes);
	}
	const beat = new Beat(states.length + 2, 1000);
</script>

<Buckets label="lenses in hashed boxes" buckets={states[Math.min(beat.i, states.length - 1)]} chip={52} />

import { afterEach, describe, expect, it } from 'vitest';
import { frozen } from '../mark/clock.svelte';
import { Beat } from './structural-demo.svelte';

describe('Beat', () => {
	afterEach(() => {
		frozen.time = null;
	});

	it('follows the frozen time, so a frozen picture shows the beat a playing one does', () => {
		const cleanup = $effect.root(() => {
			const beat = new Beat(4, 100);
			frozen.time = 0;
			expect(beat.i).toBe(0);
			frozen.time = 250;
			expect(beat.i).toBe(2);
			frozen.time = 430;
			expect(beat.i).toBe(0);
		});
		cleanup();
	});
});

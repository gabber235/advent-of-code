import { describe, expect, it } from 'vitest';
import { Reel } from './capture.ts';

/** Feeds a reel and returns which frames it kept and dropped. */
function run(feed: (reel: Reel) => void) {
	const kept: number[] = [];
	const dropped: number[] = [];
	const reel = new Reel((i, keep) => (keep ? kept : dropped).push(i));
	feed(reel);
	return { kept, dropped, reel };
}

describe('Reel', () => {
	it('keeps the frame each picture shows and the first, drops the rest once no probe can need them', () => {
		const { kept, dropped } = run((reel) => {
			for (const at of [0, 16, 33, 50, 66, 83]) reel.frame(at);
			reel.probe(20, false);
			reel.probe(40, true);
			reel.probe(70, false);
			reel.probe(90, true);
		});
		// The picture at 40 shows the frame of 33 (painted at or before it); the one at 90 waits for the
		// next frame before the reel knows 83 is the last one before it.
		expect(kept).toEqual([0, 2]);
		expect(dropped).toEqual([1, 3, 4]);
	});

	it('decides on a frame only once the next frame is older than the latest probe', () => {
		const { kept, dropped, reel } = run((reel) => {
			reel.frame(0);
			reel.frame(16);
			reel.probe(10, true);
		});
		expect(kept).toEqual([]);
		expect(dropped).toEqual([]);
		expect(reel.frames.map((f) => f.keep)).toEqual([null, null]);
		reel.probe(20, false);
		expect(kept).toEqual([0]);
		expect(reel.frames[1].keep).toBeNull();
	});

	it('keeps a frame that probes announced before it arrived landed on', () => {
		const { kept } = run((reel) => {
			reel.probe(5, false);
			reel.probe(25, true);
			reel.frame(0);
			reel.frame(10);
			reel.frame(30);
			reel.probe(40, false);
		});
		expect(kept).toEqual([0, 1]);
	});
});

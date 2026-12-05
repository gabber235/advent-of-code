import { describe, expect, it } from 'vitest';
import { Beats } from './beats';

describe('Beats', () => {
	it('lays beats end to end, so the loop length and the still come from them', () => {
		const loop = new Beats<{ kind: string }>();
		expect(loop.push(100, { kind: 'rise' })).toBe(0);
		expect(loop.hold(300, { kind: 'rest' })).toBe(100);
		loop.push(200, { kind: 'fall' });
		expect(loop.length).toBe(600);
		expect(loop.held).toBe(250);
	});

	it('finds the beat under way, and the last one past the end', () => {
		const loop = new Beats<{ kind: string }>();
		loop.push(100, { kind: 'rise' });
		loop.push(200, { kind: 'fall' });
		expect(loop.beatAt(50)).toMatchObject({ beat: { kind: 'rise' }, u: 50 });
		expect(loop.beatAt(100)).toMatchObject({ beat: { kind: 'fall', start: 100, dur: 200 }, u: 0 });
		expect(loop.beatAt(400)).toMatchObject({ beat: { kind: 'fall' }, u: 300 });
	});
});

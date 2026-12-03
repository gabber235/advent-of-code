import { describe, expect, it } from 'vitest';
import { beatTime, fitFrame, frameTone } from './replay/surface/beat';
import { storyFrom } from './story';

const beat = (name: string) => ({ cols: 4, rows: 2, PERIOD: 1000, STILL: 400, frame: () => ({ lines: [name] }) });

describe('storyFrom', () => {
	it('lists one year’s beats, oldest day first', () => {
		const story = storyFrom({
			'/src/extras/2026/story/10.ts': beat('ten'),
			'/src/extras/2026/story/2.ts': beat('two'),
			'/src/extras/2025/story/1.ts': beat('old')
		});
		expect(story(2026).map((b) => [b.day, b.beat.frame(0).lines[0]])).toEqual([
			[2, 'two'],
			[10, 'ten']
		]);
	});

	it('ignores files that are not a day’s beat', () => {
		expect(storyFrom({ '/src/extras/2026/story/helpers.ts': beat('x') })(2026)).toEqual([]);
	});
});

describe('beatTime', () => {
	it('loops the clock over the period', () => {
		expect(beatTime(beat('a'), 2300, true)).toBe(300);
	});

	it('holds the still when not moving', () => {
		expect(beatTime(beat('a'), 2300, false)).toBe(400);
	});
});

describe('fitFrame', () => {
	it('pads and cuts to the grid', () => {
		expect(fitFrame({ lines: ['ab', 'abcdef', 'x'] }, 4, 2)).toEqual(['ab  ', 'abcd']);
	});
});

describe('frameTone', () => {
	it('reads tones by cell and is empty without them', () => {
		expect(frameTone({ lines: [] })).toBeUndefined();
		const tone = frameTone({ lines: ['ab'], tones: [[undefined, 'warm']] })!;
		expect([tone(0, 0, 'a'), tone(1, 0, 'b'), tone(0, 3, 'c')]).toEqual([undefined, 'warm', undefined]);
	});
});

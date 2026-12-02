import { describe, expect, it } from 'vitest';
import { CodeLink, firstStepByLine } from './codeLink.svelte';

const steps = [3, 5, 3, 8, 5, 9].map((line) => ({ line, data: {} }));

describe('firstStepByLine', () => {
	it('maps each line to the first step on it', () => {
		expect([...firstStepByLine(steps)]).toEqual([
			[3, 0],
			[5, 1],
			[8, 3],
			[9, 5]
		]);
	});
});

describe('CodeLink', () => {
	function linked(options: { extra?: (index: number) => number[] } = {}) {
		const link = new CodeLink();
		const seeks: number[] = [];
		link.attach({ version: 2, steps, seek: (i) => seeks.push(i), ...options });
		link.shown = 2;
		return { link, seeks };
	}

	it('lights the line of the current step', () => {
		const { link } = linked();
		link.show(3);
		expect(link.lit).toEqual([8]);
	});

	it('can light several lines at once, the step line first', () => {
		const { link } = linked({ extra: (i) => (i === 4 ? [2, 5] : []) });
		link.show(4);
		expect(link.lit).toEqual([5, 2]);
	});

	it('knows which lines can be clicked', () => {
		const { link } = linked();
		expect([...link.lines].sort((a, b) => a - b)).toEqual([3, 5, 8, 9]);
	});

	it('seeks to the first step on a clicked line', () => {
		const { link, seeks } = linked();
		expect(link.pick(5)).toBe(true);
		expect(seeks).toEqual([1]);
	});

	it('ignores a click on a line without steps', () => {
		const { link, seeks } = linked();
		expect(link.pick(4)).toBe(false);
		expect(seeks).toEqual([]);
	});

	it('is only live while the code panel shows the traced version', () => {
		const { link, seeks } = linked();
		link.shown = 1;
		expect(link.live).toBe(false);
		expect(link.lit).toEqual([]);
		expect(link.pick(5)).toBe(false);
		expect(seeks).toEqual([]);
	});

	it('asks the page to show the traced version', () => {
		const { link } = linked();
		const shown: number[] = [];
		link.onShow = (v) => shown.push(v);
		link.shown = 1;
		link.follow();
		expect(shown).toEqual([2]);
	});

	it('goes dark once detached', () => {
		const link = new CodeLink();
		const detach = link.attach({ version: 2, steps, seek: () => {} });
		link.shown = 2;
		link.show(0);
		detach();
		expect(link.live).toBe(false);
		expect(link.lit).toEqual([]);
		expect(link.lines.size).toBe(0);
	});
});

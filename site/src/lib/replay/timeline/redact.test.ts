import { describe, expect, it } from 'vitest';
import { GLYPHS, hide, isHidden, scramble } from './redact';

describe('hide', () => {
	it('shows a value on an example', () => {
		expect(hide(42, false)).toBe(42);
		expect(hide('#..#', false)).toBe('#..#');
	});

	it('hides a value on the developer input, keeping no trace of it', () => {
		const hidden = hide(123456789, true);
		expect(isHidden(hidden)).toBe(true);
		expect(JSON.stringify(hidden)).not.toContain('123456789');
	});

	it('gives the hidden block a width that does not follow the value', () => {
		const a = hide(7, true);
		const b = hide(123456789012, true);
		expect(isHidden(a) && isHidden(b) && a.width === b.width).toBe(true);
		const wide = hide('x', true, 20);
		expect(isHidden(wide) && wide.width).toBe(20);
	});

	it('tells plain values from hidden ones', () => {
		expect(isHidden(0)).toBe(false);
		expect(isHidden(null)).toBe(false);
		expect(isHidden({ width: 3 })).toBe(false);
	});
});

describe('scramble', () => {
	it('fills the width with glyphs from its set', () => {
		const s = scramble(12, 3, 0);
		expect([...s]).toHaveLength(12);
		expect([...s].every((c) => GLYPHS.includes(c))).toBe(true);
	});

	it('is the same for the same seed and frame', () => {
		expect(scramble(10, 5, 7)).toBe(scramble(10, 5, 7));
	});

	it('changes from frame to frame and from block to block', () => {
		expect(scramble(10, 5, 7)).not.toBe(scramble(10, 5, 8));
		expect(scramble(10, 5, 7)).not.toBe(scramble(10, 6, 7));
	});
});

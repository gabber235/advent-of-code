import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import inputSwitch from './InputSwitch.svelte?raw';

// Read from disk: vitest serves a stylesheet's `?raw` import empty.
const aurora = readFileSync(new URL('../../aurora.css', import.meta.url), 'utf8');

/** A palette token's colour, from `aurora.css`. */
const token = (name: string) => {
	const hex = new RegExp(`${name}:\\s*(#[0-9a-f]{6})`, 'i').exec(aurora)?.[1];
	if (!hex) throw new Error(`no ${name} in aurora.css`);
	return hex;
};
/** WCAG relative luminance and contrast ratio. */
const luminance = (hex: string) => {
	const [r, g, b] = [1, 3, 5].map((i) => {
		const c = parseInt(hex.slice(i, i + 2), 16) / 255;
		return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
	const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
	return (hi + 0.05) / (lo + 0.05);
};

describe('the input switch reads to WCAG AA', () => {
	/** The token a rule in the switch's styles sets `prop` to. */
	const uses = (selector: string, prop: string) => {
		const block = inputSwitch.slice(inputSwitch.indexOf(`${selector} {`));
		return new RegExp(`${prop}:\\s*var\\((--[\\w-]+)\\)`).exec(block.slice(0, block.indexOf('}')))?.[1];
	};

	it('draws a choice not taken at 4.5:1 or more on the panel', () => {
		const color = uses('.switch :global(.picker button:not(.on))', 'color');
		expect(color).toBeTruthy();
		expect(contrast(token(color!), token('--bg'))).toBeGreaterThanOrEqual(4.5);
	});

	it('draws the frame round the choices at 3:1 or more, as a control edge needs', () => {
		const border = uses('.switch :global(.picker)', 'border-color');
		expect(border).toBeTruthy();
		expect(contrast(token(border!), token('--bg'))).toBeGreaterThanOrEqual(3);
	});

	it('was right to move off `--dim` for text', () => {
		expect(contrast(token('--dim'), token('--bg'))).toBeLessThan(4.5);
	});
});

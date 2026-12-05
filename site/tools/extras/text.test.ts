import { describe, expect, it } from 'vitest';
import { textFrame } from './text.ts';

describe('textFrame', () => {
	it('prints the text, then each colour with its token, the colour grid and the lists', () => {
		const out = textFrame(1200.4, '#.\n.#\n', {
			swatches: [
				{ key: 'a', hex: '#6f9bff', alpha: 1, token: '--cool-c', exact: true, chars: 2, shapes: 0 },
				{ key: 'b', hex: '#f0fff6', alpha: 0.5, token: '--spark', exact: false, chars: 0, shapes: 3 }
			],
			grid: 'a \n a',
			texts: [{ el: 'span.label', s: 'ex 1', key: 'a' }],
			shapes: [{ el: 'rect.bar', key: 'b', count: 3 }]
		});
		expect(out.split('\n')).toEqual([
			'--- 1200 ms ---',
			'#.',
			'.#',
			'colours:',
			'  a  #6f9bff       --cool-c  2 chars',
			'  b  #f0fff6  50%  ~--spark  3 shapes',
			'colour grid:',
			'a ',
			' a',
			'text colours:',
			'  a  span.label  "ex 1"',
			'shape colours:',
			'  b  rect.bar x3',
			''
		]);
	});

	it('says when the element is missing, and prints plain text without colours', () => {
		expect(textFrame(0, null, null)).toBe('--- 0 ms ---\n(no element)\n');
		expect(textFrame(80, 'hi', null)).toBe('--- 80 ms ---\nhi\n');
	});
});

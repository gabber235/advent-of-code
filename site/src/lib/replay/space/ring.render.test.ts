import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import Ring from './Ring.svelte';

describe('Ring arc', () => {
	it('draws a brace with its word over a run of places', () => {
		const { body } = render(Ring<string>, { props: { size: 6, items: ['a', 'b', 'c'], arc: { from: 1, to: 2, label: 'loop' }, label: 'states' } });
		expect(body).toMatch(/class="brace[ "]/);
		expect(body).toContain('loop');
	});

	it('draws no brace by default', () => {
		const { body } = render(Ring<string>, { props: { size: 6, items: ['a'], label: 'states' } });
		expect(body).not.toMatch(/class="brace[ "]/);
	});
});

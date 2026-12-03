import { createRawSnippet } from 'svelte';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import Stacks from './Stacks.svelte';

describe('Stacks crate snippet', () => {
	it('draws each crate with the given face instead of its text', () => {
		const crate = createRawSnippet((args: () => { value: string; size: number; lifted: boolean }) => ({
			render: () => `<b class="face">${args().value}!</b>`
		}));
		const { body } = render(Stacks<string>, { props: { stacks: [['A'], ['B', 'C']], label: 'crates', crate } });
		expect(body.match(/class="face"/g)).toHaveLength(3);
		expect(body).toContain('C!');
		expect(body).toContain('dressed');
	});

	it('keeps the framed crates with their text by default', () => {
		const { body } = render(Stacks<string>, { props: { stacks: [['A'], ['B']], label: 'crates' } });
		expect(body).not.toContain('dressed');
		expect(body).toMatch(/>\s*A\s*</);
	});
});

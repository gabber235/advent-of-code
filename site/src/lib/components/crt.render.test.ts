import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import Crt from './Crt.svelte';

const flakes = (body: string) => body.match(/class="flake[ "]/g)?.length ?? 0;

describe('Crt snow', () => {
	it('falls on the site by default', () => {
		expect(flakes(render(Crt).body)).toBe(18);
	});

	it('stops when the capture tool turns it off, keeping the scanlines', () => {
		const { body } = render(Crt, { props: { snow: false } });
		expect(flakes(body)).toBe(0);
		expect(body).toMatch(/class="crt[ "]/);
	});
});

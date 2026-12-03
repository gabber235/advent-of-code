import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			// Every page is prerendered from the benchmark results, so the site is plain files.
			adapter: adapter({ strict: true })
		})
	],
	test: {
		include: ['src/**/*.test.ts', 'tools/**/*.test.ts']
	}
});

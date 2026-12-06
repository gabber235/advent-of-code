import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';

// The extras preview's build (`extras serve`, site/tools/extras/serve.ts) adds stand-in pages for
// days without results (src/lib/server/standin.ts), so it writes its own folder and `build`, the one
// the site deploys, never holds one.
const out = process.env.EXTRAS_STANDIN === '1' ? 'build-extras' : 'build';

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			// Every page is prerendered from the benchmark results, so the site is plain files.
			adapter: adapter({ strict: true, pages: out, assets: out })
		})
	],
	test: {
		include: ['src/**/*.test.ts', 'tools/**/*.test.ts']
	}
});

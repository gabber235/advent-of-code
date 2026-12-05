/**
 * Runs site code that only Vite can load (`#lib` imports, `import.meta.glob`, Svelte files a module
 * reaches) without a browser: a short lived Vite server in middleware mode, with the site's own
 * config, loads the module, `use` reads it, and the server closes.
 */
import { join } from 'node:path';
import { SITE } from './serve.ts';

export async function withSiteModule<M, T>(path: string, use: (module: M) => Promise<T> | T): Promise<T> {
	const { createServer } = await import('vite');
	const server = await createServer({
		root: SITE,
		configFile: join(SITE, 'vite.config.ts'),
		logLevel: 'error',
		appType: 'custom',
		server: { middlewareMode: true, hmr: false, watch: null },
		optimizeDeps: { noDiscovery: true, include: [] }
	});
	try {
		return await use((await server.ssrLoadModule(join(SITE, path))) as M);
	} finally {
		await server.close();
	}
}

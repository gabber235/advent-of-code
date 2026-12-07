/**
 * `extras serve`, `stop` and `status`: one preview of the built site per worktree, shared by every
 * capture. `ensureServer` reuses a healthy one, rebuilds when a file the build reads changed since the
 * last build, and starts one on a free port picked from the worktree's path. The server is a small
 * static file server over `build-extras/`, so it sees a new build without a restart and never meets
 * Vite's one preview per project lock. It stops by itself after `IDLE_MINUTES` without a request, or
 * with `extras stop`.
 *
 * Its build is the site's own with `EXTRAS_STANDIN=1`: a stand-in page for every day with extras or a
 * solution but no results yet (`src/lib/server/standin.ts`), written to `build-extras/` (the
 * adapter's folder in `vite.config.ts`), so `build/`, the folder the site deploys, is never touched.
 *
 * Only `node:` modules here, so it runs before `bun install` too.
 */
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { closeSync, existsSync, openSync, readdirSync, readFileSync, statSync, writeFileSync, mkdirSync, rmSync, createReadStream } from 'node:fs';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { createServer as createNetServer, type AddressInfo } from 'node:net';
import { dirname, extname, join, normalize, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SITE = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const BUILD = join(SITE, 'build-extras');
const STAMP = join(BUILD, '.extras-build');
const IDLE_MINUTES = Number(process.env.EXTRAS_SERVE_IDLE_MINUTES ?? 30);
const HEALTH = '/__extras-serve';

/**
 * Where this worktree's server is written down: in its own `node_modules/.cache` (git ignored, one per
 * worktree), not the temp folder, as the devenv shell clears `TMPDIR`; a shell and a plain terminal
 * would otherwise each find no server and start their own.
 */
const key = createHash('sha1').update(SITE).digest('hex').slice(0, 10);
const STATE_DIR = join(SITE, 'node_modules/.cache/extras-serve');
const STATE = join(STATE_DIR, 'server.json');
const LOCK = join(STATE_DIR, 'server.lock');
const LOG = join(STATE_DIR, 'server.log');

interface State {
	pid: number;
	port: number;
	site: string;
	started: number;
}

export interface Served {
	url: string;
	port: number;
	pid: number;
	/** True when a server was already running. */
	reused: boolean;
	/** True when this call rebuilt the site. */
	built: boolean;
}

const readState = (file = STATE): State | null => {
	try {
		return JSON.parse(readFileSync(file, 'utf8')) as State;
	} catch {
		return null;
	}
};

const alive = (pid: number) => {
	try {
		process.kill(pid, 0);
		return true;
	} catch {
		return false;
	}
};

async function healthy(state: State | null): Promise<boolean> {
	if (!state || !alive(state.pid)) return false;
	try {
		const answer = await fetch(`http://127.0.0.1:${state.port}${HEALTH}`, { signal: AbortSignal.timeout(1500) });
		const body = (await answer.json()) as { site?: string; pid?: number };
		return body.site === state.site && body.pid === state.pid;
	} catch {
		return false;
	}
}

const portFree = (port: number) =>
	new Promise<boolean>((done) => {
		const probe = createNetServer();
		probe.once('error', () => done(false));
		probe.listen(port, '127.0.0.1', () => probe.close(() => done(true)));
	});

/** A port for this worktree: the same one each time when it is free, else the next free one. */
async function pickPort(): Promise<number> {
	const first = 4200 + (parseInt(key.slice(0, 6), 16) % 700);
	for (let i = 0; i < 200; i++) {
		const port = 4200 + ((first - 4200 + i) % 700);
		if (await portFree(port)) return port;
	}
	throw new Error('no free port between 4200 and 4899');
}

/** The first file or folder under `path` (following links) changed after `since`, or null. */
function changedAfter(path: string, since: number): string | null {
	let stat;
	try {
		stat = statSync(path);
	} catch {
		return null;
	}
	if (stat.mtimeMs > since) return path;
	if (!stat.isDirectory()) return null;
	for (const name of readdirSync(path)) {
		if (name === 'node_modules' || name === '.DS_Store') continue;
		const found = changedAfter(join(path, name), since);
		if (found) return found;
	}
	return null;
}

/** The solution files the results point at: the site shows their code. */
function sources(results: string): string[] {
	const out: string[] = [];
	const walk = (dir: string) => {
		let names: string[];
		try {
			names = readdirSync(dir);
		} catch {
			return;
		}
		for (const name of names) {
			const path = join(dir, name);
			if (statSync(path).isDirectory()) walk(path);
			else if (name.endsWith('.json')) {
				try {
					const json = JSON.parse(readFileSync(path, 'utf8')) as { solutions?: { versions?: { source?: string }[] }[] };
					for (const s of json.solutions ?? []) for (const v of s.versions ?? []) if (v.source) out.push(join(SITE, '..', v.source));
				} catch {
					// Not a results file.
				}
			}
		}
	};
	walk(results);
	return out;
}

const readdirSafe = (dir: string): string[] => {
	try {
		return readdirSync(dir);
	} catch {
		return [];
	}
};

/** Why the build is out of date, or null when it is current. */
export function staleness(): string | null {
	if (!existsSync(join(BUILD, 'index.html'))) return 'no build yet';
	let built: number;
	try {
		built = Number(readFileSync(STAMP, 'utf8'));
	} catch {
		return 'the build was not made by extras serve';
	}
	const results = join(SITE, '..', 'results');
	const inputs = ['src', 'static', 'vite.config.ts', 'svelte.config.js', 'package.json', 'bun.lock', 'tsconfig.json'].map((p) => join(SITE, p));
	// A stand-in page shows a day's solution files before results point at them: every year with extras.
	const standins = readdirSafe(join(SITE, 'src/extras'))
		.filter((name) => /^\d{4}$/.test(name))
		.map((year) => join(SITE, '..', year, 'days'));
	for (const path of [...inputs, results, ...sources(results), ...standins]) {
		const found = changedAfter(path, built);
		if (found) return `${relative(SITE, found)} changed since the last build`;
	}
	return null;
}

/** Runs `vite build`, writing the time it started into the build, so edits made during it count. */
export function build(): void {
	const started = Date.now();
	const vite = join(SITE, 'node_modules/vite/bin/vite.js');
	if (!existsSync(vite)) throw new Error(`no ${vite}: run bun install in ${SITE}`);
	const result = spawnSync(process.execPath, [vite, 'build'], { cwd: SITE, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, EXTRAS_STANDIN: '1' } });
	if (result.status !== 0) throw new Error(`vite build failed:\n${(result.stderr || result.stdout).trim().split('\n').slice(-15).join('\n')}`);
	writeFileSync(STAMP, String(started));
}

/** One holder at a time per worktree for building and starting; a holder that died leaves no lock. */
async function locked<T>(job: () => Promise<T>): Promise<T> {
	mkdirSync(STATE_DIR, { recursive: true });
	for (let i = 0; ; i++) {
		try {
			closeSync(openSync(LOCK, 'wx'));
			writeFileSync(LOCK, String(process.pid));
			break;
		} catch {
			const holder = Number(readFileSync(LOCK, 'utf8') || 0);
			if (holder && !alive(holder)) rmSync(LOCK, { force: true });
			else if (i > 1200) throw new Error(`${LOCK} is held by process ${holder} for over 4 minutes`);
			else await new Promise((r) => setTimeout(r, 200));
		}
	}
	try {
		return await job();
	} finally {
		rmSync(LOCK, { force: true });
	}
}

/** A running preview of a current build of this worktree's site. */
export async function ensureServer(options: { rebuild?: boolean } = {}): Promise<Served> {
	return locked(async () => {
		let built = false;
		const why = options.rebuild ? 'asked to rebuild' : staleness();
		if (why) {
			process.stderr.write(`extras: building the site (${why})\n`);
			build();
			built = true;
		}
		const state = readState();
		if (await healthy(state)) return { url: `http://localhost:${state!.port}`, port: state!.port, pid: state!.pid, reused: true, built };
		// A written down server that does not answer is gone (its pid may belong to another process by
		// now, so it is not killed); a hung one stops itself once idle.
		const port = await pickPort();
		const log = openSync(LOG, 'w');
		const child = spawn(process.execPath, [fileURLToPath(import.meta.url), 'child', String(port)], { cwd: SITE, detached: true, stdio: ['ignore', log, log] });
		child.unref();
		closeSync(log);
		const next: State = { pid: child.pid!, port, site: SITE, started: Date.now() };
		writeFileSync(STATE, JSON.stringify(next));
		for (let i = 0; i < 100; i++) {
			if (await healthy(next)) return { url: `http://localhost:${port}`, port, pid: next.pid, reused: false, built };
			if (!alive(next.pid)) break;
			await new Promise((r) => setTimeout(r, 100));
		}
		throw new Error(`the preview did not start on port ${port}: ${readFileSync(LOG, 'utf8').trim().split('\n').slice(-5).join(' ')}`);
	});
}

/** Stops the preview written down in `file` (default this worktree's). True when one was running. */
export async function stopServer(file = STATE): Promise<boolean> {
	const state = readState(file);
	const up = await healthy(state);
	rmSync(file, { force: true });
	if (!state || !up) return false;
	process.kill(state.pid);
	for (let i = 0; i < 50 && alive(state.pid); i++) await new Promise((r) => setTimeout(r, 100));
	return true;
}

/** The state file of every worktree of this repository, from `git worktree list`. */
function everyState(): { site: string; file: string }[] {
	const listed = spawnSync('git', ['worktree', 'list', '--porcelain'], { cwd: SITE, encoding: 'utf8' });
	if (listed.status !== 0) throw new Error(`git worktree list failed: ${listed.stderr.trim()}`);
	return listed.stdout
		.split('\n')
		.filter((line) => line.startsWith('worktree '))
		.map((line) => join(line.slice('worktree '.length), 'site'))
		.map((site) => ({ site, file: join(site, 'node_modules/.cache/extras-serve/server.json') }));
}

/** `extras stop --all`: stops the preview of every worktree of this repository; the sites it stopped. */
export async function stopAll(): Promise<string[]> {
	const stopped: string[] = [];
	for (const { site, file } of everyState()) if (existsSync(file) && (await stopServer(file))) stopped.push(site);
	return stopped;
}

const TYPES: Record<string, string> = {
	'.html': 'text/html; charset=utf-8',
	'.js': 'text/javascript; charset=utf-8',
	'.mjs': 'text/javascript; charset=utf-8',
	'.css': 'text/css; charset=utf-8',
	'.json': 'application/json',
	'.svg': 'image/svg+xml',
	'.png': 'image/png',
	'.gif': 'image/gif',
	'.jpg': 'image/jpeg',
	'.webp': 'image/webp',
	'.ico': 'image/x-icon',
	'.woff': 'font/woff',
	'.woff2': 'font/woff2',
	'.ttf': 'font/ttf',
	'.txt': 'text/plain; charset=utf-8',
	'.xml': 'application/xml',
	'.wasm': 'application/wasm',
	'.webmanifest': 'application/manifest+json'
};

/** The file for a URL path, as the deployed site answers it: the file, then `.html`, then `index.html`. */
export function resolveFile(root: string, pathname: string): string | null {
	let path: string;
	try {
		path = decodeURIComponent(pathname);
	} catch {
		return null;
	}
	const base = normalize(join(root, path));
	if (base !== root && !base.startsWith(root + sep)) return null;
	const trimmed = base.endsWith(sep) && base !== root + sep ? base.slice(0, -1) : base;
	for (const candidate of [trimmed, `${trimmed}.html`, join(trimmed, 'index.html')]) {
		try {
			if (statSync(candidate).isFile()) return candidate;
		} catch {
			// Try the next.
		}
	}
	return null;
}

/** Answers a request with the file under `root` for `pathname`, or the site's 404 page. */
function answer(root: string, pathname: string, request: IncomingMessage, response: ServerResponse) {
	const file = resolveFile(root, pathname);
	const notFound = file ? null : resolveFile(root, '/404');
	const target = file ?? notFound;
	if (!target) {
		response.writeHead(404, { 'content-type': 'text/plain' });
		response.end('not found');
		return;
	}
	response.writeHead(file ? 200 : 404, { 'content-type': TYPES[extname(target)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
	if (request.method === 'HEAD') response.end();
	else createReadStream(target).on('error', () => response.end()).pipe(response);
}

/**
 * A static server over any built folder, in this process, on a free port, for a tool that films the
 * site's own build (the link cards, site/tools/cards/) rather than the preview's.
 */
export async function serveFolder(root: string): Promise<{ url: string; close: () => Promise<void> }> {
	const server = createServer((request, response) => answer(root, new URL(request.url ?? '/', 'http://localhost').pathname, request, response));
	await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
	const { port } = server.address() as AddressInfo;
	return { url: `http://127.0.0.1:${port}`, close: () => new Promise((done) => server.close(() => done())) };
}

/** The server process itself: `serve.ts child <port>`. */
function child(port: number): Server {
	let last = Date.now();
	const server = createServer((request, response) => {
		last = Date.now();
		const { pathname } = new URL(request.url ?? '/', 'http://localhost');
		if (pathname === HEALTH) {
			response.writeHead(200, { 'content-type': 'application/json' });
			response.end(JSON.stringify({ site: SITE, pid: process.pid, port }));
			return;
		}
		answer(BUILD, pathname, request, response);
	});
	server.listen(port, '127.0.0.1');
	const done = () => {
		const state = readState();
		if (state?.pid === process.pid) rmSync(STATE, { force: true });
		process.exit(0);
	};
	process.on('SIGTERM', done);
	process.on('SIGINT', done);
	setInterval(() => {
		if (Date.now() - last > IDLE_MINUTES * 60_000) done();
	}, 30_000).unref();
	return server;
}

/**
 * Capture browsers whose capture process is gone: the main Chromium process of a Playwright launch from
 * this repository's browser folder, handed to launchd or init (parent 1) when the capture that started it
 * died. A running capture is still its browser's parent, so another session's capture is never touched.
 */
export function orphanBrowsers(ps: string, folder: string): number[] {
	return ps
		.split('\n')
		.map((line) => /^\s*(\d+)\s+(\d+)\s+(.*)$/.exec(line))
		.filter((m): m is RegExpExecArray => !!m && m[2] === '1' && m[3].includes(folder) && m[3].includes('chrom'))
		.map((m) => Number(m[1]));
}

function stopOrphans(): number[] {
	const folder = process.env.PLAYWRIGHT_BROWSERS_PATH || '/.devenv/state/playwright/';
	const ps = spawnSync('ps', ['-axo', 'pid=,ppid=,command='], { encoding: 'utf8' });
	if (ps.status !== 0) return [];
	const pids = orphanBrowsers(ps.stdout, folder);
	for (const pid of pids) {
		try {
			process.kill(pid);
		} catch {
			// Gone already.
		}
	}
	return pids;
}

export const SERVE_USAGE = `extras serve [--rebuild]   start or reuse this worktree's preview (rebuilds a stale build), print its URL
extras stop [--all]        stop it (--all: every worktree's), and close capture browsers a dead capture left
extras status              say whether it runs and whether the build is current`;

export async function serveMain(argv: string[]): Promise<void> {
	const [command, ...rest] = argv;
	if (command === 'child') {
		child(Number(rest[0]));
		return;
	}
	if (command === 'serve') {
		const unknown = rest.filter((a) => a !== '--rebuild');
		if (unknown.length) throw new Error(`unexpected ${unknown.join(' ')}\n\n${SERVE_USAGE}`);
		const served = await ensureServer({ rebuild: rest.includes('--rebuild') });
		console.log(`${served.url}  (${served.reused ? 'reused' : 'started'}${served.built ? ', rebuilt' : ''}; pid ${served.pid}; stops after ${IDLE_MINUTES} idle minutes or with extras stop)`);
		return;
	}
	if (command === 'stop') {
		const unknown = rest.filter((a) => a !== '--all');
		if (unknown.length) throw new Error(`unexpected ${unknown.join(' ')}\n\n${SERVE_USAGE}`);
		if (rest.includes('--all')) {
			const stopped = await stopAll();
			console.log(stopped.length ? `stopped the preview of ${stopped.join(', ')}` : 'no preview was running in any worktree');
		} else console.log((await stopServer()) ? 'stopped the preview' : 'no preview was running');
		const orphans = stopOrphans();
		if (orphans.length) console.log(`closed ${orphans.length} capture browser${orphans.length === 1 ? '' : 's'} left by a capture that died (pid ${orphans.join(', ')})`);
		return;
	}
	if (command === 'status') {
		const state = readState();
		const up = await healthy(state);
		console.log(up ? `running at http://localhost:${state!.port} (pid ${state!.pid})` : 'not running');
		console.log(`build: ${staleness() ?? 'current'}`);
		return;
	}
	throw new Error(SERVE_USAGE);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	serveMain(process.argv.slice(2)).catch((error) => {
		console.error(error instanceof Error ? error.message : error);
		process.exit(1);
	});
}

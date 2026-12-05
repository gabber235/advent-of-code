import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { orphanBrowsers, resolveFile } from './serve.ts';

describe('resolveFile', () => {
	const root = mkdtempSync(join(tmpdir(), 'extras-serve-test-'));
	mkdirSync(join(root, '2026', '3'), { recursive: true });
	mkdirSync(join(root, 'kit'), { recursive: true });
	for (const file of ['index.html', '2026.html', '2026/3.html', '2026/3/__data.json', 'kit/index.html', '404.html']) writeFileSync(join(root, file), file);
	afterAll(() => rmSync(root, { recursive: true, force: true }));

	it('answers as the deployed site does: the file, then .html, then index.html', () => {
		expect(resolveFile(root, '/')).toBe(join(root, 'index.html'));
		expect(resolveFile(root, '/2026')).toBe(join(root, '2026.html'));
		expect(resolveFile(root, '/2026/')).toBe(join(root, '2026.html'));
		expect(resolveFile(root, '/2026/3')).toBe(join(root, '2026/3.html'));
		expect(resolveFile(root, '/2026/3/__data.json')).toBe(join(root, '2026/3/__data.json'));
		expect(resolveFile(root, '/kit')).toBe(join(root, 'kit/index.html'));
	});

	it('finds nothing outside the build or missing', () => {
		expect(resolveFile(root, '/nope')).toBeNull();
		expect(resolveFile(root, '/../../etc/passwd')).toBeNull();
		expect(resolveFile(root, '/%E0%A4%A')).toBeNull();
	});
});

describe('orphanBrowsers', () => {
	it('finds only capture browsers from the browser folder whose capture is gone', () => {
		const folder = '/repo/.devenv/state/playwright';
		const ps = [
			`  101     1 ${folder}/chromium_headless_shell-1200/chrome-mac/headless_shell --headless`,
			`  102   101 ${folder}/chromium_headless_shell-1200/chrome-mac/headless_shell --type=renderer`,
			`  103   555 ${folder}/chromium_headless_shell-1200/chrome-mac/headless_shell --headless`,
			`  104     1 /Applications/Chromium.app/Contents/MacOS/Chromium`,
			`  105     1 /usr/sbin/somed`
		].join('\n');
		expect(orphanBrowsers(ps, folder)).toEqual([101]);
	});
});

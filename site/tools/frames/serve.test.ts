import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { resolveFile } from './serve.ts';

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

import { describe, expect, it } from 'vitest';
import { tidy, type TreeNode } from './tree';

const t = (key: string, ...children: TreeNode<string>[]): TreeNode<string> => ({ key, children });

/** A lopsided tree that naive layouts overlap: a deep left subtree next to a wide right one. */
const fixture = t(
	'root',
	t('a', t('a1', t('a11'), t('a12', t('a121'), t('a122'))), t('a2')),
	t('b'),
	t('c', t('c1', t('c11'), t('c12'), t('c13')), t('c2', t('c21')))
);

function rows(layout: ReturnType<typeof tidy<string>>) {
	const byDepth = new Map<number, { key: string; x: number }[]>();
	for (const [key, p] of layout.positions) byDepth.set(p.y, [...(byDepth.get(p.y) ?? []), { key, x: p.x }]);
	return byDepth;
}

describe('tidy tree layout', () => {
	it('never puts two nodes on one level closer than the gap', () => {
		const layout = tidy(fixture, { gap: 1 });
		for (const row of rows(layout).values()) {
			const xs = row.map((n) => n.x).sort((a, b) => a - b);
			for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1]).toBeGreaterThanOrEqual(1 - 1e-9);
		}
	});

	it('centres each parent over its children and keeps their order', () => {
		const { positions } = tidy(fixture);
		const check = (node: TreeNode<string>) => {
			const kids = node.children ?? [];
			if (kids.length === 0) return;
			const xs = kids.map((k) => positions.get(k.key)!.x);
			expect(xs).toEqual([...xs].sort((a, b) => a - b));
			expect(positions.get(node.key)!.x).toBeCloseTo((xs[0] + xs[xs.length - 1]) / 2);
			for (const k of kids) {
				expect(positions.get(k.key)!.y).toBe(positions.get(node.key)!.y + 1);
				check(k);
			}
		};
		check(fixture);
	});

	it('starts at x 0 and reports its size', () => {
		const layout = tidy(fixture);
		const xs = [...layout.positions.values()].map((p) => p.x);
		expect(Math.min(...xs)).toBe(0);
		expect(layout.width).toBe(Math.max(...xs));
		expect(layout.depth).toBe(4);
	});

	it('leaves out what a collapsed node hides, and closes the gap it leaves', () => {
		const collapsed = t('root', { key: 'a', collapsed: true, children: [t('a1'), t('a2'), t('a3')] }, t('b'));
		const { positions, width } = tidy(collapsed);
		expect([...positions.keys()]).toEqual(['root', 'a', 'b']);
		expect(width).toBe(1);
	});

	it('gives the same picture every time', () => {
		expect(tidy(fixture).positions).toEqual(tidy(fixture).positions);
	});
});

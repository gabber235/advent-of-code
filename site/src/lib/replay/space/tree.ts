/** A tidy tree layout in the spirit of Reingold and Tilford. */

export interface TreeNode<K> {
	key: K;
	children?: readonly TreeNode<K>[];
	/** Drawn as a leaf: its children are folded away (a cache hit, a closed directory). */
	collapsed?: boolean;
}

export interface TreeLayout<K> {
	/** Each shown node's place: `x` in node widths from 0, `y` its depth. Insertion order is preorder. */
	positions: Map<K, { x: number; y: number }>;
	/** The largest `x`. */
	width: number;
	/** The deepest `y`. */
	depth: number;
}

interface Shape {
	/** Leftmost and rightmost x at each depth below and including the node, relative to it. */
	left: number[];
	right: number[];
}

const shown = <K>(node: TreeNode<K>) => (node.collapsed ? [] : (node.children ?? []));

/**
 * Lays a tree out so that no two nodes on a level are closer than `gap`, each parent sits centred
 * over its children, children keep their order, and subtrees are packed as tight as their contours
 * allow. Each row of subtrees is packed from the left and from the right and the two are averaged,
 * so small subtrees between big ones spread evenly instead of hugging one side. Deterministic.
 */
export function tidy<K>(root: TreeNode<K>, { gap = 1 }: { gap?: number } = {}): TreeLayout<K> {
	const offset = new Map<TreeNode<K>, number>();

	function shape(node: TreeNode<K>): Shape {
		const kids = shown(node);
		if (kids.length === 0) return { left: [0], right: [0] };
		const shapes = kids.map(shape);
		const k = shapes.length;

		const fromLeft = [0];
		let edge = [...shapes[0].right];
		for (let j = 1; j < k; j++) {
			const s = shapes[j];
			let o = -Infinity;
			for (let d = 0; d < Math.min(edge.length, s.left.length); d++) o = Math.max(o, edge[d] - s.left[d] + gap);
			fromLeft.push(o);
			for (let d = 0; d < s.right.length; d++) edge[d] = d < edge.length ? Math.max(edge[d], o + s.right[d]) : o + s.right[d];
		}

		const fromRight = new Array<number>(k).fill(0);
		edge = [...shapes[k - 1].left];
		for (let j = k - 2; j >= 0; j--) {
			const s = shapes[j];
			let o = Infinity;
			for (let d = 0; d < Math.min(edge.length, s.right.length); d++) o = Math.min(o, edge[d] - s.right[d] - gap);
			fromRight[j] = o;
			for (let d = 0; d < s.left.length; d++) edge[d] = d < edge.length ? Math.min(edge[d], o + s.left[d]) : o + s.left[d];
		}
		const shift = fromRight[0];
		const mixed = fromLeft.map((l, j) => (l + fromRight[j] - shift) / 2);
		const centre = (mixed[0] + mixed[k - 1]) / 2;

		const left = [0];
		const right = [0];
		kids.forEach((kid, j) => {
			const o = mixed[j] - centre;
			offset.set(kid, o);
			const s = shapes[j];
			for (let d = 0; d < s.left.length; d++) {
				left[d + 1] = Math.min(left[d + 1] ?? Infinity, o + s.left[d]);
				right[d + 1] = Math.max(right[d + 1] ?? -Infinity, o + s.right[d]);
			}
		});
		return { left, right };
	}

	shape(root);
	const positions = new Map<K, { x: number; y: number }>();
	const place = (node: TreeNode<K>, x: number, y: number) => {
		positions.set(node.key, { x, y });
		for (const kid of shown(node)) place(kid, x + offset.get(kid)!, y + 1);
	};
	place(root, 0, 0);

	let min = Infinity;
	let width = 0;
	let depth = 0;
	for (const p of positions.values()) min = Math.min(min, p.x);
	for (const p of positions.values()) {
		p.x = +(p.x - min).toFixed(9);
		width = Math.max(width, p.x);
		depth = Math.max(depth, p.y);
	}
	return { positions, width, depth };
}

/** Each shown node's parent, for drawing edges and growing new nodes out of their parent. */
export function parents<K>(root: TreeNode<K>): Map<K, K> {
	const out = new Map<K, K>();
	const walk = (node: TreeNode<K>) => {
		for (const kid of shown(node)) {
			out.set(kid.key, node.key);
			walk(kid);
		}
	};
	walk(root);
	return out;
}

/** Hash map boxes: a stable hash for a replay that has no hash of its own, and where items sit. */
import type { Tone } from '../surface/ascii';
import type { Hidden } from '../timeline/redact';

/** An item in a Buckets box. */
export interface BucketItem {
	/** Unique across all buckets, so an item can be followed from one box to another. */
	key: string | number;
	text?: string | Hidden;
	tone?: Tone;
}

/** A 32 bit hash of a key's text (FNV-1a with a final mix), the same on every machine. */
export function hashKey(key: string | number): number {
	const text = String(key);
	let h = 0x811c9dc5;
	for (let i = 0; i < text.length; i++) {
		h ^= text.charCodeAt(i);
		h = Math.imul(h, 0x01000193);
	}
	h ^= h >>> 16;
	h = Math.imul(h, 0x85ebca6b);
	h ^= h >>> 13;
	h = Math.imul(h, 0xc2b2ae35);
	h ^= h >>> 16;
	return h >>> 0;
}

/** Which of `count` buckets a key falls in. */
export function bucketOf(key: string | number, count: number): number {
	return hashKey(key) % count;
}

/** Where the `i`th item of a box sits: `perRow` to a row, filling from the bottom. */
export function slot(i: number, perRow: number) {
	return { col: i % perRow, row: Math.floor(i / perRow) };
}

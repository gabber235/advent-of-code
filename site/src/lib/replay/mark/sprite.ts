/**
 * Sprite's pure part: a small text bitmap format. Each row is a line of characters, one per pixel; `.`
 * is transparent and every other character is a key into the palette (an Aurora token or a CSS colour).
 * Leading and trailing whitespace on a line is ignored. Frames are separated by a blank line: frame 0
 * stands, frame 1 strides. Sprites face right; a left facing mirrors them.
 */
import type { Facing } from './agent';

export interface Pixel {
	x: number;
	y: number;
	color: string;
}

export interface Sprite {
	w: number;
	h: number;
	frames: Pixel[][];
}

export function parseSprite(text: string, palette: Record<string, string>): Sprite {
	const blocks: string[][] = [[]];
	for (const line of text.split('\n').map((l) => l.trim())) {
		if (line) blocks[blocks.length - 1].push(line);
		else if (blocks[blocks.length - 1].length) blocks.push([]);
	}
	const rows = blocks.filter((b) => b.length);
	const w = Math.max(0, ...rows.flat().map((r) => r.length));
	const h = Math.max(0, ...rows.map((b) => b.length));
	const frames = rows.map((block) =>
		block.flatMap((row, y) =>
			[...row].flatMap((ch, x) => {
				if (ch === '.') return [];
				const color = palette[ch];
				if (!color) throw new Error(`sprite: no palette colour for "${ch}"`);
				return [{ x, y, color }];
			})
		)
	);
	return { w, h, frames };
}

/** The pixels to draw for a facing and a frame (wrapping round the frames there are). */
export function spritePixels(sprite: Sprite, { facing = 'right', frame = 0 }: { facing?: Facing; frame?: number } = {}): Pixel[] {
	const pixels = sprite.frames[frame % sprite.frames.length] ?? [];
	if (facing !== 'left') return pixels;
	return pixels.map((p) => ({ ...p, x: sprite.w - 1 - p.x }));
}

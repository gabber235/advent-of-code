/**
 * A blank browser page that crops screencast frames, lays pictures out on contact sheets big enough to
 * read, and turns an SVG chart into a PNG.
 */
import type { Page } from 'playwright';
import type { Box } from './report.ts';

const dataUrl = (png: Buffer) => `data:image/png;base64,${png.toString('base64')}`;
const SHEET_W = 1840;

export interface Darkroom {
	crop(png: Buffer, box: Box): Promise<Buffer>;
	/** A sheet of up to 12 pictures with captions, each shown at least 520 px wide when it can be. */
	sheet(title: string, frames: { caption: string; png: Buffer; width: number }[]): Promise<Buffer>;
	svg(svg: string): Promise<Buffer>;
}

/**
 * `page` lays out sheets and charts one job at a time; crops only draw on a canvas, so they run side by
 * side on a page of their own (`cropPage`, default `page`, then serialised with the rest).
 */
export async function darkroom(page: Page, cropPage?: Page): Promise<Darkroom> {
	// One page serves every pass, and the kit runs passes side by side: each job waits for the one
	// before, or two sheets would be laid out on the page at once.
	let last: Promise<unknown> = Promise.resolve();
	const one = <A extends unknown[], R>(job: (...args: A) => Promise<R>) => (...args: A): Promise<R> => {
		const run = last.then(() => job(...args));
		last = run.catch(() => {});
		return run;
	};
	const room: Darkroom = {
		async crop(png, box) {
			const out = await (cropPage ?? page).evaluate(
				async ({ src, box }) => {
					const image = new Image();
					image.src = src;
					await image.decode();
					const canvas = document.createElement('canvas');
					canvas.width = box.width;
					canvas.height = box.height;
					canvas.getContext('2d')!.drawImage(image, box.x, box.y, box.width, box.height, 0, 0, box.width, box.height);
					return canvas.toDataURL('image/png').split(',')[1];
				},
				{ src: dataUrl(png), box }
			);
			return Buffer.from(out, 'base64');
		},
		async sheet(title, frames) {
			const widest = Math.max(1, ...frames.map((f) => f.width));
			// Three across for small crops, two for medium, one for a full desktop viewport; small crops
			// are scaled up (at most twice) so text in them reads.
			const columns = widest <= 600 ? 3 : widest <= 900 ? 2 : 1;
			const cell = Math.floor((SHEET_W - 24 - (columns - 1) * 14) / columns);
			const scale = Math.min(2, cell / widest);
			const figures = frames
				.map((f) => `<figure><img src="${dataUrl(f.png)}" style="width:${Math.round(f.width * scale)}px"><figcaption>${f.caption}</figcaption></figure>`)
				.join('');
			await page.setViewportSize({ width: SHEET_W, height: 400 });
			await page.setContent(`<!doctype html><style>
				body { margin: 0; padding: 12px; background: #020805; color: #9fd8b4; font: 18px ui-monospace, monospace; }
				h1 { font-size: 20px; font-weight: 400; margin: 0 0 12px; color: #e8ffe9; }
				main { display: grid; grid-template-columns: repeat(${columns}, ${cell}px); gap: 14px; align-items: start; }
				figure { margin: 0; }
				img { display: block; outline: 1px solid #1d3a2a; image-rendering: ${scale >= 1.5 ? 'pixelated' : 'auto'}; }
				figcaption { padding-top: 4px; }
			</style><h1>${title}</h1><main>${figures}</main>`);
			await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
			return page.screenshot({ fullPage: true });
		},
		async svg(svg) {
			const size = /width="(\d+)" height="(\d+)"/.exec(svg);
			await page.setViewportSize({ width: Number(size?.[1] ?? 1400), height: Number(size?.[2] ?? 400) });
			await page.setContent(`<!doctype html><style>body{margin:0;background:#020805}</style>${svg}`);
			return page.screenshot({ fullPage: true });
		}
	};
	return { crop: cropPage ? room.crop : one(room.crop), sheet: one(room.sheet), svg: one(room.svg) };
}

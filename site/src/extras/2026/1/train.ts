/**
 * The Christmas train on the track band: the engine at the left, its flat cars behind it. Heights are
 * bands from the bottom: the rail, the wheels, the deck; what a car carries stands on its deck.
 */
import type { Point } from './world';

/**
 * The engine's plate (see `Engine`) for an engine at `x`, `w` wide and `h` high, standing on the
 * bottom of its box: its centre and size, where a crane sets a load into it. `top` is the top of the
 * boiler and `roof` the top of the cab, the highest part of the engine a load must clear.
 */
export function enginePlate(x: number, w: number, h: number) {
	const body = Math.max(24, h - 14);
	const plateH = Math.max(16, Math.min(30, body * 0.5));
	return { x: x + 14 + (w - 44) / 2, y: h - 14 - body * 0.36, w: w - 44, h: plateH, top: h - 14 - body * 0.72, roof: h - 16 - body };
}

/** Wide enough that its plate holds a six digit product at the size the watch uses, even on a phone. */
const engineWidth = (w: number) => Math.max(124, Math.min(160, w * 0.3));
const carGap = (w: number) => Math.max(6, Math.min(12, w * 0.02));

/** Where the first car starts and the gap between cars, for a train `w` wide: what a row above it lines up with. */
export const firstCar = (w: number) => ({ x: 4 + engineWidth(w) + carGap(w), gap: carGap(w) });

/**
 * The train in a box `w` by `h`. Its cars share the room behind the engine, or stand `pitch` apart
 * when given (v1's cars stand under the sorted row's first slots, so a card goes straight down).
 */
export function train(w: number, h: number, cars: number, pitch?: number) {
	const engineW = engineWidth(w);
	const gap = carGap(w);
	const carW = pitch ? pitch - gap : Math.max(28, (w - engineW - 8 - gap * cars) / cars);
	const rail = h - 3;
	const deck = h - 15;
	return {
		engineW,
		carW,
		gap,
		rail,
		deck,
		engineX: 4,
		/** The left edge and the centre of car `c`. */
		carX: (c: number) => 4 + engineW + gap + c * (carW + gap),
		car: (c: number): Point => ({ x: 4 + engineW + gap + c * (carW + gap) + carW / 2, y: deck })
	};
}

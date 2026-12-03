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

export function train(w: number, h: number, cars: number) {
	// Wide enough that its plate holds a six digit product at the size the watch uses, even on a phone.
	const engineW = Math.max(124, Math.min(160, w * 0.3));
	const gap = Math.max(6, Math.min(12, w * 0.02));
	const carW = Math.max(28, (w - engineW - 8 - gap * cars) / cars);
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

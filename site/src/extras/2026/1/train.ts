/**
 * The Christmas train on the track band: the engine at the left, its flat cars behind it. Heights are
 * bands from the bottom: the rail, the wheels, the deck; what a car carries stands on its deck.
 */
import type { Point } from './world';

export function train(w: number, h: number, cars: number) {
	const engineW = Math.max(66, Math.min(120, w * 0.25));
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

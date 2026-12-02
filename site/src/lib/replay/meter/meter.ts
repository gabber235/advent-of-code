/** The pure side of meters: odometer wheels, plot scaling, a gauge needle, tally groups. */
import { easeOut, type Ease } from '../motion/motion';

/** How many digits a number's whole part needs (at least 1). */
export function digitsOf(n: number): number {
	const whole = Math.floor(Math.abs(n));
	return whole < 1 ? 1 : whole.toString().length;
}

/**
 * The wheels of an odometer showing `value`, most significant first, each 0 to 10 (10 is 0 coming
 * round). The units wheel turns with the value; every higher wheel stays on its digit and only turns
 * during the last unit before it carries, as the gears of a mechanical counter do.
 */
export function wheels(value: number, count: number): number[] {
	const v = Math.max(0, value);
	const out: number[] = [];
	for (let p = count - 1; p >= 0; p--) {
		const base = 10 ** p;
		if (p === 0) {
			out.push(v % 10);
			continue;
		}
		const digit = Math.floor(v / base) % 10;
		const carry = Math.max(0, Math.min(1, (v % base) - (base - 1)));
		out.push(digit + carry);
	}
	return out;
}

/** A change this small rolls through every value between; a bigger one rolls each wheel on its own. */
const ROLL_THROUGH = 20;

/**
 * The wheels `t` of the way from showing `from` to showing `to`. A small change rolls through every
 * value between, carrying as it goes. A big jump would spin the units wheel a million times, so each
 * wheel instead turns the short count of steps to its new digit, forward when the count grows and
 * backward when it falls, the units wheel first and each higher one a little later, like a ripple of
 * carries. At `t = 1` the wheels show `to` exactly. Wheel values may leave 0 to 10 while rolling; draw
 * them modulo 10.
 */
export function rollDigits(from: number, to: number, t: number, count: number, ease: Ease = easeOut): number[] {
	if (t >= 1) return wheels(to, count);
	if (t <= 0) return wheels(from, count);
	if (Math.abs(to - from) <= ROLL_THROUGH) return wheels(from + (to - from) * ease(t), count);
	const a = wheels(Math.round(from), count);
	const b = wheels(Math.round(to), count);
	const up = to > from;
	const ripple = Math.min(0.08, 0.4 / Math.max(1, count - 1));
	return a.map((digit, i) => {
		const steps = up ? (b[i] - digit + 10) % 10 : -((digit - b[i] + 10) % 10);
		const delay = (count - 1 - i) * ripple;
		const local = Math.max(0, Math.min(1, (t - delay) / (1 - (count - 1) * ripple)));
		return digit + steps * ease(local);
	});
}

/** A series scaled into a `width` by `height` box, high values at the top; flat series run mid height. */
export function plotPoints(values: readonly number[], width: number, height: number, range: { min?: number; max?: number } = {}) {
	if (values.length === 0) return [];
	const min = range.min ?? Math.min(...values);
	const max = range.max ?? Math.max(...values);
	const span = max - min;
	const step = values.length > 1 ? width / (values.length - 1) : 0;
	return values.map((v, i) => ({ x: i * step, y: span === 0 ? height / 2 : height - ((v - min) / span) * height }));
}

/** A gauge needle's angle in degrees from straight up, swept over `sweep`, pinned at both stops. */
export function gaugeAngle(value: number, min: number, max: number, sweep = 240): number {
	const f = max === min ? 0 : Math.max(0, Math.min(1, (value - min) / (max - min)));
	return -sweep / 2 + f * sweep;
}

/** Tally marks in groups of five (four strokes and one struck through), the last group partial. */
export function tallyGroups(count: number): number[] {
	const out: number[] = [];
	for (let left = Math.max(0, Math.floor(count)); left > 0; left -= 5) out.push(Math.min(5, left));
	return out;
}

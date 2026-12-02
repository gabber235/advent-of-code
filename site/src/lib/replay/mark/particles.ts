/**
 * Particles' pure part, simulated straight ahead for chaos: sparks, snow and scraps thrown from a point.
 * Positions are in cells, speeds in cells per second, times in ms. Air slows the sideways drift while
 * gravity pulls down, so every particle flies on an arc.
 */
import type { Point } from '../motion/motion';

export interface Particle extends Point {
	vx: number;
	vy: number;
	/** When it was thrown, ms. */
	born: number;
	/** How long it lives, ms. */
	life: number;
	/** Pull downward, cells per second squared. */
	gravity: number;
	/** Size in cells. */
	size: number;
	/** Sideways sway in cells, for snow. */
	sway?: number;
	/** A phase, so flakes do not sway or spin together. */
	phase?: number;
	color?: string;
}

/** Air drag on sideways speed, per second. */
const DRAG = 1.4;

/** Where a particle is at `time`, how visible (fading over the last third of its life), and its spin; null outside its life. */
export function particleAt(p: Particle, time: number) {
	const ms = time - p.born;
	if (ms < 0 || ms > p.life) return null;
	const a = ms / 1000;
	const drift = (p.vx * (1 - Math.exp(-DRAG * a))) / DRAG;
	const sway = p.sway ? p.sway * Math.sin(a * 2.4 + (p.phase ?? 0)) : 0;
	const t = ms / p.life;
	return {
		x: p.x + drift + sway,
		y: p.y + p.vy * a + (p.gravity * a * a) / 2,
		alpha: t < 2 / 3 ? 1 : Math.max(0, 1 - (t - 2 / 3) * 3) ** 1.5,
		spin: (p.vx * a * 120 + (p.phase ?? 0) * 57) % 360,
		t
	};
}

/** A small seeded random source (mulberry32), so a replay throws the same sparks every time. */
export function seeded(seed: number) {
	let s = seed >>> 0;
	return () => {
		s = (s + 0x6d2b79f5) >>> 0;
		let r = Math.imul(s ^ (s >>> 15), 1 | s);
		r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
		return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
	};
}

export interface BurstOptions {
	seed?: number;
	/** Launch speed, cells per second; each particle gets 60% to 100% of it. */
	speed?: number;
	/** How wide the fan is around straight up, radians (at most 0.9 pi, so all go up). */
	spread?: number;
	gravity?: number;
	life?: number;
	size?: number;
	born?: number;
	colors?: readonly string[];
}

/** `count` particles thrown upward from `origin` in a fan, for sparks and scraps. */
export function burst(origin: Point, count: number, { seed = 1, speed = 6, spread = 2.2, gravity = 18, life = 900, size = 0.25, born = 0, colors }: BurstOptions = {}): Particle[] {
	const rand = seeded(seed);
	return Array.from({ length: count }, (_, i) => {
		const angle = -Math.PI / 2 + (rand() - 0.5) * Math.min(spread, Math.PI * 0.9);
		const v = speed * (0.6 + 0.4 * rand());
		return {
			x: origin.x,
			y: origin.y,
			vx: Math.cos(angle) * v,
			vy: Math.sin(angle) * v,
			born,
			life: life * (0.7 + 0.3 * rand()),
			gravity,
			size,
			phase: rand() * Math.PI * 2,
			...(colors?.length && { color: colors[i % colors.length] })
		};
	});
}

/** `count` snowflakes drifting down a `w` cell wide strip from `top`, swaying, born over `span` ms. */
export function snowfall(w: number, top: number, count: number, { seed = 1, span = 4000, fall = 1.6, life = 5000, size = 0.2, born = 0 } = {}): Particle[] {
	const rand = seeded(seed);
	return Array.from({ length: count }, () => ({
		x: rand() * w,
		y: top,
		vx: 0,
		vy: fall * (0.7 + 0.6 * rand()),
		born: born + rand() * span,
		life: life * (0.8 + 0.4 * rand()),
		gravity: 0,
		size: size * (0.6 + 0.8 * rand()),
		sway: 0.3 + 0.4 * rand(),
		phase: rand() * Math.PI * 2
	}));
}

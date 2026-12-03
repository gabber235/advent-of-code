import type { Beat } from './replay/surface/beat.js';

/**
 * The year story: one wordless ASCII beat per solved day, made by the story artist in
 * `src/extras/<year>/story/<day>.ts`. Each module's exports form a `Beat`. The year page shows the
 * newest and can play them all in order.
 */

export interface StoryBeat {
	day: number;
	beat: Beat;
}

/** Looks beats up in a glob map keyed by `/src/extras/<year>/story/<day>.ts`, oldest day first. */
export function storyFrom(modules: Record<string, unknown>): (year: number) => StoryBeat[] {
	return (year) =>
		Object.entries(modules)
			.flatMap(([path, module]) => {
				const match = path.match(/^\/src\/extras\/(\d+)\/story\/(\d+)\.ts$/);
				return match && Number(match[1]) === year ? [{ day: Number(match[2]), beat: module as Beat }] : [];
			})
			.sort((a, b) => a.day - b.day);
}

export const story = storyFrom(import.meta.glob('/src/extras/*/story/*.ts', { eager: true }));

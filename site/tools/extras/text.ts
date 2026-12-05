/**
 * A frame as text (`--text <sel>`): the element's text, then its colours. Each colour gets a letter, with
 * its resolved value and the site palette token it is (`--cool-c`) or is nearest to (`~--cool-c`); a
 * preformatted block (an ASCII scene) is printed again with each character replaced by its colour's
 * letter, so every line of the grid sits under the same line of text.
 */
import type { TextColours } from './probe.ts';

const pct = (a: number) => `${Math.round(a * 100)}%`;

export function textFrame(t: number | string, text: string | null | undefined, colours: TextColours | null | undefined): string {
	const lines = [`--- ${typeof t === 'string' ? t : `${Math.round(t)} ms`} ---`];
	if (text === null || text === undefined) return [...lines, '(no element)', ''].join('\n');
	lines.push(text.replace(/\n$/, ''));
	if (!colours) return [...lines, ''].join('\n');
	if (colours.swatches.length) {
		lines.push('colours:');
		const tokenWidth = Math.max(0, ...colours.swatches.map((s) => (s.token ? s.token.length + (s.exact ? 0 : 1) : 1)));
		for (const s of colours.swatches) {
			const token = s.token ? `${s.exact ? '' : '~'}${s.token}` : '-';
			const uses = [s.tone ? `tone ${s.tone}` : '', s.chars ? `${s.chars} chars` : '', s.shapes ? `${s.shapes} shapes` : ''].filter(Boolean).join(', ');
			lines.push(`  ${s.key}  ${s.hex}${s.alpha < 1 ? ` ${pct(s.alpha).padStart(4)}` : '     '}  ${token.padEnd(tokenWidth)}  ${uses}`.trimEnd());
		}
	}
	if (colours.grid !== null) lines.push('colour grid:', colours.grid);
	if (colours.texts.length) {
		lines.push('text colours:');
		for (const x of colours.texts) lines.push(`  ${x.key}  ${x.el}  "${x.s}"`);
	}
	if (colours.shapes.length) {
		lines.push('shape colours:');
		for (const x of colours.shapes) lines.push(`  ${x.key}  ${x.el}${x.count > 1 ? ` x${x.count}` : ''}`);
	}
	return [...lines, ''].join('\n');
}

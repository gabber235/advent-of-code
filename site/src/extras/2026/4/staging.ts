import { band, enter, fill, leave, phase, slot, staging } from '#lib/replay/stage/index.js';

/**
 * Day 4 on stage: the port's old printer learns each barcode. Part 1 reads the input a line at a time
 * (the sequence is lazy): the line rolls up on the quay as a container and its characters land on it
 * as bars; the barcode feeds into the printer and folds into rows `size` wide under a row of ink
 * cartridges; the carriage walks it bar by bar, filling empty cartridges, clicking on a match and
 * jamming on a clash, which refolds the paper one bar wider. `return size` snips the strip and its
 * tag drops onto the container; `sumOf` adds the tags. Part 2 joins the lines into one ribbon and
 * measures it the same way. The input is a band on top, its lines set in blocks side by side when
 * they are many, so its characters stay large enough to read and to see the line being read light.
 */
/**
 * Part 2's finish opens on `return size` (41), the one return its single barcode makes, and holds
 * through `.minPatternLength()` (53). It cannot open on 53: the join runs on that line too, and a
 * phase opens on the first step of a later phase's line.
 */
const MEASURE = [26, 27, 28, 29, 30, 31, 32, 33, 36, 37];

export default staging({
	slots: [slot('source', band('top', 0.24, 96, 140), band('top', 0.3, 84, 120)), slot('quay', band('bottom', 0.22, 64, 132), band('bottom', 0.2, 54, 70)), fill('main')],
	phases: [
		phase(
			'barcodes',
			{ part: 1, lines: [48] },
			[enter('input', 'input', 'source'), enter('yard', 'yard', 'quay', { bind: null, from: 'input' }), enter('printer', 'printer', 'main', { bind: null, from: 'input' })],
			{ watch: ['size', 'index', 'color', 'patternColor', 'sumOf'] }
		),
		phase('return', { part: 1, lines: [47] }, [leave('input'), enter('result', 'result', 'source', { bind: 'sumOf', from: 'yard' })], { watch: ['sumOf'] }),
		phase('join', { part: 2, lines: [53] }, [leave('result'), leave('yard'), enter('input', 'input', 'source')], { watch: ['it', 'it.toColor()'] }),
		phase('measure', { part: 2, lines: MEASURE }, [leave('input')], { watch: ['size', 'index', 'color', 'patternColor'] }),
		phase('return', { part: 2, lines: [41] }, [enter('result', 'result', 'source', { bind: 'minPatternLength()', from: 'printer' })], { watch: ['minPatternLength()'] })
	]
});

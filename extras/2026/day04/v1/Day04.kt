package day04

import aoc.solve
// An input this short is an example: traced bar by bar, colours, sizes and answers shown. A longer one is the // trace
// developer's: three barcodes, one per third of the input, of 4, 5 and 6 bars (short first, so its bar by bar try is // trace
// quick), each with a gap and two inks or more (so size 1 jams and the paper refolds), are traced with their colours // trace
// hidden (gaps shown), the rest only as the share read at the end; part 2 records only how far each attempt got as a whole percent of the strip, // trace
// never its size. A size tried for the first time plays bar by bar: up to five in a one line example (one barcode, // trace
// watched in full), only the first otherwise (the first barcode's size 1). Every other try records one step // trace
// per fold: how far the carriage got along it and the cartridges after it, and the jam if it jams. // trace
fun small(input: String) = input.length <= 200 // trace
var example = true // trace
var part = 0 // trace
var detail = true // trace
var lines = 0 // trace
var barcodes = 0 // trace
var sum = 0 // trace
var fold = 0 // trace
var bars = 0 // trace
var reach = -1 // trace
var full = true // trace
var filled = false // trace
val seen = mutableSetOf<Int>() // trace
val sampled = mutableListOf<Int>() // trace
var text = "" // trace
// A colour as the replay may show it: itself on an example, a hidden block on the developer's input (a gap stays null). // trace
fun ink(color: Color?): Any? = if (example || color == null) color else mapOf("hidden" to true, "width" to 1) // trace
fun begin(input: String, number: Int) { // trace
    example = small(input); part = number; detail = example; barcodes = 0; sum = 0; reach = -1; seen.clear(); sampled.clear() // trace
    text = input; lines = input.lines().size; bars = input.count { it != '\n' } // trace
} // trace
// Part 1 reads one line at a time (the sequence is lazy): the line's barcode, bar by bar, as `line.map` built it. // trace
fun read(barcode: Barcode) { // trace
    val length = barcode.colors.size // trace
    detail = example || (barcodes * 3 / lines == sampled.size && length == 4 + sampled.size && null in barcode.colors && barcode.colors.filterNotNull().distinct().size >= 2) // trace
    if (detail && !example) sampled += length // trace
    barcodes++ // trace
    if (!detail) return // trace
    trace(line = 48) { mapOf("line" to barcodes - 1, "bars" to barcode.colors.size) + (if (example && barcodes == 1) mapOf("input" to text) else emptyMap()) } // trace
    barcode.colors.forEachIndexed { i, it -> // trace
        trace(line = 48) { mapOf("it" to (if (example) (it?.name?.first()?.lowercaseChar() ?: '?') else null), "it.toColor()" to ink(it), "line.map" to barcode.colors.take(i + 1).map(::ink)) } // trace
    } // trace
} // trace
// What `return size` hands on: in part 1 `sumOf` adds it; on the developer's input only a share read shows. // trace
fun done(size: Int) { // trace
    if (part == 1) { // trace
        sum += size // trace
        if (detail) trace(line = 49) { mapOf("sumOf" to sum.takeIf { example }, "read" to barcodes * 100 / lines) } // trace
        else if (barcodes == lines) trace(line = 49) { mapOf("read" to barcodes * 100 / lines) } // trace
    } else if (!example) trace(line = 41) { mapOf("size" to null, "reach" to 100) } // trace
} // trace
// Whether this try plays bar by bar: a size not seen before in the run, while the run's allowance of such tries lasts. // trace
fun attempt(size: Int) { // trace
    full = detail && size !in seen && seen.size < (if (example && lines == 1) 5 else 1) // trace
    if (full) seen += size // trace
} // trace
// One step for a whole fold of a try not played bar by bar: the bars walked, the last one, and the cartridges after it. // trace
// Only a fold that changes something is recorded (it fills a cartridge or jams), and a try's last fold before the snip; // trace
// over the folds between, the carriage returns from one recorded fold straight to the next. // trace
fun swept(walked: Int, color: Color?, pattern: Array<Color?>, jams: Boolean, last: Boolean = false) { // trace
    if (!detail || full || !(jams || filled || last)) return // trace
    trace(line = 28) { mapOf("fold" to fold - 1, "index" to walked - 1, "color" to ink(color), "patternColor" to ink(color?.let { pattern[walked - 1] }), "pattern" to pattern.map(::ink), "swept" to walked, "jams" to jams) } // trace
} // trace
// Part 2 on the developer's input: a jam is recorded only when it reaches a new whole percent of the strip. // trace
fun jam(size: Int, index: Int) { // trace
    val percent = ((fold - 1) * size + index) * 100 / bars // trace
    if (percent <= reach) return // trace
    reach = percent // trace
    trace(line = 37) { mapOf("size" to null, "index" to null, "color" to null, "patternColor" to null, "reach" to percent) } // trace
} // trace
// Part 2 joins the lines: each line break dropped by `filter`, then each character mapped to its colour. // trace
fun join(input: String) { // trace
    if (!example) { // trace
        for (share in 10..100 step 10) trace(line = 53) { mapOf("it" to null, "it.toColor()" to null, "joined" to share) } // trace
        return // trace
    } // trace
    input.withIndex().filter { it.value == '\n' }.forEachIndexed { k, (at, _) -> trace(line = 53) { mapOf("it" to "\n", "at" to at, "dropped" to k + 1) + (if (k == 0) mapOf("input" to input) else emptyMap()) } } // trace
    val colors = input.filter { it != '\n' }.map { it.toColor() } // trace
    input.filter { it != '\n' }.forEachIndexed { i, it -> trace(line = 53) { mapOf("it" to it, "it.toColor()" to colors[i], "map" to colors.take(i + 1)) } } // trace
} // trace

enum class Color {
    RED, ORANGE, YELLOW, GREEN, BLUE, VIOLET
}

fun Char.toColor(): Color? = when (this) {
    'r' -> Color.RED
    'o' -> Color.ORANGE
    'y' -> Color.YELLOW
    'g' -> Color.GREEN
    'b' -> Color.BLUE
    'v' -> Color.VIOLET
    '?' -> null
    else -> throw IllegalArgumentException("Invalid input: '$this'")
}

@JvmInline
value class Barcode(
    val colors: List<Color?>,
)

fun Barcode.minPatternLength(): Int {
    loop@for (size in 1 .. colors.size) {
        fold = 0 // trace
        attempt(size) // trace
        if (detail) trace(line = 26) { mapOf("size" to size) } // trace
        val pattern = Array<Color?>(size) { null }
        if (detail) trace(line = 27) { mapOf("pattern" to pattern.map(::ink)) } // trace
        colors.chunked(size).forEach { slice ->
            fold++; filled = false // trace
            if (full) trace(line = 28) { mapOf("fold" to fold - 1) } // trace
            slice.withIndex().forEach slice@{ (index, color) ->
                if (full) trace(line = 29) { mapOf("index" to index, "color" to ink(color)) } // trace
                if (full) trace(line = 30) { mapOf("color == null" to (color == null)) } // trace
                if (color == null) return@slice
                val patternColor = pattern[index]
                if (full) trace(line = 31) { mapOf("patternColor" to ink(patternColor)) } // trace
                if (full) trace(line = 32) { mapOf("patternColor == null" to (patternColor == null)) } // trace
                if (patternColor == null) {
                    pattern[index] = color
                    filled = true // trace
                    if (full) trace(line = 33) { mapOf("pattern" to pattern.map(::ink)) } // trace
                    return@slice
                }
                if (full) trace(line = 36) { mapOf("patternColor != color" to (patternColor != color)) } // trace
                if (patternColor != color) {
                    swept(index + 1, color, pattern, true) // trace
                    if (detail) trace(line = 37) { mapOf("pattern" to pattern.map(::ink)) } // trace
                    if (part == 2 && !example) jam(size, index) // trace
                    continue@loop
                }
            }
            swept(slice.size, slice.last(), pattern, false, fold * size >= colors.size) // trace
        }
        if (detail) trace(line = 41) { mapOf("size" to size) } // trace
        done(size) // trace
        return size
    }
    throw IllegalStateException("For Barcode `$this` it could not determine pattern length")
}

fun part1(input: String): Int {
    begin(input, 1) // trace
    return input.lineSequence()
        .map { line -> Barcode(line.map { it.toColor() }) }
        .onEach { read(it) } // trace
        .sumOf { it.minPatternLength() }
        .also { trace(line = 47) { mapOf("sumOf" to it.takeIf { example }) } } // trace
}

fun part2(input: String): Int {
    begin(input, 2) // trace
    join(input) // trace
    return Barcode(input.filter { it != '\n' }.map { it.toColor() }).minPatternLength()
        .also { trace(line = 53) { mapOf("minPatternLength()" to it.takeIf { example }) } } // trace
}

fun main() = solve(4)

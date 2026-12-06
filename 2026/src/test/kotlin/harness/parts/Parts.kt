package harness.parts

import aoc.Source

// A day file's two shapes of part, for SourceTest: part 1 takes only the input, part 2 also asks which input it solves.

fun part1(input: String): Any? = input.length

fun part2(input: String, source: Source): Any? = "$input on $source"

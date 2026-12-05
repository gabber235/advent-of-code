package aoc.harness

import aoc.Input
import kotlin.system.exitProcess

/** The `aoc` command. `aoc test` is not here: the root devenv.nix runs it as the Gradle tests. */
fun main(args: Array<String>) {
    try {
        when (val command = Command.parse(args.toList(), Puzzle.today())) {
            Command.Help -> help()
            is Command.New -> newDay(Puzzle(command.day))
            is Command.Run -> {
                val puzzle = Puzzle(command.day)
                val bothSolved = runSolution(puzzle.solution(command.version), command.parts, if (command.examplesOnly) Input.Examples else Input.All)
                hintExtras(puzzle, bothSolved && command.parts.size == Part.entries.size && !command.examplesOnly)
            }
            is Command.Split -> splitExample(Puzzle(command.day))
            is Command.Version -> newVersion(Puzzle(command.day))
            is Command.Bench -> bench(Puzzle(command.day), command.parts, command.detail)
            Command.BenchAll -> benchAll()
            Command.Export -> export()
            is Command.Profile -> profile(Puzzle(command.day).solution(command.version), command.parts)
            is Command.Child -> runJob(command.job)
            is Command.Trace -> traceDay(Puzzle(command.day))
            is Command.Extras -> makeExtras(Puzzle(command.day))
        }
    } catch (e: HarnessError) {
        println()
        printFailure(e)
        println()
        exitProcess(1)
    }
}

private fun help() {
    header("aoc", "Advent of Code $YEAR")
    for (spec in CommandSpec.entries) {
        println("    " + "aoc ${spec.command.bold()} ${spec.arguments.dim()}".padEndVisible(40) + spec.description)
    }
    println()
    println("    " + "The day defaults to today's puzzle, and the version to the newest.".dim())
    println()
}

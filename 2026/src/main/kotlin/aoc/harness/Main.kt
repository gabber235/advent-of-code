package aoc.harness

import kotlin.system.exitProcess

/** The `aoc` command. `aoc test` is not here: devenv.nix runs it as the Gradle tests. */
fun main(args: Array<String>) {
    try {
        when (val command = Command.parse(args.toList(), Puzzle.today())) {
            Command.Help -> help()
            is Command.New -> newDay(Puzzle(command.day))
            is Command.Run -> runSolution(Puzzle(command.day).solution(command.version), command.parts, command.examplesOnly)
            is Command.Split -> splitExample(Puzzle(command.day))
            is Command.Version -> newVersion(Puzzle(command.day))
            is Command.Bench -> bench(Puzzle(command.day), command.parts, command.detail)
            Command.BenchAll -> benchAll()
            is Command.Profile -> profile(Puzzle(command.day).solution(command.version), command.parts)
            is Command.Child -> runJob(command.job)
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
    val commands = listOf(
        "new" to "[day]" to "create days/dayNN/ and download the input",
        "run" to "[day] [-p 1|2] [-v N] [-e]" to "run a day; -e runs only the examples",
        "split" to "[day]" to "give each part its own example file",
        "version" to "[day]" to "copy the newest solution into a new version to rewrite",
        "bench" to "[day|all] [-p 1|2] [-d]" to "time the real input; -d adds min, max, runs",
        "profile" to "[day] [-p 1|2] [-v N]" to "open a flame graph of where a part spends its time",
        "test" to "" to "check every day against its expected.toml",
    )
    for ((usage, description) in commands) {
        val (name, args) = usage
        println("    " + "aoc ${name.bold()} ${args.dim()}".padEndVisible(40) + description)
    }
    println()
    println("    " + "The day defaults to today's puzzle, and the version to the newest.".dim())
    println()
}

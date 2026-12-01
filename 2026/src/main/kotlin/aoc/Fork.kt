package aoc

import java.lang.management.ManagementFactory

/**
 * Fresh JVMs for measuring. Each benchmark runs in its own JVM, so the JIT tunes the code for that
 * part and version only; in a shared JVM, whatever ran first shapes how shared code (Grid, Point,
 * lambdas) is compiled for everything after it.
 *
 * A child reports back through stdout lines that start with [MARK]. Every other line, such as
 * debug output from a solution, is dropped.
 */
internal object Fork {
    private const val MARK = "@@aoc\t"

    /** Starts this program in a new JVM with the same JVM options and classpath. */
    fun start(command: String, args: List<String>, jvmOptions: List<String> = emptyList()): Process {
        val java = ProcessHandle.current().info().command().orElse("java")
        // Leave out debugger and IDE agents; the child should run as plain as possible.
        val inherited = ManagementFactory.getRuntimeMXBean().inputArguments
            .filterNot { it.startsWith("-agentlib") || it.startsWith("-javaagent") || it.startsWith("-Daoc.") }
        val cmd = listOf(java) + inherited + jvmOptions +
            listOf("-cp", System.getProperty("java.class.path"), "aoc.MainKt", command) + args
        return ProcessBuilder(cmd).directory(Puzzle.root).redirectError(ProcessBuilder.Redirect.INHERIT).start()
    }

    /** Runs a child to the end and returns its reports, each split into fields. */
    fun run(command: String, args: List<String>, jvmOptions: List<String> = emptyList()): List<List<String>> {
        val process = start(command, args, jvmOptions)
        val reports = process.inputStream.bufferedReader().useLines { lines -> lines.mapNotNull(::parse).toList() }
        process.waitFor()
        return reports
    }

    /** Turns a child's stdout line into fields, or null when it is not a report. */
    fun parse(line: String): List<String>? = if (line.startsWith(MARK)) line.removePrefix(MARK).split('\t') else null

    /** Called in the child: sends one report to the parent. */
    fun report(vararg fields: Any?) {
        println(MARK + fields.joinToString("\t") { it.toString().replace(Regex("""[\t\r\n]+"""), " ") })
        System.out.flush()
    }
}

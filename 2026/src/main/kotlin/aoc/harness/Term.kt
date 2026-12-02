package aoc.harness

import java.io.OutputStream
import java.io.PrintStream
import java.util.Locale
import kotlin.concurrent.thread
import kotlin.math.roundToInt
import kotlin.time.Duration
import kotlin.time.Duration.Companion.milliseconds
import kotlin.time.Duration.Companion.seconds
import kotlin.time.TimeSource

// Everything the harness prints goes through here: colors, alignment, bars, number formats, and the
// live progress line.

/** Colors, unless `NO_COLOR` is set (no-color.org). Not tied to a terminal: the IntelliJ run console renders them too. */
val COLORS = System.getenv("NO_COLOR").isNullOrEmpty()

/** Redrawing a line in place needs a real terminal; elsewhere progress is simply not shown. */
private val LIVE = System.console()?.isTerminal == true

enum class Tone(val code: Int) {
    Bold(1),
    Dim(2),
    Red(31),
    Green(32),
    Yellow(33),
    Blue(94),
    Magenta(35),
    Cyan(36),
}

private val ANSI = Regex("\u001b\\[[0-9;]*m")

fun String.styled(vararg tones: Tone, colors: Boolean = COLORS): String =
    if (!colors || tones.isEmpty() || isEmpty()) this else "\u001b[${tones.joinToString(";") { "${it.code}" }}m$this\u001b[0m"

fun String.bold() = styled(Tone.Bold)
fun String.dim() = styled(Tone.Dim)
fun String.red() = styled(Tone.Red)
fun String.green() = styled(Tone.Green)
fun String.yellow() = styled(Tone.Yellow)
fun String.cyan() = styled(Tone.Cyan)
fun String.magenta() = styled(Tone.Magenta)

fun String.visibleLength() = replace(ANSI, "").length
fun String.padEndVisible(width: Int) = this + " ".repeat((width - visibleLength()).coerceAtLeast(0))
fun String.padStartVisible(width: Int) = " ".repeat((width - visibleLength()).coerceAtLeast(0)) + this

private val PARTIAL_BLOCKS = listOf("", "▏", "▎", "▍", "▌", "▋", "▊", "▉")

/** A horizontal bar [fraction] of [cells] wide, in eighths of a cell. Any value above zero shows at least an eighth. */
fun bar(fraction: Double, cells: Int): String {
    if (fraction <= 0) return ""
    val eighths = (fraction.coerceAtMost(1.0) * cells * 8).roundToInt().coerceAtLeast(1)
    return "█".repeat(eighths / 8) + PARTIAL_BLOCKS[eighths % 8]
}

/**
 * Three significant digits and a unit: 450 ns, 89.0 µs, 412 µs, 1.23 ms, 2.50 s. The unit is chosen
 * after rounding, so 999.6 µs shows as 1.00 ms, not 1000 µs.
 */
fun Duration.pretty(): String {
    val nanos = inWholeNanoseconds
    return when {
        nanos < 1_000 -> "$nanos ns"
        nanos < 999_500 -> "${significant(nanos / 1e3)} µs"
        nanos < 999_500_000 -> "${significant(nanos / 1e6)} ms"
        else -> "${significant(nanos / 1e9)} s"
    }
}

/** Three significant digits for a value from 1 to 999.5; the cut-offs sit where rounding would add a digit. */
private fun significant(value: Double) = when {
    value < 9.995 -> "%.2f".format(Locale.ROOT, value)
    value < 99.95 -> "%.1f".format(Locale.ROOT, value)
    else -> "%.0f".format(Locale.ROOT, value)
}

/** Green when fast, yellow when noticeable, red when slow. */
fun Duration.speedTone(): Tone = when {
    this < 10.milliseconds -> Tone.Green
    this < 1.seconds -> Tone.Yellow
    else -> Tone.Red
}

fun Duration.prettyColored() = pretty().styled(speedTone())

/** A byte count: 512 B, 12.3 KB, 4.1 MB. */
fun bytes(count: Long): String = when {
    count < 1_000 -> "$count B"
    count < 1_000_000 -> "%.1f KB".format(Locale.ROOT, count / 1e3)
    count < 1_000_000_000 -> "%.1f MB".format(Locale.ROOT, count / 1e6)
    else -> "%.2f GB".format(Locale.ROOT, count / 1e9)
}

/** A count in short form: 950, 12k, 3.4M. */
fun shortCount(value: Double): String = when {
    value < 999.5 -> "%.0f".format(Locale.ROOT, value)
    value < 999_500 -> "%.0fk".format(Locale.ROOT, value / 1e3)
    else -> "%.1fM".format(Locale.ROOT, value / 1e6)
}

/** Opens a block of output: `✦ Day 1  v3`. */
fun header(title: String, subtitle: String? = null) {
    println()
    println("  ${"✦ $title".styled(Tone.Blue, Tone.Bold)}" + (subtitle?.let { "  ${it.dim()}" } ?: ""))
    println()
}

/** A failure the developer can act on, with its hint below it, each line of the hint indented. */
fun printFailure(error: HarnessError, indent: String = "    ") {
    println("$indent${"✗ ${error.message}".red()}")
    error.hint?.lines()?.forEach { println("$indent  ${it.dim()}") }
}

/**
 * A spinner with a status after [prefix], redrawn in place while work runs and erased when it is
 * done, so the result can take its place. On anything but a real terminal it prints nothing.
 *
 * While it runs it owns stdout and stderr: other output, such as a solution's debug prints or a
 * child JVM's errors, first erases the spinner, and the spinner waits while such a line is unfinished.
 */
class Progress(private val prefix: String, status: String) : AutoCloseable {
    private val clock = TimeSource.Monotonic
    private val lock = Any()
    private val out = System.out
    private val err = System.err

    @Volatile private var status = status
    @Volatile private var seconds: Double? = null
    @Volatile private var since = clock.markNow()
    @Volatile private var running = true

    /** Guarded by [lock]: whether the spinner is on screen, and whether other output left a line unfinished. */
    private var drawn = false
    private var lineOpen = false

    private val painter = if (!LIVE) null else {
        System.setOut(PrintStream(Guard(out), true, Charsets.UTF_8))
        System.setErr(PrintStream(Guard(err), true, Charsets.UTF_8))
        thread(isDaemon = true, name = "progress") {
            var frame = 0
            while (running) {
                synchronized(lock) {
                    if (!lineOpen) {
                        out.print("\r\u001b[2K$prefix${SPINNER[frame++ % SPINNER.size].cyan()} ${describe().cyan()}")
                        out.flush()
                        drawn = true
                    }
                }
                Thread.sleep(80)
            }
        }
    }

    /** Shows a new status; with [seconds], also how far into that many seconds it is. */
    fun update(status: String, seconds: Double? = null) {
        this.status = status
        this.seconds = seconds
        since = clock.markNow()
    }

    private fun describe(): String {
        val total = seconds ?: return status
        val elapsed = since.elapsedNow().inWholeMilliseconds / 1000.0
        return "%s  %.1fs / %.0fs".format(Locale.ROOT, status, elapsed.coerceAtMost(total), total)
    }

    private fun erase() {
        if (!drawn) return
        out.print("\r\u001b[2K")
        out.flush()
        drawn = false
    }

    /** Passes output on to [target] after erasing the spinner. */
    private inner class Guard(private val target: PrintStream) : OutputStream() {
        override fun write(byte: Int) = write(byteArrayOf(byte.toByte()), 0, 1)

        override fun write(bytes: ByteArray, offset: Int, length: Int) {
            if (length == 0) return
            synchronized(lock) {
                erase()
                target.write(bytes, offset, length)
                target.flush()
                lineOpen = bytes[offset + length - 1] != '\n'.code.toByte()
            }
        }
    }

    override fun close() {
        running = false
        painter?.join()
        if (painter != null) {
            synchronized(lock) { erase() }
            System.setOut(out)
            System.setErr(err)
        }
    }

    private companion object {
        val SPINNER = listOf("⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏")
    }
}

inline fun <T> withProgress(prefix: String, status: String, block: (Progress) -> T): T = Progress(prefix, status).use(block)

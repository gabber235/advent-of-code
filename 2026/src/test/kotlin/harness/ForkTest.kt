package harness

import aoc.harness.Fork
import aoc.harness.Job
import aoc.harness.Part
import aoc.harness.Distribution
import aoc.harness.Histogram
import aoc.harness.Report
import aoc.harness.SectionStat
import aoc.harness.Timing
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import kotlin.time.Duration.Companion.microseconds
import kotlin.time.Duration.Companion.milliseconds

class ForkTest {
    @Test
    fun everyReportSurvivesTheTripThroughStdout() {
        val reports = listOf(
            Report.Phase("measuring", 3.0),
            Report.Phase("warming up", null),
            Report.Timed(Timing(81.microseconds, 75.microseconds, 90.microseconds, 70.microseconds, 21.milliseconds, 34_324, 220_900)),
            Report.Timed(Timing(81.microseconds, 75.microseconds, 90.microseconds, 70.microseconds, 21.milliseconds, 5, null)),
            Report.Timed(
                Timing(81.microseconds, 75.microseconds, 90.microseconds, 70.microseconds, 21.milliseconds, 5, null, Distribution(Histogram(70_000, 99_000, listOf(3, 0, 9), 2), 80_000, 82_000, listOf(900_000, 120_000, 81_000))),
            ),
            Report.Sectioned(runs = 12, total = 3.milliseconds, stats = listOf(SectionStat("parse\tthe input", 1.milliseconds, 12), SectionStat("search", 2.milliseconds, 2_400))),
            Report.Ready,
            Report.NotWritten,
            Report.Failed("answered 3,\nexpected 4"),
        )
        for (report in reports) {
            val expected = if (report is Report.Failed) Report.Failed("answered 3, expected 4") else if (report is Report.Sectioned) {
                report.copy(stats = report.stats.map { it.copy(name = it.name.replace('\t', ' ')) })
            } else report
            assertEquals(expected, Report.decode(report.encode()))
        }
    }

    @Test
    fun otherOutputIsNotAReport() {
        assertNull(Report.decode("debug output from a solution"))
    }

    @Test
    fun jobsSurviveTheTripThroughArguments() {
        for (kind in Job.Kind.entries) {
            val job = Job(kind, 12, Part.Two, 3)
            assertEquals(job, Job.parse(job.args()))
        }
    }

    @Test
    fun childJvmsStartTheRealMainClass() {
        Class.forName(Fork.MAIN_CLASS).getMethod("main", Array<String>::class.java)
    }
}

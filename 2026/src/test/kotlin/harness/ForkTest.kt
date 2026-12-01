package harness

import aoc.harness.Job
import aoc.harness.Part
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
        for (job in listOf(Job.Measure(1, Part.Two, 3), Job.Sections(4, Part.One, 1), Job.Profile(12, Part.Two, 2))) {
            assertEquals(job, Job.parse(job.args()))
        }
    }
}

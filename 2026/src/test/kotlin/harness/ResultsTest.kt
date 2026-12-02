package harness

import aoc.harness.DayResult
import aoc.harness.Distribution
import aoc.harness.Histogram
import aoc.harness.Part
import aoc.harness.PartResult
import aoc.harness.Report
import aoc.harness.SectionStat
import aoc.harness.Timing
import aoc.harness.VersionResult
import aoc.harness.json
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import java.time.Instant
import kotlin.time.Duration.Companion.microseconds
import kotlin.time.Duration.Companion.milliseconds
import kotlin.time.Duration.Companion.nanoseconds

class ResultsTest {
    private val timing = Timing(
        median = 48_100.nanoseconds,
        p25 = 47_000.nanoseconds,
        p75 = 49_000.nanoseconds,
        min = 45_000.nanoseconds,
        max = 130.microseconds,
        runs = 4_200,
        allocated = 1_200,
    )

    private fun day(vararg versions: VersionResult) =
        DayResult(year = 2026, day = 2, versions = versions.toList(), at = Instant.parse("2026-12-02T06:10:00Z"), runtime = "jvm 25")

    @Test
    fun aTimedPartCarriesEveryNumberAndItsSectionShares() {
        val sections = Report.Sectioned(runs = 10, total = 2.milliseconds, stats = listOf(SectionStat("parse", 1_500.microseconds, 10), SectionStat("search", 500.microseconds, 2_400)))
        val result = day(VersionResult(1, "2026/days/day02/Day02.kt", mapOf(Part.One to PartResult.Timed(timing, sections), Part.Two to PartResult.Timed(timing.copy(allocated = null), null))))

        assertEquals(
            """{"schema":1,"year":2026,"day":2,"run":{"at":"2026-12-02T06:10:00Z","runtime":"jvm 25"},""" +
                """"solutions":[{"id":"kotlin","language":"kotlin","versions":[{"version":1,"source":"2026/days/day02/Day02.kt","parts":[""" +
                """{"part":1,"status":"timed","median_ns":48100,"p25_ns":47000,"p75_ns":49000,"min_ns":45000,"max_ns":130000,"runs":4200,"alloc_bytes":1200,""" +
                """"sections":[{"name":"parse","share":0.75,"calls_per_run":1.0},{"name":"search","share":0.25,"calls_per_run":240.0}]},""" +
                """{"part":2,"status":"timed","median_ns":48100,"p25_ns":47000,"p75_ns":49000,"min_ns":45000,"max_ns":130000,"runs":4200,"alloc_bytes":null,"sections":[]}""" +
                """]}]}]}""",
            result.json(),
        )
    }

    @Test
    fun aTimingWithItsDistributionCarriesTheIntervalHistogramAndWarmup() {
        val distribution = Distribution(Histogram(45_000, 60_000, listOf(4, 1), 1), 48_000, 48_300, listOf(900_000, 50_000))
        val result = day(VersionResult(1, "2026/days/day02/Day02.kt", mapOf(Part.One to PartResult.Timed(timing.copy(distribution = distribution), null))))

        assertEquals(
            """alloc_bytes":1200,"sections":[],"median_ci_ns":[48000,48300],"histogram":{"from_ns":45000,"to_ns":60000,"counts":[4,1],"above":1},"warmup_ns":[900000,50000]}""",
            result.json().substringAfter(""""runs":4200,"""").substringBefore("]}]}]}") + "]}",
        )
    }

    @Test
    fun partsWithoutATimingSayWhy() {
        val result = day(VersionResult(2, "2026/days/day02/v2/Day02.kt", mapOf(Part.One to PartResult.Slow, Part.Two to PartResult.Failed("answered 3, but expected.toml says 4"))))

        val parts = result.json().substringAfter(""""parts":[""").substringBefore("]}]}]}")
        assertEquals(
            """{"part":1,"status":"slow"},{"part":2,"status":"failed","message":"answered 3, but expected.toml says 4"}""",
            parts,
        )
    }

    @Test
    fun aPartNotWrittenYetIsTodo() {
        val result = day(VersionResult(1, "2026/days/day02/Day02.kt", mapOf(Part.One to PartResult.Timed(timing, null), Part.Two to PartResult.NotWritten)))

        assert(result.json().contains("""{"part":2,"status":"todo"}""")) { result.json() }
    }

    @Test
    fun textIsEscaped() {
        val result = day(VersionResult(1, "a\"b\\c", mapOf(Part.One to PartResult.Failed("line 1\nline 2\ttab \u0001"), Part.Two to PartResult.NotWritten)))

        val json = result.json()
        assert(json.contains(""""source":"a\"b\\c"""")) { json }
        assert(json.contains(""""message":"line 1\nline 2\ttab \u0001"""")) { json }
    }
}

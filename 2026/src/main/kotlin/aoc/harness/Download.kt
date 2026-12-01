package aoc.harness

import java.net.URI
import java.net.http.HttpClient
import java.net.http.HttpRequest
import java.net.http.HttpResponse
import java.time.ZoneId
import java.time.ZonedDateTime
import java.time.format.DateTimeFormatter

/**
 * Downloads a puzzle's input into its `input.txt`. Needs the adventofcode.com session cookie, from
 * `AOC_SESSION` or SecretSpec (see secretspec.toml). Fails with a [HarnessError] before the puzzle
 * unlocks, without a session, or on an HTTP error.
 */
fun downloadInput(puzzle: Puzzle) {
    val unlock = ZonedDateTime.of(YEAR, 12, puzzle.day, 0, 0, 0, 0, PUZZLE_ZONE)
    if (ZonedDateTime.now() < unlock) {
        val local = unlock.withZoneSameInstant(ZoneId.systemDefault()).format(DateTimeFormatter.ofPattern("EEE d MMM HH:mm"))
        throw HarnessError("Day ${puzzle.day} unlocks on $local", "The input downloads on the first run after that.")
    }
    val session = System.getenv("AOC_SESSION")?.takeIf { it.isNotBlank() } ?: secretspec("AOC_SESSION")
        ?: throw HarnessError(
            "No Advent of Code session to download the input with",
            "Store it with `secretspec set AOC_SESSION`, or paste the input into ${puzzle.inputFile.relativeTo(Puzzle.root)}.",
        )
    val request = HttpRequest.newBuilder(URI("https://adventofcode.com/$YEAR/day/${puzzle.day}/input"))
        .header("Cookie", "session=$session")
        .header("User-Agent", "personal advent-of-code input downloader (Kotlin)")
        .build()
    val response = try {
        HttpClient.newHttpClient().send(request, HttpResponse.BodyHandlers.ofString())
    } catch (e: java.io.IOException) {
        throw HarnessError("Could not reach adventofcode.com: ${e.message}", cause = e)
    }
    if (response.statusCode() != 200) {
        throw HarnessError("Downloading the input of day ${puzzle.day} gave HTTP ${response.statusCode()}", response.body().trim().take(200))
    }
    puzzle.dir.mkdirs()
    puzzle.inputFile.writeText(response.body())
}

private fun secretspec(name: String): String? = runCatching {
    val process = ProcessBuilder("secretspec", "get", name, "--reason", "download an Advent of Code puzzle input")
        .directory(Puzzle.root)
        .redirectError(ProcessBuilder.Redirect.INHERIT)
        .start()
    process.inputStream.bufferedReader().readText().trim().takeIf { process.waitFor() == 0 && it.isNotEmpty() }
}.getOrNull()

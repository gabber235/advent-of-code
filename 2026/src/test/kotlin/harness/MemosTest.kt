package harness

import aoc.harness.CountingCache
import aoc.harness.Memos
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test

class MemosTest {
    @Test
    fun aNewRunEmptiesEveryCache() {
        val cache = CountingCache<Int, String>("test")
        Memos.newRun()
        cache.set(1, "from the example")
        assertEquals("from the example", cache.get(1))

        Memos.newRun()
        assertNull(cache.get(1), "a value from the previous run leaked into this one")
    }

    @Test
    fun statisticsCoverOnlyTheCurrentRun() {
        val cache = CountingCache<Int, Int>("stats")
        Memos.newRun()
        cache.get(1)
        cache.set(1, 1)
        cache.get(1)
        assertEquals(1, cache.hits)
        assertEquals(1, cache.misses)
        assertEquals(listOf(cache), Memos.used())

        Memos.newRun()
        assertEquals(emptyList<CountingCache<*, *>>(), Memos.used(), "an unused cache is not part of the new run")
    }
}

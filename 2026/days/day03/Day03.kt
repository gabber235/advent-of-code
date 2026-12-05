package day03

import aoc.Grid
import aoc.Point
import aoc.grid
import aoc.solve

enum class Place {
    Ground,
    Tree,
}

fun Char.toPlace(): Place =
    when (this) {
        '.' -> Place.Ground
        '#' -> Place.Tree
        else -> throw IllegalArgumentException("Could not convert")
    }

fun Grid<Place>.isTree(point: Point) = getOrNull(point) == Place.Tree

fun Grid<Place>.treeSquare(
    startPoint: Point,
    size: Int,
): Boolean {
    val places =
        buildList {
            add(startPoint)
            add(startPoint + Point(size, 0))
            add(startPoint + Point(0, size))
            add(startPoint + Point(size, size))
        }
    return places.all { this.isTree(it) }
}

fun Grid<Place>.treeSquares(startPoint: Point): Int {
    val maxSize = minOf(this.width - startPoint.x, this.height - startPoint.y)
    return (1..maxSize).count { treeSquare(startPoint, it) }
}

fun part1(input: String): Any? {
    val grid = input.grid().map { _, ch -> ch.toPlace() }
    return grid.findAll(Place.Tree).sumOf { grid.treeSquares(it) }
}

fun part2(input: String): Any? {
    val grid = input.grid().map { _, ch -> ch.toPlace() }
    return grid.findAll(Place.Tree).sumOf { grid.treeRotatedSquares(it) }
}

fun Grid<Place>.treeSquare(
    startPoint: Point,
    main: Int,
    cross: Int,
): Boolean {
    val places =
        buildList {
            add(startPoint)
            val point2 = startPoint + Point(main, cross)
            add(point2)
            val point3 = point2 + Point(-cross, main)
            add(point3)
            val point4 = point3 + Point(-main, -cross)
            add(point4)
        }
    return places.all { this.isTree(it) }
}

fun Grid<Place>.treeRotatedSquares(startPoint: Point): Int {
    val maxSize = maxOf(this.width - startPoint.x, this.height - startPoint.y)
    var count = 0
    for (size in 1..maxSize) {
        for (main in 1..size) {
            if (treeSquare(startPoint, main, size - main)) {
                count++
            }
        }
    }
    return count
}

fun main() = solve(3)

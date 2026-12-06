plugins {
    kotlin("jvm") version "2.4.21"
    application
}

repositories {
    mavenCentral()
}

// Each day lives in days/dayNN/ next to its inputs; Gradle compiles only the .kt files there.
sourceSets.main {
    kotlin.srcDir("days")
}

dependencies {
    // Memoized recursion that never overflows the stack (MemoizedDeepRecursiveFunction), and parMap.
    implementation("io.arrow-kt:arrow-functions:2.3.0")
    implementation("io.arrow-kt:arrow-fx-coroutines:2.3.0")
    // RangeSet for interval puzzles, permutations and combinations, Multiset counting.
    implementation("com.google.guava:guava:33.8.0-jre")
    // Persistent sets and maps, for search states that branch.
    implementation("org.jetbrains.kotlinx:kotlinx-collections-immutable:0.5.2")
    // Parser combinators, for inputs with a real grammar.
    implementation("me.alllex.parsus:parsus:0.6.1")
    // Graph algorithms: shortest paths, cliques, minimum cut, matching.
    implementation("org.jgrapht:jgrapht-core:1.5.3")
    // Solvers: Z3 for equations over integers, OR-Tools for integer programming.
    implementation("tools.aqua:z3-turnkey:4.14.1")
    implementation("com.google.ortools:ortools-java:9.15.6755")

    testImplementation(platform("org.junit:junit-bom:6.1.3"))
    testImplementation("org.junit.jupiter:junit-jupiter")
    testRuntimeOnly("org.junit.platform:junit-platform-launcher")
}

application {
    mainClass = "aoc.harness.MainKt"
    // Z3 and OR-Tools load native code; this keeps the JDK from warning about it.
    applicationDefaultJvmArgs = listOf("--enable-native-access=ALL-UNNAMED")
}

tasks.named<JavaExec>("run") {
    workingDir = projectDir
    standardInput = System.`in`
}

tasks.test {
    jvmArgs("--enable-native-access=ALL-UNNAMED")
    useJUnitPlatform()
    workingDir = projectDir
    // Name each failing day and part, even with gradle -q.
    testLogging.quiet {
        events("failed")
        exceptionFormat = org.gradle.api.tasks.testing.logging.TestExceptionFormat.FULL
        showStackTraces = false
    }
}

// Traced copies of solutions for the site's replays (docs/extras/roles/replay.md). The harness
// (aoc.harness.TracedSources) checks each copy in ../extras/2026/dayNN/vN/ against its original and
// writes the form that compiles: package under `traced.`, each trace call told its original line.
fun prepareTraced(name: String, yearDir: File, out: Provider<Directory>) = tasks.register<JavaExec>(name) {
    classpath = sourceSets.main.get().runtimeClasspath
    mainClass = "aoc.harness.TracedSources"
    workingDir = yearDir
    args(out.get().asFile.absolutePath)
    inputs.files(fileTree(yearDir.resolve("../extras/2026")), fileTree(yearDir.resolve("days")) { include("**/*.kt") })
    outputs.dir(out)
}

val traced by sourceSets.creating {
    kotlin.srcDir(prepareTraced("prepareTraced", projectDir, layout.buildDirectory.dir("traced")))
    compileClasspath += sourceSets.main.get().output + sourceSets.main.get().compileClasspath
    runtimeClasspath += output + compileClasspath + sourceSets.main.get().runtimeClasspath
}

// Traced copies keep their original's imports, internal harness ones included, so they see main's internals.
kotlin.target.compilations["traced"].associateWith(kotlin.target.compilations["main"])

// Compiles the traced copies and writes the classpath that `aoc trace` (the root devenv.nix) runs the harness
// with, tracing on. Like `aoc` itself, it then runs directly, talking to the real terminal.
tasks.register("installTraced") {
    val classpath = traced.runtimeClasspath
    val file = layout.buildDirectory.file("traced.classpath")
    inputs.files(classpath)
    outputs.file(file)
    doLast { file.get().asFile.writeText(classpath.asPath) }
}

// The fixture year of TraceCommandTest: its traced copies compile into the test classes.
sourceSets.test {
    kotlin.srcDir(prepareTraced("prepareTracedFixtures", file("src/test/fixtures/trace/2026"), layout.buildDirectory.dir("traced-fixtures")))
}

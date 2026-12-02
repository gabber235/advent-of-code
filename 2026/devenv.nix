{ pkgs, ... }:

{
  # Gradle itself comes from ./gradlew, which pins its version.
  languages.java = {
    enable = true;
    jdk.package = pkgs.jdk25;
  };

  packages = [
    # Reads the Advent of Code session cookie that input downloads need (see secretspec.toml).
    pkgs.secretspec
    # Samples running code into flame graphs for `aoc profile`.
    pkgs.async-profiler
  ];

  scripts.aoc = {
    description = "Advent of Code harness; `aoc help` lists the commands";
    # Builds through Gradle, then runs the program directly, so it talks to the real terminal:
    # `gradle run` pipes the output, which rules out redrawing progress in place.
    exec = ''
      cd "$DEVENV_ROOT"
      if [ "''${1:-}" = test ]; then
        exec ./gradlew -q test --console=plain
      fi
      # The traced copies compile in their own source set, and only this run turns tracing on
      # (-Daoc.traces is aoc.harness.Traces.PROPERTY).
      if [ "''${1:-}" = trace ]; then
        ./gradlew -q installTraced --console=plain || exit 1
        exec java --enable-native-access=ALL-UNNAMED -Daoc.traces -cp "$(cat build/traced.classpath)" aoc.harness.MainKt "$@"
      fi
      ./gradlew -q installDist --console=plain || exit 1
      exec build/install/advent-of-code-2026/bin/advent-of-code-2026 "$@"
    '';
  };
}

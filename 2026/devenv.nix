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
    description = "aoc help | new | run | split | version | bench | profile | test";
    # Builds through Gradle, then runs the program directly, so it talks to the real terminal:
    # `gradle run` pipes the output, which rules out redrawing progress in place.
    exec = ''
      cd "$DEVENV_ROOT"
      if [ "''${1:-}" = test ]; then
        exec ./gradlew -q test --console=plain
      fi
      ./gradlew -q installDist --console=plain || exit 1
      exec build/install/advent-of-code-2026/bin/advent-of-code-2026 "$@"
    '';
  };
}

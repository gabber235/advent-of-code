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
    description = "aoc new [day] | aoc run [day] [-p 1|2] [-v N] [-e] | aoc split [day] | aoc version [day] | aoc bench [day|all] | aoc profile [day] [-p 1|2] [-v N] | aoc test";
    exec = ''
      cd "$DEVENV_ROOT"
      if [ "''${1:-}" = test ]; then
        exec ./gradlew -q test --console=plain
      fi
      exec ./gradlew -q run --console=plain --args="''${*:-help}"
    '';
  };
}

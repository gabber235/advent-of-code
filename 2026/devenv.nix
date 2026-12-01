{ pkgs, ... }:

{
  # Gradle itself comes from ./gradlew, which pins its version.
  languages.java = {
    enable = true;
    jdk.package = pkgs.jdk25;
  };

  # Reads the Advent of Code session cookie that input downloads need (see secretspec.toml).
  packages = [ pkgs.secretspec ];

  scripts.aoc = {
    description = "aoc new [day] | aoc run [day] [-p 1|2] [-v N] [-e] | aoc split [day] | aoc version [day] | aoc bench [day|all] | aoc test";
    exec = ''
      cd "$DEVENV_ROOT"
      if [ "''${1:-}" = test ]; then
        exec ./gradlew -q test --console=plain
      fi
      exec ./gradlew -q run --console=plain --args="''${*:-help}"
    '';
  };
}

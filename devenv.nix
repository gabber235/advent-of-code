{ pkgs, ... }:

# One shell for the whole repository: every year's toolchain, the site, and the extras tools.
# The scripts work from any folder in the repository.
let
  # The main checkout: the repository root itself, or for a linked worktree the checkout that
  # holds the shared git folder.
  mainCheckout = ''"$(dirname "$(git -C "$DEVENV_ROOT" rev-parse --path-format=absolute --git-common-dir)")"'';
  # Playwright's Chromium lives in the main checkout's devenv state folder, installed on the first
  # run and shared by every worktree.
  playwright = ''
    export PLAYWRIGHT_BROWSERS_PATH=${mainCheckout}/.devenv/state/playwright
    if ! compgen -G "$PLAYWRIGHT_BROWSERS_PATH/chromium_headless_shell-*" > /dev/null; then
      (cd "$DEVENV_ROOT/site" && bunx playwright install --only-shell chromium)
    fi
  '';
in
{
  # 2026 (Kotlin). Gradle itself comes from 2026/gradlew, which pins its version.
  languages.java = {
    enable = true;
    jdk.package = pkgs.jdk25;
  };

  # 2022 and 2023 (Cargo): rustc, cargo, clippy and rustfmt.
  languages.rust.enable = true;

  # 2024.
  languages.go.enable = true;

  # 2025 and the site. Bun installs packages and runs the scripts; Vite, SvelteKit and the frames
  # tool still run on Node.
  languages.javascript = {
    enable = true;
    bun.enable = true;
  };

  packages = [
    # Reads the Advent of Code session cookie that input downloads need (see secretspec.toml).
    pkgs.secretspec
    # Encrypts the committed puzzle inputs (see .gitattributes); the key is in 1Password.
    pkgs.git-crypt
    # Samples running code into flame graphs for `aoc profile`.
    pkgs.async-profiler
    # Lays the link cards' frames over their still layer and encodes the GIFs (site-cards).
    pkgs.ffmpeg-headless
  ];

  scripts = {
    aoc = {
      description = "Advent of Code 2026 harness; `aoc help` lists the commands";
      # Builds through Gradle, then runs the program directly, so it talks to the real terminal:
      # `gradle run` pipes the output, which rules out redrawing progress in place.
      exec = ''
        cd "$DEVENV_ROOT/2026"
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

    # git-crypt keeps a key per worktree, so a plain `git-crypt unlock` decrypts only the checkout
    # it runs in. This puts the key in the shared git folder instead and points the filter there,
    # so the main checkout and every worktree decrypt with it, including worktrees made later.
    inputs-unlock = {
      description = "Decrypts the puzzle inputs with the key from 1Password (2026/README.md)";
      exec = ''
        set -euo pipefail
        cd "$DEVENV_ROOT"
        key="$(git rev-parse --path-format=absolute --git-common-dir)/git-crypt/keys/default"
        if [ ! -s "$key" ]; then
          mkdir -p "$(dirname "$key")"
          (umask 077 && op document get "Advent of Code git-crypt key" --vault HomeLabbing --out-file "$key")
        fi
        shared='GIT_DIR="$(git rev-parse --path-format=absolute --git-common-dir)"'
        git config filter.git-crypt.smudge "$shared git-crypt smudge"
        git config filter.git-crypt.clean "$shared git-crypt clean"
        git config filter.git-crypt.required true
        git config diff.git-crypt.textconv "$shared git-crypt diff"
        # Inputs checked out before the key was there are still encrypted; check those out again.
        header=$(printf '\0GITCRYPT\0' | od -An -tx1 | tr -d ' \n')
        locked=()
        while IFS= read -r -d "" file; do
          if [ "$(head -c 10 "$file" | od -An -tx1 | tr -d ' \n')" = "$header" ]; then
            locked+=("$file")
          fi
        done < <(git ls-files -z ':(attr:filter=git-crypt)')
        if [ "''${#locked[@]}" -gt 0 ]; then
          rm -- "''${locked[@]}"
          git checkout -- "''${locked[@]}"
        fi
        echo "Puzzle inputs unlocked (''${#locked[@]} decrypted now)"
      '';
    };

    site-dev = {
      description = "Site dev server";
      exec = ''cd "$DEVENV_ROOT/site" && exec bun run dev "$@"'';
    };
    site-build = {
      description = "Builds the site into site/build";
      exec = ''cd "$DEVENV_ROOT/site" && exec bun run build "$@"'';
    };
    site-test = {
      description = "Site unit tests and type check";
      exec = ''cd "$DEVENV_ROOT/site" && bunx vitest run && bunx svelte-check --tsconfig ./tsconfig.json'';
    };
    # The animated link preview cards of the days with a panel scene, filmed from site/build into it
    # (site/tools/cards/cards.ts); the slow recording is cached in .cache/cards.
    site-cards = {
      description = "Records the animated link cards into site/build (after site-build)";
      exec = ''
        ${playwright}
        exec node "$DEVENV_ROOT/site/tools/cards/cards.ts" "$@"
      '';
    };

    # The extras tooling in one command: frames, scene, pace, image, serve, stop, status
    # (`extras help`, docs/extras/tools.md).
    extras = {
      description = "The extras tooling: frames, scene, pace, image, serve (extras help)";
      exec = ''
        ${playwright}
        exec node "$DEVENV_ROOT/site/tools/extras/cli.ts" "$@"
      '';
    };
    # The older name, kept for a while so commands written with it keep working.
    extras-frames = {
      description = "Alias of extras (extras-frames real ... is extras frames real ...)";
      exec = ''exec extras "$@"'';
    };
  };

  # Sets up a fresh checkout, above all an agent worktree, so its commands work straight away.
  # Quiet and quick when everything is already in place; runs again safely on every entry.
  enterShell = ''
    (
      cd "$DEVENV_ROOT" || exit 0

      # A linked worktree (its git folder is not the shared one) borrows the git ignored folders
      # the main checkout keeps (see .worktreeinclude): the benchmark results the site reads, and
      # the cached puzzle text.
      if [ "$(git rev-parse --path-format=absolute --git-dir 2>/dev/null)" != \
           "$(git rev-parse --path-format=absolute --git-common-dir 2>/dev/null)" ]; then
        main=${mainCheckout}
        for dir in results .cache; do
          if [ ! -e "$dir" ] && [ ! -L "$dir" ] && [ -d "$main/$dir" ]; then
            ln -s "$main/$dir" "$dir" && echo "Linked $dir/ from the main checkout"
          fi
        done
      fi

      # The site's packages, installed when missing or older than the lock file. The touch marks
      # node_modules as up to date even when an install changed nothing.
      if [ ! -d site/node_modules ] || [ site/bun.lock -nt site/node_modules ]; then
        echo "Installing the site's packages"
        if (cd site && bun install --silent); then
          touch site/node_modules
        else
          echo "bun install failed in site/; run it there to see why" >&2
        fi
      fi
    )
  '';
}

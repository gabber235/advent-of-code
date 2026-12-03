{ pkgs, ... }:

{
  # Bun installs packages and runs the scripts; Vite and SvelteKit still run on Node.
  languages.javascript = {
    enable = true;
    bun = {
      enable = true;
      install.enable = true;
    };
  };

  scripts = {
    site-dev.exec = ''cd "$DEVENV_ROOT" && bun run dev'';
    site-build.exec = ''cd "$DEVENV_ROOT" && bun run build'';
    site-test.exec = ''cd "$DEVENV_ROOT" && bunx vitest run && bunx svelte-check --tsconfig ./tsconfig.json'';
    # Frame strips and motion reports of a page on the running preview (docs/extras/tools.md).
    # Playwright's Chromium lives in the devenv state folder, installed on the first run.
    extras-frames.exec = ''
      export PLAYWRIGHT_BROWSERS_PATH="$DEVENV_STATE/playwright"
      if ! compgen -G "$PLAYWRIGHT_BROWSERS_PATH/chromium_headless_shell-*" > /dev/null; then
        (cd "$DEVENV_ROOT" && bunx playwright install --only-shell chromium)
      fi
      exec node "$DEVENV_ROOT/tools/frames/cli.ts" "$@"
    '';
  };
}

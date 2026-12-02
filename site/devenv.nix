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
  };
}

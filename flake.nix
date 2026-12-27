{
  description = "Development environment for keishis.github.io";

  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixos-26.05";

  outputs =
    { nixpkgs, ... }:
    let
      system = "x86_64-linux";
      pkgs = import nixpkgs { inherit system; };

      # CI と同じ配布ファイルと SHA-256 を使う。
      cli = builtins.fromJSON (builtins.readFile ./scripts/adocweave-cli.json);
      target = "x86_64-unknown-linux-musl";
      archive = pkgs.fetchurl {
        url = "https://github.com/KeishiS/adocweave/releases/download/v${cli.version}/adocweave-${target}.zip";
        sha256 = cli.sha256.${target};
      };
      adocweave = pkgs.runCommand "adocweave-${cli.version}" { nativeBuildInputs = [ pkgs.unzip ]; } ''
        unzip -q ${archive} adocweave
        install -Dm755 adocweave "$out/bin/adocweave"
      '';
      baseShell = pkgs.mkShell {
        packages = with pkgs; [
          pnpm
          nodejs_24
          jq
          typst
          typstyle
          typst-live
          adocweave
        ];
        shellHook = ''
          export SHELL="${pkgs.zsh}/bin/zsh"
          if [[ $- == *i* ]]; then
            exec "$SHELL"
          fi
        '';
      };
      package = builtins.fromJSON (builtins.readFile ./package.json);
      driver = pkgs.playwright-driver;
    in
    {
      devShells.${system} = {
        default = baseShell;
        browser =
          assert pkgs.lib.assertMsg (
            package.devDependencies."@playwright/test" == driver.version
          ) "Set @playwright/test to ${driver.version} to match the browsers in flake.lock.";
          pkgs.mkShell {
            inputsFrom = [ baseShell ];
            # UI モードと通常のヘッドレス実行の両方に対応する。
            PLAYWRIGHT_BROWSERS_PATH = driver.selectBrowsers {
              withFirefox = false;
              withWebkit = false;
            };
            FONTCONFIG_FILE = pkgs.makeFontsConf {
              fontDirectories = with pkgs; [
                noto-fonts-cjk-sans
                noto-fonts-cjk-serif
                liberation_ttf
              ];
            };
          };
      };
    };
}

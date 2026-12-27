{
  description = "CV environment";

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
    in
    {
      devShells.${system}.default = pkgs.mkShell {
        packages = with pkgs; [
          pnpm
          nodejs_26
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
    };
}

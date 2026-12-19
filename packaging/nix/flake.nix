{
  description = "Ugondu — Universal Deployment Intelligence Platform CLI (Air Roofers SASU)";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-24.11";
  };

  outputs = { self, nixpkgs }:
    let
      version = "${VERSION}";
      sources = {
        "x86_64-linux" = {
          url = "https://github.com/Chicitadel/ugondu/releases/download/v${VERSION}/ugondu_Linux_x86_64.tar.gz";
          sha256 = "${SHA256_LINUX_X64}";
        };
        "aarch64-linux" = {
          url = "https://github.com/Chicitadel/ugondu/releases/download/v${VERSION}/ugondu_Linux_arm64.tar.gz";
          sha256 = "${SHA256_LINUX_ARM64}";
        };
        "x86_64-darwin" = {
          url = "https://github.com/Chicitadel/ugondu/releases/download/v${VERSION}/ugondu_Darwin_x86_64.tar.gz";
          sha256 = "${SHA256_DARWIN_X64}";
        };
        "aarch64-darwin" = {
          url = "https://github.com/Chicitadel/ugondu/releases/download/v${VERSION}/ugondu_Darwin_arm64.tar.gz";
          sha256 = "${SHA256_DARWIN_ARM64}";
        };
      };
      forSystem = system:
        let
          pkgs = import nixpkgs { inherit system; };
          srcInfo = sources.${system};
        in pkgs.stdenvNoCC.mkDerivation {
          pname = "ugondu";
          inherit version;
          src = pkgs.fetchurl {
            inherit (srcInfo) url sha256;
          };
          sourceRoot = ".";
          installPhase = ''
            install -Dm755 ugondu $out/bin/ugondu
            install -Dm644 assets/brand/desktop/app-icon.png $out/share/icons/hicolor/256x256/apps/ugondu.png
          '';
          meta = {
            description = "Ugondu — Universal Deployment Intelligence Platform CLI";
            homepage = "https://products.airroofers.eu/ugondu";
            platforms = builtins.attrNames sources;
          };
        };
    in {
      packages = nixpkgs.lib.genAttrs (builtins.attrNames sources) (system: {
        default = forSystem system;
        ugondu = forSystem system;
      });
    };
}

#!/usr/bin/env bash
# GitHub Releases から AdocWeave CLI を取得し、Nix と共通の SHA-256 と配布元を検証します。
# 使い方: scripts/install-adocweave-cli.sh <dest-dir>
set -euo pipefail

if [ "$#" -ne 1 ]; then
    echo "使い方: $0 <dest-dir>" >&2
    exit 1
fi

dest="$1"
repo="KeishiS/adocweave"
manifest="$(dirname "$0")/adocweave-cli.json"
target="${ADOCWEAVE_TARGET:-x86_64-unknown-linux-musl}"
version="$(jq -er '.version' "$manifest")"
if ! hash="$(jq -er --arg target "$target" '.sha256[$target]' "$manifest")"; then
    echo "配布対象に含まれていません。ADOCWEAVE_TARGET=$target" >&2
    exit 1
fi

asset="adocweave-$target.zip"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

gh release download "v$version" --repo "$repo" --pattern "$asset" --dir "$work"
printf '%s  %s\n' "$hash" "$work/$asset" | sha256sum --check
gh attestation verify "$work/$asset" --repo "$repo"

binary=adocweave
if [[ "$target" == *-windows-* ]]; then
    binary=adocweave.exe
fi
mkdir -p "$dest"
unzip -o -q "$work/$asset" "$binary" -d "$dest"
chmod +x "$dest/$binary"
"$dest/$binary" --version --json

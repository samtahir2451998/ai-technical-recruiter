#!/bin/sh
# Builds every scenario image under src/sandbox/scenarios (network allowed here only: restores packages into the image).
# Run inside the sandbox host (WSL2 Ubuntu on the dev laptop):  wsl -d Ubuntu-24.04 -u root -- sh scripts/sandbox/build-images.sh
set -eu
root=$(cd "$(dirname "$0")/../.." && pwd)
for dir in "$root"/src/sandbox/scenarios/*/; do
  manifest="$dir/manifest.json"
  [ -f "$manifest" ] || continue
  image=$(sed -n 's/^ *"image": *"\([^"]*\)".*/\1/p' "$manifest")
  echo "== $image"
  docker build -q -t "$image" "$dir"
done

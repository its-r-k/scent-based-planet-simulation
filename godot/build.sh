#!/bin/sh
# Builds the 3D city into site/3d. GODOT is the Godot 4.6 program, with its web export templates installed.
set -eu
cd "$(dirname "$0")"
node prepare.js
"${GODOT:-godot}" --headless --path . --import >/dev/null 2>&1 || true
mkdir -p ../site/3d
"${GODOT:-godot}" --headless --path . --export-release Web ../site/3d/index.html
rm -f ../site/3d/index.png

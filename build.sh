#!/bin/sh
# Rebuilds what the page ships in compiled form. The results are committed, so you only need this after changing src/.
set -eu
cd "$(dirname "$0")"
mkdir -p site/wasm
echo "TypeScript: minds";  tsc -p src/tsconfig.json
echo "Rust: how ideas travel"
cargo build --quiet --release --target wasm32-unknown-unknown --manifest-path src/ideas/Cargo.toml --target-dir /tmp/mivang-ideas
cp /tmp/mivang-ideas/wasm32-unknown-unknown/release/ideas.wasm site/wasm/ideas.wasm
echo "C++: the receiver"
clang++ --target=wasm32 -O2 -nostdlib -fno-exceptions -fno-builtin -Wl,--no-entry -Wl,--export=buffer -Wl,--export=rates -Wl,--export=search -Wl,--strip-all -o site/wasm/receiver.wasm src/receiver/receiver.cpp
echo "Go: the transmitter"; (cd src/transmit && go vet ./...)
ls -l site/wasm site/mind.js

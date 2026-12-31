#!/bin/sh
# One night on Mivang: letters are read, time passes, and whatever happened is saved.
#   living/night.sh schedule   eight years pass
#   living/night.sh issues     somebody wrote, so only two months pass
set -eu
cd "$(dirname "$0")/.."
node living/earth.js read
case "${1:-schedule}" in issues) months=0 ;; *) months=96 ;; esac
node living/step.js "$months"
git config user.name "Mivang"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
git add site/data/living.json site/data/earth.json site/signals living/sent.json
git diff --cached --quiet || { git commit -m "Time passes on Mivang"; git push; }

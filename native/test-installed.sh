#!/bin/sh
# Use a fresh offline install prefix, with no global changes.
set -eu
d=$(mktemp -d /private/tmp/frc-test.XXXXXXXX)
trap 'rm -rf "$d"' EXIT
npm install --prefix "$d" --offline --ignore-scripts --no-audit --no-fund "$1"
mkdir "$d/repo with spaces"
git init -q "$d/repo with spaces"
for flag in '' '--json' '--min 0'; do
 "$d/node_modules/.bin/founder-repo-check" "$d/repo with spaces" $flag > "$d/actual"
 node bin/check.js "$d/repo with spaces" $flag > "$d/ref"
 if [ "$flag" = "--json" ]; then
  python3 -c 'import json,sys; assert json.load(open(sys.argv[1]))==json.load(open(sys.argv[2]))' "$d/actual" "$d/ref"
 else
  cmp "$d/actual" "$d/ref"
 fi
done
python3 benchmark/retest/git-reference.py "$d/node_modules/.bin/founder-repo-check" > "$2"
echo 'Three installed CLI modes and 24 Git reference cases passed.'

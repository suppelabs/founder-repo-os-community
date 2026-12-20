#!/bin/sh
set -eu
dest=$1
export FRC_GIT="$(/usr/bin/xcrun --find git)"
case "$FRC_GIT" in
 /Applications/Xcode*.app/Contents/Developer/usr/bin/git|/Library/Developer/CommandLineTools/usr/bin/git) ;;
 *) exit 2 ;;
esac
test -x "$FRC_GIT"
export FRC_BUNDLE=$(mktemp /private/tmp/frc-bundle.XXXXXXXX)
trap 'rm -f "$FRC_BUNDLE"' EXIT
node native/bundle.js > "$FRC_BUNDLE"
rustc -D warnings --edition=2021 -O native/main.rs -o "$dest"

#!/bin/sh
# Local distribution only. Keep the universal Node package unchanged.
set -eu
test "$(uname -sm)" = "Darwin arm64"
dest=$(cd "$1" && pwd)
d=$(mktemp -d /private/tmp/frc-pack.XXXXXXXX)
trap 'rm -rf "$d"' EXIT
export npm_config_offline=true npm_config_ignore_scripts=true
npm pack --silent --pack-destination "$d" >/dev/null
tar -xzf "$d"/*.tgz -C "$d"
export FRC_BUNDLE="$d/bundle.js" FRC_GIT="$(xcrun --find git)"
case "$FRC_GIT" in
 /Applications/Xcode.app/Contents/Developer/usr/bin/git|/Library/Developer/CommandLineTools/usr/bin/git) ;;
 *) exit 2 ;;
esac
test -x "$FRC_GIT"
node native/bundle.js > "$FRC_BUNDLE"
rustc -D warnings --edition=2021 --cfg npm_cli -O native/main.rs -o "$d/package/bin/frc-mac"
cd "$d/package"
node - <<'JS'
const p = require('./package.json');
p.private=true;
p.name+='-darwin-arm64';
p.cpu=['arm64'];
p.os=['darwin'];
p.bin['founder-repo-check']='bin/frc-mac';
require('fs').writeFileSync('package.json',JSON.stringify(p,null,2));
JS
npm pack --silent --pack-destination "$dest"

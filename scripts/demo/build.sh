#!/bin/bash
# Builds the tap-through demo page that is shown inside Claude, from the code as it is now.
# Usage: scripts/demo/build.sh <empty folder>. Then publish the four files in that folder to the "Race Crew demo" artifact.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; top="$(cd "$here/../.." && pwd)"; out="${1:?Give a folder for the page}"
work="$(mktemp -d)"; trap 'git -C "$top" worktree remove --force "$work/app" 2>/dev/null; rm -rf "$work"' EXIT
git -C "$top" worktree add -q --detach "$work/app" HEAD
ln -s "$(readlink -f "$top/node_modules")" "$work/app/node_modules"
cd "$work/app"
# In the demo only: boxes and sharing that work inside Claude, and one script in place of many.
for f in ask picture; do cp "$here/swap/$f.web.ts.txt" "src/lib/$f.web.ts"; done
grep -q '"sitemap": false }' app.json && sed -i.bak 's/"sitemap": false }/"sitemap": false, "asyncRoutes": false }/' app.json
# --clear, because the build tool can reuse pieces from a folder that is gone.
# No server address, so it runs as the demo with made-up people.
EXPO_PUBLIC_SUPABASE_URL= EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY= EXPO_NO_TELEMETRY=1 npx expo export -p web --clear --output-dir "$work/web"
node "$here/pack.mjs" "$work/web" "$out"

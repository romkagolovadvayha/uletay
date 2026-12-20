#!/usr/bin/env bash
# Verify runtime imports from the packaged tree, without the checkout's source files.
set -euo pipefail
archive="$(realpath "$1")"

unpacked="$(mktemp -d)"
trap 'rm -rf -- "$unpacked"' EXIT
tar -xzf "$archive" -C "$unpacked"
cd "$unpacked"
export PATH="$unpacked/deploy/runtime/bin:$PATH"
test "$(node -p 'process.versions.node.split(".")[0]')" = 24
test -s deploy/documents/template.html
node --input-type=module -e 'import {createDocumentRenderer} from "./deploy/documents/document-renderer.mjs"; if(typeof createDocumentRenderer!=="function") process.exit(1)'
node -e 'require("./cms/node_modules/sharp");require("./cms/node_modules/mysql2/promise")'
node cms/node_modules/tsx/dist/cli.mjs --version
node --import ./cms/node_modules/tsx/dist/loader.mjs -e '
  for (const module of [
    "./cms/src/lib/app-data.ts",
    "./cms/src/lib/headliner-web-images.ts",
    "./cms/src/lib/headliner-lastfm-resolve.ts",
    "./cms/src/lib/favorite-reminders.ts",
  ]) require(module);
  console.log("Packaged CMS maintenance imports passed");
'

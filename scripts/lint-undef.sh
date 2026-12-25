#!/bin/sh
# Fails when the source uses a name nobody declared. webpack compiles those
# without a word, and a single one blanks the whole app when that component
# renders (React unmounts the tree). Runs before every production build.
cd "$(dirname "$0")/.." || exit 1
PATH="$PWD/node_modules/.bin:$PATH"

eslint --no-inline-config -c eslint.undef.config.mjs src || exit 1

# TypeScript: other type errors don't break the build, so only "Cannot find name"
# counts, plus TS2786 (<Image> without its import is the browser's own Image).
# Buffer is injected by webpack (ProvidePlugin).
out=$(tsc --noEmit --pretty false -p .)
rc=$?
if [ "$rc" -gt 2 ]; then echo "tsc could not run (exit $rc)"; echo "$out" | tail -5; exit 1; fi
if echo "$out" | grep -E 'error TS(2304|2552|2786|18004):' | grep -v "name 'Buffer'"; then exit 1; fi
echo "lint:undef OK"

#!/bin/sh
# Builds the site and puts it on the gh-pages branch, which GitHub Pages serves.
set -e
cd "$(dirname "$0")/.."
npm run build
at=$(mktemp -d)
git worktree add --detach "$at" >/dev/null
trap 'git worktree remove --force "$at"' EXIT
from=$(git rev-parse --short HEAD); dist=$PWD/apps/web/dist
cd "$at"
if git fetch -q origin gh-pages 2>/dev/null; then git checkout -q -B gh-pages FETCH_HEAD; else git checkout -q --orphan gh-pages; fi
git rm -rfq . 2>/dev/null || true
cp -R "$dist"/. .
git add -A
git diff --cached --quiet || git commit -qm "Site from $from"
git push -q origin gh-pages
echo "Published $from"

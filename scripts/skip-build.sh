#!/bin/bash
# Vercel runs this before each build. Exit 0 skips the build, exit 1 builds.
# Skips only when nothing that reaches the site changed since the last deployment of this
# branch. When that cannot be known, it builds.
# Dependabot branches never get a preview: GitHub builds and tests them.
[[ "$VERCEL_GIT_COMMIT_REF" == dependabot/* ]] && exit 0
last="$VERCEL_GIT_PREVIOUS_SHA"
[ -n "$last" ] && git cat-file -e "$last^{commit}" 2>/dev/null || exit 1
git diff --quiet "$last" HEAD -- . \
  ':(exclude).github' ':(exclude)__tests__' ':(exclude)e2e' ':(exclude)docs' \
  ':(exclude)scripts' ':(exclude)services' ':(exclude)video' ':(exclude)outputs' ':(exclude)*.md' \
  ':(exclude)playwright.config.ts' ':(exclude)vitest.config.ts' ':(exclude)eslint.config.mjs' || exit 1
# These two scripts make the store data during the build.
git diff --quiet "$last" HEAD -- scripts/build-site-stores.ts scripts/listing-storage.mjs || exit 1

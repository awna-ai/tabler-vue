#!/usr/bin/env bash
set -euo pipefail
script_dir=$(CDPATH='' cd -P -- "$(dirname -- "$0")" && pwd -P)
repo=$(git -C "$script_dir" rev-parse --show-toplevel)
CDPATH='' cd -- "$repo"
code=0
output=$(node scripts/release-commit.ts "$1") || code=$?
if [[ "$code" == 0 && "$output" == 'release-commit: yes' ]]; then
  printf '%s\n' 'check-changesets: a release commit consumes its changesets'
  exit 0
fi
if [[ "$code" == 1 ]]; then
  code=0
  output=$(node scripts/dependency-bump.ts "$1") || code=$?
  if [[ "$code" == 0 && "$output" == 'dependency-bump: yes' ]]; then
    printf '%s\n' 'check-changesets: a dependency bump that changes no published code needs no changeset'
    exit 0
  fi
  if [[ "$code" == 3 && "$output" == 'dependency-bump: core: '* ]]; then
    printf '%s\n' 'check-changesets: the range changes the bundled @tabler/core, so it needs a patch changeset'
    exit 1
  fi
  if [[ "$code" == 1 ]]; then
    pnpm exec changeset status --since="$1"
    exit "$?"
  fi
  printf '%s\n' 'check-changesets: the dependency-bump check failed'
  exit 1
fi
printf '%s\n' 'check-changesets: the release-commit check failed'
exit 1

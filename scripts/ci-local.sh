#!/usr/bin/env bash
set -euo pipefail
strict=${TABLER_VUE_STRICT-0}
terms_file=${TABLER_VUE_TERMS_FILE-}
# Keep a caller-relative term-list path before changing to the repository root.
if [[ -n "$terms_file" && "$terms_file" != /* ]]; then terms_file="$PWD/$terms_file"; fi

check_chromium() {
  printf '%s\n' 'ci-local: Chromium'
  local result
  if node --input-type=module <<'JS'
import { chromium } from 'playwright'
try {
  const browser = await chromium.launch({ headless: true })
  await browser.close()
} catch (error) {
  const missing = error instanceof Error && error.message.includes("Executable doesn't exist")
  console.error(missing ? 'ci-local: missing Chromium; run pnpm exec playwright install chromium' : 'ci-local: Chromium could not start')
  process.exit(missing ? 75 : 1)
}
JS
  then
    return 0
  else
    result=$?
    if [[ "$strict" == 1 && "$result" == 75 ]]; then
      return 75
    fi
    return 1
  fi
}

run() {
  case "$strict" in
    0|1) ;;
    *) printf '%s\n' 'ci-local: TABLER_VUE_STRICT must be 0 or 1'; return 2 ;;
  esac
  local script_dir repo
  script_dir=$(CDPATH='' cd -P -- "$(dirname -- "$0")" && pwd -P) || return 1
  repo=$(git -C "$script_dir" rev-parse --show-toplevel) || return 1
  CDPATH='' cd -- "$repo" || return 1
  TABLER_VUE_TERMS_FILE="$terms_file" bash scripts/term-check.sh || return "$?"

  if [[ "$strict" == 1 ]]; then
    local status
    status=$(git status --porcelain) || return 1
    if [[ -n "$status" ]]; then
      printf '%s\n' 'ci-local: strict mode requires a clean working tree'
      return 1
    fi
    if ! command -v gitleaks >/dev/null 2>&1; then
      printf '%s\n' 'ci-local: missing gitleaks'
      return 75
    fi
    if ! git rev-parse --verify --quiet refs/remotes/origin/main >/dev/null; then
      printf '%s\n' 'ci-local: missing origin/main'
      return 1
    fi
  fi

  printf '%s\n' 'ci-local: install'
  pnpm install --frozen-lockfile || return 1
  if [[ "$strict" == 1 ]]; then
    printf '%s\n' 'ci-local: changeset'
    local code=0
    node scripts/release-commit.ts origin/main || code=$?
    case "$code" in
      0) printf '%s\n' 'ci-local: changeset: a release commit consumes its changesets' ;;
      1) pnpm exec changeset status --since=origin/main || return 1 ;;
      *) return 1 ;;
    esac
  fi
  check_chromium || return "$?"
  printf '%s\n' 'ci-local: checks'
  pnpm ci:local || return 1

  # Advisory (plan gate 10, D4): it reports screenshot differences and never fails the gate.
  printf '%s\n' 'ci-local: visual regression (advisory)'
  bash scripts/visual.sh || printf '%s\n' 'ci-local: the visual regression runner itself failed (advisory)'

  printf '%s\n' 'ci-local: gitleaks'
  if command -v gitleaks >/dev/null 2>&1; then
    gitleaks git --redact --no-banner . || return 1
  else
    printf '%s\n' 'ci-local: skip gitleaks (not installed)'
  fi
}

result=0
run || result=$?
exit "$result"

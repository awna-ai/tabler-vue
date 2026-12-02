#!/usr/bin/env bash
set -euo pipefail
export LC_ALL=C
script_dir=$(CDPATH='' cd -P -- "$(dirname -- "$0")" && pwd -P)
scratch=$(mktemp -d)
scratch=$(CDPATH='' cd -P -- "$scratch" && pwd -P)
trap 'rm -rf -- "$scratch"' EXIT
repo="$scratch/repo"
mkdir -p "$repo/scripts" "$scratch/bin"
# Exercise the shared checker from outside its repository.
cp -- "$script_dir/check-changesets.sh" "$repo/scripts/check-changesets.sh"
git -C "$repo" init -q
cat > "$scratch/bin/node" <<'NODE'
#!/usr/bin/env bash
[[ "$PWD" == "$FAKE_REPO" && "$*" == 'scripts/release-commit.ts origin/base' ]] || exit 99
printf '%s\n' "$FAKE_NODE_OUTPUT"
exit "$FAKE_NODE_EXIT"
NODE
cat > "$scratch/bin/pnpm" <<'PNPM'
#!/usr/bin/env bash
[[ "$PWD" == "$FAKE_REPO" && "$*" == 'exec changeset status --since=origin/base' ]] || exit 99
printf '%s\n' called > "$FAKE_PNPM_LOG"
exit "$FAKE_PNPM_EXIT"
PNPM
chmod +x "$scratch/bin/node" "$scratch/bin/pnpm"
export PATH="$scratch/bin:$PATH" FAKE_REPO="$repo" FAKE_PNPM_LOG="$scratch/pnpm.log"
passed=0
check() {
  local expected=$1 node_exit=$2 output=$3 pnpm_exit=$4 called=$5 diagnostic=$6 code=0
  rm -f -- "$FAKE_PNPM_LOG"
  FAKE_NODE_EXIT="$node_exit" FAKE_NODE_OUTPUT="$output" FAKE_PNPM_EXIT="$pnpm_exit" \
    bash "$repo/scripts/check-changesets.sh" origin/base > "$scratch/output" 2>&1 || code=$?
  [[ "$code" == "$expected" ]] || { printf 'FAIL: expected exit %s, received %s\n' "$expected" "$code"; return 1; }
  if [[ "$called" == yes ]]; then
    [[ -f "$FAKE_PNPM_LOG" ]]
  else
    [[ ! -f "$FAKE_PNPM_LOG" ]]
  fi
  if [[ -n "$diagnostic" ]]; then
    [[ "$(cat "$scratch/output")" == "$diagnostic" ]]
  fi
  passed=$((passed + 1))
}
cd -- "$scratch"
check 0 0 'release-commit: yes' 99 no 'check-changesets: a release commit consumes its changesets'
check 1 0 'other output' 0 no 'check-changesets: the release-commit check failed'
check 1 2 'release-commit: yes' 0 no 'check-changesets: the release-commit check failed'
check 0 1 'release-commit: no' 0 yes ''
check 7 1 'release-commit: no' 7 yes ''
check 1 0 $'release-commit: yes\nextra' 0 no 'check-changesets: the release-commit check failed'
printf 'check-changesets.test.sh: %s passed\n' "$passed"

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
[[ "$PWD" == "$FAKE_REPO" && "$#" == 2 && "$2" == origin/base ]] || exit 99
case "$1" in
  scripts/release-commit.ts)
    printf '%s\n' "$FAKE_RELEASE_OUTPUT"
    exit "$FAKE_RELEASE_EXIT"
    ;;
  scripts/dependency-bump.ts)
    printf '%s\n' called > "$FAKE_DEPENDENCY_LOG"
    printf '%s\n' "$FAKE_DEPENDENCY_OUTPUT"
    exit "$FAKE_DEPENDENCY_EXIT"
    ;;
  *) exit 99 ;;
esac
NODE
cat > "$scratch/bin/pnpm" <<'PNPM'
#!/usr/bin/env bash
[[ "$PWD" == "$FAKE_REPO" && "$*" == 'exec changeset status --since=origin/base' ]] || exit 99
printf '%s\n' called > "$FAKE_PNPM_LOG"
exit "$FAKE_PNPM_EXIT"
PNPM
chmod +x "$scratch/bin/node" "$scratch/bin/pnpm"
export PATH="$scratch/bin:$PATH" FAKE_REPO="$repo" FAKE_PNPM_LOG="$scratch/pnpm.log" FAKE_DEPENDENCY_LOG="$scratch/dependency.log"
passed=0
check() {
  local expected=$1 release_exit=$2 output=$3 pnpm_exit=$4 called=$5 diagnostic=$6
  local dependency_exit=${7:-1} dependency_output=${8:-dependency-bump: no} dependency_called=${9:-no} code=0
  rm -f -- "$FAKE_PNPM_LOG" "$FAKE_DEPENDENCY_LOG"
  FAKE_RELEASE_EXIT="$release_exit" FAKE_RELEASE_OUTPUT="$output" FAKE_PNPM_EXIT="$pnpm_exit" \
    FAKE_DEPENDENCY_EXIT="$dependency_exit" FAKE_DEPENDENCY_OUTPUT="$dependency_output" \
    bash "$repo/scripts/check-changesets.sh" origin/base > "$scratch/output" 2>&1 || code=$?
  [[ "$code" == "$expected" ]] || { printf 'FAIL: expected exit %s, received %s\n' "$expected" "$code"; return 1; }
  if [[ "$called" == yes ]]; then
    [[ -f "$FAKE_PNPM_LOG" ]]
  else
    [[ ! -f "$FAKE_PNPM_LOG" ]]
  fi
  if [[ "$dependency_called" == yes ]]; then
    [[ -f "$FAKE_DEPENDENCY_LOG" ]] || { printf '%s\n' 'FAIL: dependency-bump check was not called'; return 1; }
  else
    [[ ! -f "$FAKE_DEPENDENCY_LOG" ]] || { printf '%s\n' 'FAIL: dependency-bump check was unexpectedly called'; return 1; }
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
check 0 1 'release-commit: no' 0 yes '' 1 'dependency-bump: no' yes
check 7 1 'release-commit: no' 7 yes '' 1 'dependency-bump: no' yes
check 1 0 $'release-commit: yes\nextra' 0 no 'check-changesets: the release-commit check failed'
check 0 1 'release-commit: no' 99 no 'check-changesets: a dependency bump that changes no published code needs no changeset' 0 'dependency-bump: yes' yes
check 9 1 'release-commit: no' 9 yes '' 1 'dependency-bump: no: Rule 1: no changes.' yes
check 1 1 'release-commit: no' 0 no 'check-changesets: the dependency-bump check failed' 2 'dependency-bump: error' yes
check 1 1 'release-commit: no' 0 no 'check-changesets: the dependency-bump check failed' 0 'other output' yes
check 0 0 'release-commit: yes' 99 no 'check-changesets: a release commit consumes its changesets' 99 'other output' no
check 1 1 'release-commit: no' 0 no 'check-changesets: the range changes the bundled @tabler/core, so it needs a patch changeset' 3 'dependency-bump: core: x' yes
check 1 1 'release-commit: no' 0 no 'check-changesets: the dependency-bump check failed' 3 'other output' yes
printf 'check-changesets.test.sh: %s passed\n' "$passed"

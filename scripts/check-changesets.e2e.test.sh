#!/usr/bin/env bash
set -euo pipefail
export LC_ALL=C
# The fixture uses installed tools and must never trigger an implicit dependency install.
export PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN=false
script_dir=$(CDPATH='' cd -P -- "$(dirname -- "$0")" && pwd -P)
repo=$(CDPATH='' cd -P -- "$script_dir/.." && pwd -P)
scratch=$(mktemp -d)
scratch=$(CDPATH='' cd -P -- "$scratch" && pwd -P)
trap 'rm -rf -- "$scratch"' EXIT
mkdir -p "$scratch/scripts" "$scratch/.changeset" "$scratch/packages/widget-kit/src"
for script in check-changesets.sh release-commit.ts dependency-bump.ts git-raw.ts; do
  cp -- "$script_dir/$script" "$scratch/scripts/$script"
done
ln -s -- "$repo/node_modules" "$scratch/node_modules"
printf '%s\n' '{"name":"scratch-root","private":true,"type":"module","devDependencies":{"left-pad-ish":"3.4.1"}}' > "$scratch/package.json"
printf 'packages:\n  - packages/*\n' > "$scratch/pnpm-workspace.yaml"
node --input-type=module - "$repo/.changeset/config.json" "$scratch/.changeset/config.json" <<'NODE'
import { readFileSync, writeFileSync } from 'node:fs'
const config = JSON.parse(readFileSync(process.argv[2], 'utf8'))
config.ignore = []
writeFileSync(process.argv[3], JSON.stringify(config))
NODE
printf '%s\n' '# Changesets' > "$scratch/.changeset/README.md"
cat > "$scratch/packages/widget-kit/package.json" <<'JSON'
{
  "name": "widget-kit",
  "version": "1.0.0",
  "peerDependencies": { "vue": "^3.5.0" },
  "devDependencies": { "@tabler/core": "^1.7.5", "left-pad-ish": "3.4.1" }
}
JSON
cat > "$scratch/pnpm-lock.yaml" <<'YAML'
lockfileVersion: '9.0'
packages:
  '@tabler/core@1.7.5': {}
snapshots:
  '@tabler/core@1.7.5(left-pad-ish@3.4.1)': {}
YAML
printf '%s\n' 'export const value = 1' > "$scratch/packages/widget-kit/src/index.js"
printf '%s\n' node_modules > "$scratch/.gitignore"
cd -- "$scratch"
git_cmd() {
  git -c user.name='Test Author' -c user.email=test@example.invalid "$@"
}
git_cmd init -q -b base
git_cmd add .
git_cmd commit -qm 'Add workspace fixture'
# Prove the real changesets CLI runs in the scratch workspace without installing anything.
if ! pnpm exec changeset status --since=base > "$scratch/.git/preflight-output" 2>&1; then
  printf '%s\n' 'FAIL: pnpm exec changeset could not run in the scratch workspace'
  cat "$scratch/.git/preflight-output"
  exit 1
fi
passed=0
check() {
  local name=$1 expected=$2 diagnostic=${3:-} code=0
  git_cmd add .
  git_cmd commit -qm "Apply $name fixture"
  bash scripts/check-changesets.sh base > "$scratch/.git/output" 2>&1 || code=$?
  if [[ "$expected" == zero && "$code" != 0 || "$expected" == nonzero && "$code" == 0 ]]; then
    printf 'FAIL: %s expected %s exit, received %s\n' "$name" "$expected" "$code"
    cat "$scratch/.git/output"
    return 1
  fi
  if [[ -n "$diagnostic" && "$(cat "$scratch/.git/output")" != "$diagnostic" ]]; then
    printf 'FAIL: %s returned unexpected output\n' "$name"
    cat "$scratch/.git/output"
    return 1
  fi
  passed=$((passed + 1))
}
change_manifest() {
  node --input-type=module - "$1" "$2" "$3" <<'NODE'
import { readFileSync, writeFileSync } from 'node:fs'
const path = 'packages/widget-kit/package.json'
const manifest = JSON.parse(readFileSync(path, 'utf8'))
manifest[process.argv[2]][process.argv[3]] = process.argv[4]
writeFileSync(path, JSON.stringify(manifest))
NODE
}
git_cmd checkout -qb dev-bump base
change_manifest devDependencies left-pad-ish 3.4.2
sed 's/left-pad-ish@3.4.1/left-pad-ish@3.4.2/' pnpm-lock.yaml > lockfile-next
mv -- lockfile-next pnpm-lock.yaml
check dev-bump zero 'check-changesets: a dependency bump that changes no published code needs no changeset'
git_cmd checkout -qb core-bump base
change_manifest devDependencies @tabler/core '^1.7.6'
check core-bump nonzero
git_cmd checkout -qb core-bump-with-changeset base
change_manifest devDependencies @tabler/core '^1.7.6'
printf '%s\n' '---' '---' '' text > .changeset/core-bump.md
check core-bump-with-changeset zero
git_cmd checkout -qb peer-bump base
change_manifest peerDependencies vue '^3.6.0'
check peer-bump nonzero
git_cmd checkout -qb workflow-only base
mkdir -p .github/workflows
printf '%s\n' 'name: fixture' > .github/workflows/x.yml
check workflow-only zero
git_cmd checkout -qb source-only base
printf '%s\n' 'export const value = 2' > packages/widget-kit/src/index.js
check source-only nonzero
git_cmd checkout -qb lock-core base
sed 's/1.7.5/1.7.6/g' pnpm-lock.yaml > lockfile-next
mv -- lockfile-next pnpm-lock.yaml
check lock-core nonzero 'check-changesets: the range changes the bundled @tabler/core, so it needs a patch changeset'
printf '%s\n' '---' '---' '' text > .changeset/x.md
check lock-core-with-changeset zero
git_cmd checkout -qb root-bump base
sed 's/3.4.1/3.4.2/' package.json > manifest-next
mv -- manifest-next package.json
check root-bump zero 'check-changesets: a dependency bump that changes no published code needs no changeset'
printf 'check-changesets.e2e.test.sh: %s passed\n' "$passed"

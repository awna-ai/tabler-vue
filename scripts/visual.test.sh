#!/usr/bin/env bash
# Tests scripts/visual.sh, the advisory visual regression runner, against a stand-in pnpm and Playwright.
set -euo pipefail
export LC_ALL=C
script_dir=$(CDPATH='' cd -P -- "$(dirname -- "$0")" && pwd -P)
runner=${VISUAL_SCRIPT:-$script_dir/visual.sh}
scratch=$(mktemp -d)
trap 'rm -rf -- "$scratch"' EXIT
passed=0 failed=0

# A throwaway repository holding the runner, a pin file and a stand-in Playwright install.
repo="$scratch/repo"
mkdir -p "$repo/scripts" "$repo/node_modules/playwright" "$scratch/bin"
cp -- "$runner" "$repo/scripts/visual.sh"
cat > "$repo/scripts/visual-image.sh" <<'PIN'
# shellcheck shell=bash disable=SC2034
TABLER_VUE_VISUAL_PLAYWRIGHT=1.2.3
TABLER_VUE_VISUAL_IMAGE=example.invalid/playwright:v1.2.3@sha256:0000
PIN
git -C "$repo" init -q
# The stand-in pnpm records its arguments and CI, then exits with $FAKE_PNPM_EXIT.
cat > "$scratch/bin/pnpm" <<'PNPM'
#!/usr/bin/env bash
printf 'args=%s ci=%s update=%s core=%s\n' "$*" "${CI-unset}" "${UPDATE_SNAPSHOT-unset}" "${TABLER_VUE_CORE-unset}" >> "$FAKE_PNPM_LOG"
exit "${FAKE_PNPM_EXIT:-0}"
PNPM
chmod +x "$scratch/bin/pnpm"
# A stand-in for the pinned browser's server: a listener that accepts connections, on a free port.
node -e '
const server = require("net").createServer((socket) => socket.end())
server.listen(0, "127.0.0.1", () => console.log(server.address().port))
setTimeout(() => process.exit(0), 600000).unref()
process.on("SIGTERM", () => process.exit(0))
' > "$scratch/port" &
listener=$!
trap 'kill "$listener" 2>/dev/null; rm -rf -- "$scratch"' EXIT
for _ in $(seq 1 50); do [[ -s "$scratch/port" ]] && break; sleep 0.1; done
live_port=$(cat "$scratch/port")
# A port that refuses: bound and closed again.
dead_port=$(node -e 'const s = require("net").createServer().listen(0, "127.0.0.1", () => { console.log(s.address().port); s.close() })')

installed() { printf '{"name":"playwright","version":"%s"}\n' "$1" > "$repo/node_modules/playwright/package.json"; }

# case <name> <expected exit> <expected output line> <expected pnpm call, or "none"> [env assignments...] -- [args...]
case_() {
  local name=$1 expected=$2 line=$3 call=$4 code=0
  shift 4
  local env=()
  while [[ $# -gt 0 && "$1" != -- ]]; do env+=("$1"); shift; done
  [[ $# -gt 0 ]] && shift
  : > "$scratch/pnpm.log"
  env -u TABLER_VUE_VISUAL_WS -u CI -u UPDATE_SNAPSHOT -u TABLER_VUE_CORE PATH="$scratch/bin:$PATH" FAKE_PNPM_LOG="$scratch/pnpm.log" ${env[@]+"${env[@]}"} \
    bash "$repo/scripts/visual.sh" "$@" > "$scratch/out" 2>&1 || code=$?
  local why=''
  if [[ "$code" != "$expected" ]]; then why="expected exit $expected, received $code"
  elif ! grep -Fx -- "$line" "$scratch/out" >/dev/null; then why="missing line: $line"
  elif [[ "$call" == none && -s "$scratch/pnpm.log" ]]; then why="pnpm ran: $(cat "$scratch/pnpm.log")"
  elif [[ "$call" != none ]] && ! grep -Fx -- "$call" "$scratch/pnpm.log" >/dev/null; then
    why="expected pnpm call: $call; received: $(cat "$scratch/pnpm.log")"
  fi
  if [[ -n "$why" ]]; then
    printf 'FAIL %s: %s\n' "$name" "$why"
    sed 's/^/  | /' "$scratch/out"
    failed=$((failed + 1))
  else
    passed=$((passed + 1))
  fi
}

installed 1.2.3
skip='visual (advisory): skipped: no pinned browser; start one with scripts/visual-server.sh and set TABLER_VUE_VISUAL_WS'
case_ 'check without a browser skips' 0 "$skip" none
case_ 'update without a browser fails' 1 "$skip" none -- --update
case_ 'an empty endpoint counts as none' 0 "$skip" none TABLER_VUE_VISUAL_WS= --
case_ 'an unknown argument is a usage error' 2 'usage: visual.sh [--update]' none -- --bogus

ws="TABLER_VUE_VISUAL_WS=ws://127.0.0.1:$live_port/"
check_call='args=exec vitest run --project visual ci=true update=unset core=unset'
update_call='args=exec vitest run --project visual --update ci=unset update=unset core=unset'
case_ 'a match reports a match' 0 'visual (advisory): every screenshot matches its baseline' "$check_call" "$ws" --
case_ 'a difference never fails the run' 0 \
  'visual (advisory): a screenshot differs from its baseline, or the run failed; see above. This never fails the gate.' \
  "$check_call" "$ws" FAKE_PNPM_EXIT=1 --
case_ 'the check never inherits an update or the min stylesheet' 0 \
  'visual (advisory): every screenshot matches its baseline' "$check_call" "$ws" UPDATE_SNAPSHOT=all TABLER_VUE_CORE=min --
case_ 'update writes baselines outside CI mode' 0 'visual: baselines updated; review the PNGs before committing them' \
  "$update_call" "$ws" -- --update
case_ 'update leaves CI mode, a stray update flag and the min stylesheet behind' 0 \
  'visual: baselines updated; review the PNGs before committing them' \
  "$update_call" "$ws" CI=true UPDATE_SNAPSHOT=new TABLER_VUE_CORE=min -- --update
case_ 'a failed update fails' 1 'visual: the update failed; see above' "$update_call" "$ws" FAKE_PNPM_EXIT=1 -- --update
dead="no pinned browser answers at ws://127.0.0.1:$dead_port/; start one with scripts/visual-server.sh"
case_ 'a dead endpoint is named' 0 "visual (advisory): skipped: $dead" none "TABLER_VUE_VISUAL_WS=ws://127.0.0.1:$dead_port/" --
case_ 'a dead endpoint fails the update' 1 "visual (advisory): skipped: $dead" none \
  "TABLER_VUE_VISUAL_WS=ws://127.0.0.1:$dead_port/" -- --update

installed 1.2.4
mismatch='visual (advisory): skipped: Playwright 1.2.4 is installed, the pinned image has 1.2.3; bump scripts/visual-image.sh and remake the baselines'
case_ 'a Playwright mismatch skips the check' 0 "$mismatch" none "$ws" --
case_ 'a Playwright mismatch fails the update' 1 "$mismatch" none "$ws" -- --update
rm -- "$repo/node_modules/playwright/package.json"
case_ 'no Playwright install skips the check' 0 'visual (advisory): skipped: Playwright is not installed; run pnpm install' none "$ws" --
rm -- "$repo/scripts/visual-image.sh"
case_ 'a missing pin file skips the check' 0 'visual (advisory): skipped: scripts/visual-image.sh is missing' none "$ws" --

printf 'visual.test.sh: %s passed, %s failed\n' "$passed" "$failed"
[[ "$failed" == 0 ]]

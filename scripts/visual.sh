#!/usr/bin/env bash
# Advisory visual regression (plan gate 10, decision D4). It compares light and dark screenshots of the overlay
# components with the baselines under packages/tabler-vue/test/visual/__screenshots__, in a browser from the pinned
# Playwright image (scripts/visual-image.sh), reached through TABLER_VUE_VISUAL_WS.
#
#   bash scripts/visual.sh           report differences; always exits 0, so it never fails the gate
#   bash scripts/visual.sh --update  remake the baselines; exits 1 when it cannot
#
# Baselines are made only in the pinned image, so with no browser from it this skips rather than compare against a
# different renderer. See docs/contributing/visual-regression.md.
set -uo pipefail

update=0
case "${1-}:$#" in
  :0) ;;
  --update:1) update=1 ;;
  *) printf '%s\n' 'usage: visual.sh [--update]' >&2; exit 2 ;;
esac

# Advisory skips exit 0 for the check, 1 for an update, which must never pass without making baselines.
skip() {
  printf 'visual (advisory): skipped: %s\n' "$1"
  exit "$update"
}

script_dir=$(CDPATH='' cd -P -- "$(dirname -- "$0")" && pwd -P) || skip 'cannot find the scripts directory'
repo=$(git -C "$script_dir" rev-parse --show-toplevel 2>/dev/null) || skip 'not inside the repository'
CDPATH='' cd -- "$repo" || skip 'cannot enter the repository'
# shellcheck source-path=SCRIPTDIR source=visual-image.sh
. "$script_dir/visual-image.sh" 2>/dev/null || skip 'scripts/visual-image.sh is missing'

endpoint=${TABLER_VUE_VISUAL_WS-}
if [[ -z "$endpoint" ]]; then
  skip 'no pinned browser; start one with scripts/visual-server.sh and set TABLER_VUE_VISUAL_WS'
fi
installed=$(node -e 'process.stdout.write(JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")).version)' \
  node_modules/playwright/package.json 2>/dev/null) || skip 'Playwright is not installed; run pnpm install'
if [[ "$installed" != "$TABLER_VUE_VISUAL_PLAYWRIGHT" ]]; then
  skip "Playwright $installed is installed, the pinned image has $TABLER_VUE_VISUAL_PLAYWRIGHT; bump scripts/visual-image.sh and remake the baselines"
fi
# A dead endpoint is named as such, not reported as a screenshot difference.
if ! node -e '
const url = new URL(process.argv[1])
const port = Number(url.port || (url.protocol === "wss:" ? 443 : 80))
const socket = require("net").connect({ host: url.hostname.replace(/^\[|\]$/g, ""), port })
socket.setTimeout(5000, () => process.exit(1))
socket.on("connect", () => process.exit(0))
socket.on("error", () => process.exit(1))
' "$endpoint" 2>/dev/null; then
  skip "no pinned browser answers at $endpoint; start one with scripts/visual-server.sh"
fi

# The baselines are of the latest @tabler/core and are written only on purpose, whatever the shell holds.
if [[ "$update" == 1 ]]; then
  if env -u CI -u UPDATE_SNAPSHOT -u TABLER_VUE_CORE pnpm exec vitest run --project visual --update; then
    printf '%s\n' 'visual: baselines updated; review the PNGs before committing them'
    exit 0
  fi
  printf '%s\n' 'visual: the update failed; see above'
  exit 1
fi

# CI mode makes a missing baseline a failure instead of writing one into the tree.
if env -u UPDATE_SNAPSHOT -u TABLER_VUE_CORE CI=true pnpm exec vitest run --project visual; then
  printf '%s\n' 'visual (advisory): every screenshot matches its baseline'
else
  printf '%s\n' 'visual (advisory): a screenshot differs from its baseline, or the run failed; see above. This never fails the gate.'
fi
exit 0

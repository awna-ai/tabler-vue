# shellcheck shell=bash disable=SC2034
# The pinned browser for visual baselines (plan gate 10). Sourced by visual.sh and visual-server.sh.
# The image's Playwright version must equal the installed `playwright` devDependency: visual.sh skips on a mismatch.
# On a bump, change both lines together and remake the baselines with `bash scripts/visual.sh --update`.
TABLER_VUE_VISUAL_PLAYWRIGHT=1.65.1
# The linux/amd64 manifest of mcr.microsoft.com/playwright:v1.65.1-noble, by digest, so the renderer, its fonts and
# its platform never change under the baselines.
TABLER_VUE_VISUAL_IMAGE=mcr.microsoft.com/playwright:v1.65.1-noble@sha256:766137e2d9caad4744187e53cdc89320ba6f2eb57cff097374020944b44dd0a9

#!/usr/bin/env bash
# Starts or stops a Playwright server in the pinned image (scripts/visual-image.sh) for scripts/visual.sh.
#
#   bash scripts/visual-server.sh start   print the WebSocket endpoint to pass as TABLER_VUE_VISUAL_WS
#   bash scripts/visual-server.sh stop
#
# It talks to whichever Docker the environment selects (DOCKER_HOST or the current context). The server listens on
# the Docker host's loopback only, at TABLER_VUE_VISUAL_SERVER_PORT (default 3000), with no authentication: anyone
# on that host can use it while it runs, so stop it when you are done. When the Docker host is another machine,
# forward the port first (for example `ssh -N -L 3000:127.0.0.1:3000 <host>`). The image is linux/amd64, so the
# Docker host should be amd64 too.
set -euo pipefail

script_dir=$(CDPATH='' cd -P -- "$(dirname -- "$0")" && pwd -P)
# shellcheck source-path=SCRIPTDIR source=visual-image.sh
. "$script_dir/visual-image.sh"
name=${TABLER_VUE_VISUAL_CONTAINER:-tabler-vue-visual}
port=${TABLER_VUE_VISUAL_SERVER_PORT:-3000}
if ! [[ "$name" =~ ^[a-zA-Z0-9][a-zA-Z0-9_.-]*$ ]]; then
  printf 'visual-server: TABLER_VUE_VISUAL_CONTAINER must be a container name, not %s\n' "$name" >&2
  exit 2
fi
if ! [[ "$port" =~ ^[1-9][0-9]{0,4}$ ]] || ((port > 65535)); then
  printf 'visual-server: TABLER_VUE_VISUAL_SERVER_PORT must be a port number, not %s\n' "$port" >&2
  exit 2
fi

case "${1-}:$#" in
  start:1)
    # The server's JavaScript comes from npm at the exact pinned version, as Playwright's own Docker guide runs it.
    # --shm-size gives Chromium the shared memory it needs without sharing the host's IPC namespace.
    docker run --detach --rm --init --name "$name" --shm-size=1g \
      --cap-drop=ALL --security-opt no-new-privileges --pids-limit 1024 --memory 4g \
      --publish "127.0.0.1:$port:3000" --user pwuser --workdir /home/pwuser "$TABLER_VUE_VISUAL_IMAGE" \
      /bin/sh -c "npx -y playwright@$TABLER_VUE_VISUAL_PLAYWRIGHT run-server --port 3000 --host 0.0.0.0" >/dev/null
    trap 'docker rm --force "$name" >/dev/null 2>&1 || true; exit 1' INT TERM
    for _ in $(seq 1 120); do
      logs=$(docker logs "$name" 2>&1 || true)
      if [[ "$logs" == *'Listening on'* ]]; then
        printf 'ws://127.0.0.1:%s/\n' "$port"
        exit 0
      fi
      if ! docker inspect "$name" >/dev/null 2>&1; then
        printf '%s\n' 'visual-server: the container exited before the server started' >&2
        exit 1
      fi
      sleep 1
    done
    printf '%s\n' 'visual-server: the server did not start within 120 seconds; stopping it' >&2
    docker rm --force "$name" >/dev/null 2>&1 || true
    exit 1
    ;;
  stop:1)
    docker rm --force "$name" >/dev/null 2>&1 || true
    ;;
  *)
    printf '%s\n' 'usage: visual-server.sh start|stop' >&2
    exit 2
    ;;
esac

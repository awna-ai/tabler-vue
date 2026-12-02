# Visual regression

Visual regression is **advisory**: it reports screenshot differences and never fails the gate (plan gate 10,
decision D4). It covers the overlay components in light and dark: tooltip, popover, collapse, accordion, tabs,
segmented control, nav overflow, a single toast, the toast host with two toasts from `useToast`, carousel and modal.
`useModal` opens the same `TModal`, so the modal shot covers it.

## Why a pinned browser

Fonts, anti-aliasing and Chromium builds differ between machines, so a screenshot taken on a laptop never matches one
taken in CI. The baselines are made only in one browser: the Playwright Docker image pinned by digest in
`scripts/visual-image.sh` (linux/amd64). Vitest runs on your machine and drives that browser over Playwright's
WebSocket connection. Through that connection the browser reaches only the test server's port on your machine; the
container's own network is not limited.

The browser can write files in the repository through Vitest's API, which screenshots need (running commands is
off). So only ever point `TABLER_VUE_VISUAL_WS` at a server started from the pinned image. The server's JavaScript
comes from npm at the exact pinned version when the container starts, as Playwright's own Docker guide runs it.

With no such browser, or when the endpoint does not answer, `scripts/visual.sh` says so and skips. It never compares
against your local Chromium.

## Run it

You need Docker on an amd64 host.

```sh
bash scripts/visual-server.sh start      # prints ws://127.0.0.1:3000/
TABLER_VUE_VISUAL_WS=ws://127.0.0.1:3000/ pnpm test:visual   # report only; exits 0 even when one differs
bash scripts/visual-server.sh stop
```

Set the variable for that one command rather than exporting it: while it is set, the `visual` project exists, and a
bare `vitest run` would include it. The server listens on the Docker host's loopback only, with no authentication, so
stop it when you are done. If Docker runs on another machine, forward the port first, for
example `ssh -N -L 3000:127.0.0.1:3000 <docker host>`. `TABLER_VUE_VISUAL_SERVER_PORT` changes the server's port, and
`TABLER_VUE_VISUAL_PORT` changes the test server's port (default 63415).

The local gate (`scripts/ci-local.sh`) runs the same check after the required checks and prints its result. A
difference writes the actual screenshot and a diff under `.vitest/attachments/`; the reference is the committed
baseline.

## Update the baselines

After a change that is meant to look different, remake the baselines in the pinned browser and review every PNG
before you commit it:

```sh
TABLER_VUE_VISUAL_WS=ws://127.0.0.1:3000/ bash scripts/visual.sh --update
git status packages/tabler-vue/test/visual/__screenshots__
```

The update fails (exit 1) when no pinned browser is reachable, so it never passes without writing baselines.

## Bumping Playwright

The image's Playwright must equal the installed `playwright`. After a Playwright bump, the check skips with a message
until you change both lines in `scripts/visual-image.sh` (the version and the new image's linux/amd64 digest) and
remake the baselines.

# Decisions: tabler-vue

These are durable decisions specific to this repo. The full program decision log (D1–D10, with
rationale) is in the maintainer's program plan, kept outside this public repo. This file holds the
conventions that outlive that plan.

**How to record a new decision:** evergreen conventions go in the topical sections. A one-off ruling
that reverses or refines one gets a dated `## YYYY-MM-DD` section at the bottom, citing the commit and
any backing plan. ADRs land under `docs/adr/` from P1.

## Workflow

- **Tracker:** a Trello board, one card per plan phase (lists Backlog → To Do → Parked → In Progress →
  In Review → Done). Link the backing card in every PR body.
- **One branch per task**, each in an isolated worktree. Commits are atomic, with no AI
  attribution trailers. Every PR merges once all required checks are green.
- **Plans, briefs and handoffs are kept outside this public repo** (moved out 2026-12-02 at the public
  release). They are kept after shipping and archived with an execution record, never deleted.

## Architecture (locked 2026-10-06)

- **Component prefix `T`** (D1).
- **Behaviour layer:** Reka for Dialog, DropdownMenu, Tabs and Accordion; floating-ui for Tooltip and
  Popover; upstream Tabler classes for the widgets, through `useTablerWidget` (D5).
- **Tabler CSS is a peer dependency** with range `>=1.6.0 <2`. CI tests the min and latest versions.
- **Upstream changes are read from the docs `classnames:` frontmatter** and diffed per bump (D6).
- **Out of scope for 1.0:** charts, rich-text editors, maps, a Nuxt module, and Tabler's extra CSS
  bundles.

## 2026-11-24

`TDropdownPanel` uses Reka Popover with menu positioning (plan P1.5e and ADR-001), provides its body as the layer for nested menus, and shares the Tab-out rule that makes a portalled overlay behave as if it sat after its trigger: Tab closes at the boundary and moves to the next tab stop or back to the trigger when it is last, while Shift-Tab closes to the trigger, following the WAI-ARIA APG menu button tab sequence. Tabler's own `.popover` component (P4) stays on floating-ui.

## 2026-11-26

`TTooltip` and `TPopover` (plan row P4) are built on floating-ui, as D5 says, from the P1 tooltip spike. Both take their trigger through a `trigger` slot rendered by Reka's `Primitive as-child`, as `TCollapse` and `TDropdownPanel` do, and pass the component's attributes to that trigger. The popover is a non-modal `role="dialog"` (Bootstrap marks it `role="tooltip"`, which allows no controls inside): it moves focus in as it opens, returns it to the trigger when it closes from inside, and sends a Tab out of it where it would go after the trigger, by the dropdown panel's Tab-out rule. The tooltip shows on hover and on keyboard focus (`:focus-visible`), stays open while the pointer crosses onto it, and joins its id to the trigger's own `aria-describedby`. Escape goes through one document listener shared by every shown tooltip and popover: it closes only the newest, leaves an Escape inside a Reka layer nested in it to that layer, and prevents the event so an enclosing dialog stays open.

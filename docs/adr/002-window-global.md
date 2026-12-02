# Datepicker window global

## Status

Accepted.

## Context

Tabler's Datepicker reads its calendar implementation only from `window.VanillaCalendarPro`. Without that object its constructor returns an inert instance. The calendar namespace supplies `Calendar` and the extensions Tabler registers. Importing Tabler at module scope would also read `document` on the server.

## Decision

The Datepicker loader makes one sanctioned window write: `const calendar = await import('vanilla-calendar-pro')`, then, unless the global already holds a `Calendar` class, `window.VanillaCalendarPro` is set to that namespace with its HTML options dropped (below). It runs only on the client when a Datepicker mounts, never when the module is imported. Checking for a `Calendar` class preserves a copy the page supplied before or during the import. A page that sets this global vouches for that object, which the loader trusts as the calendar implementation.

`vanilla-calendar-pro` is an optional peer needed only by consumers who use the Datepicker. Our declarations never name its types. There is no global Window interface augmentation.

The loader imports Tabler's own Datepicker source, `@tabler/core/js/src/datepicker.ts`, never the package's entry. Vite bundles that module and the Bootstrap helpers it imports (`base-component`, four `dom` modules and three `util` modules) into the widget's chunk at tabler-vue's build; the build bundles only the exact specifiers of the tier-3 widget modules (`tabler-widgets.js`, shared by the build and the lint rule) and keeps every other `@tabler/core` path external, so Tabler's CSS stays the consumer's peer. Type checks read Tabler's matching declarations in `dist/types/src/` through a `paths` entry, because Tabler's source does not compile under this package's stricter compiler options. In library source a lint rule allows a `@tabler/core` value import only for those exact widget specifiers and for CSS files under `dist/` (no empty, `.` or `..` segments), case-sensitively, and bans inline `type` specifiers that would leave a side-effect import behind, non-literal dynamic imports, `import.meta.glob`, re-exports from `@tabler/core`, `require` and dynamic imports into `node_modules`; a node spec keeps every SFC `<script>` block inline. A node spec walks each allowed module's import graph and fails if it reaches any file outside a pinned list of nine helpers, such as `js/src/bootstrap.ts` or a Bootstrap component; it checks which modules are reachable, not which selectors the widget itself registers: Tabler's own dropdown, tooltip, popover, tab, toast and sidebar modules import that aggregate, which would arm the page-wide Data API again, so they are not on the list.

The whole bundle is ruled out. `@tabler/core`'s `module` is `dist/js/tabler.esm.js`, and importing it runs Bootstrap's entire Data API at module scope: about 18 delegated `document` listeners plus on-load sweeps. One of them, the capture-phase delegated `Dropdown.dataApiKeydownHandler`, matches the `.dropdown-menu` that `TDropdown` and `TDropdownPanel` render. On Escape, ArrowUp or ArrowDown it prevents the default action and then calls `Dropdown.getOrCreateInstance(null)` when no Bootstrap toggle is found, which throws; Reka's dismissable layer skips a default-prevented Escape, so the library's menus stopped closing once any widget had loaded. The bundle does not export its `EventHandler`, and its sidebar module adds a raw `document` click listener, so the Data API cannot be switched off after import. Each allowed widget module registers only its own Data API. For the Datepicker that is `click` and `focusin` delegations and an on-load `initAll`, all keyed to `[data-bs-toggle="datepicker"], [data-tblr-toggle="datepicker"]`, which the library's markup never renders.

Pinning Tabler's widget JavaScript at our build has a cost: an upstream widget fix reaches users with a tabler-vue release, which the Dependabot `@tabler/core` bump drives, rather than with the consumer's own `@tabler/core` upgrade. In exchange the widget code does not vary with the consumer's `@tabler/core`, which supplies only the CSS. The bundled version is whatever the build installs: the lockfile's for this repo's builds; a git-tag install that builds `dist/` in the consumer's clone gets the clone's own resolution of the `^1.7.5` devDependency, which is not verified to follow the lockfile. Two residuals remain: a consumer page that loads Tabler's own JavaScript (a script tag or its own import) still arms the page-wide Data API and breaks `TDropdown`'s Escape, and our bundled copy keeps its own instance and event registries, so the page's `data-bs-toggle="datepicker"` markup would get a handler from each copy.

`useTablerWidget` owns each widget's lifecycle. It loads once after mount, creates on the current element with the current config, and creates nothing if unmounted while loading. Config changes while loading are read when creation becomes possible. After loading, it watches the element and deep config changes. It recreates only when the element changes or the config differs structurally from a snapshot taken at creation: plain objects and arrays compare recursively by own enumerable keys, and other values compare with `Object.is`. An element that appears after loading gets an instance; a null element disposes without creating. Recreation and unmount clear the instance reference before disposal, and disposal failures propagate without leaving a stale reference. A creation failure disposes any half-built registered instance; errors during that cleanup are ignored so the creation error is exposed. Load and creation failures are caught and exposed without console output; successful recreation clears the error.

## Consequences

The same loader rule ships the public widgets: the switch icon and the clipboard first, then the Datepicker as `TDatepicker` (see _The shipping rules_ below). Their chunks reach `dist/` under `dist/vendor/tabler-core/`, named by the build's `outputFileName` rather than the package store's `node_modules/.pnpm/...` path, and the package ships Tabler's and Bootstrap's MIT notices in `THIRD-PARTY-NOTICES.md`, sourced from Tabler's `LICENSE` at the `@tabler/core@1.7.5` tag and Bootstrap's at `v5.3.8` (the installed `@tabler/core` ships no LICENSE file). Each loader declares the type it returns, so no built declaration names `import("@tabler/core/js/src/...")`, which a consumer's compiler would resolve to their own Tabler source; The build also strips the bundler's `// <source path>` comments that name `node_modules`, whose package-store path varies with the install. `scripts/check-dist.ts` fails the gate on a `dist/node_modules` directory or any built file that names a `node_modules/` path, on such a declaration, and on vendored code shipped without both notices.

An inline calendar keeps the calendar's clone in place of the element Vue rendered, which a component cannot hand over, so `TDatepicker` has no inline mode; its docs page says so.

How the public Datepicker settled the spike's open items:

- _The popup behind an open `TModal`_ (measured by the spike: input mode appends it to `document.body`, with Tabler's datepicker z-index of 1000 below the modal's 1055, and the open modal sets the body's `pointer-events: none`). When the popup opens, `TDatepicker` moves it into the nearest overlay's layer (the one `TDropdown` and `TPopover` portal into) and places it under the field with floating-ui, whose position, resolved after the calendar's own, wins. In a dialog it then sits above the dialog, inside its focus scope and pointer layer, and a picked day leaves the modal open. Escape is marked handled in the capture phase while the popup is open, so the modal or popover under it stays open; the calendar closes itself on its own listener. The calendar's own listener hides it before a bubbling guard would run, and Vue drops a watcher-driven escape entry in the microtask between the two listeners, so the shared escape stack could not be used. The spike's `test.fails` case and its cause case moved to `datepicker.spec.ts` as passing cases.
- _Tabler 1.6.0's CSS under the 1.7.5 widget's markup._ 1.6.0's `tabler.css` styles the calendar (`[data-vc=calendar]` and its custom properties) but lacks the week-number rules, so `TDatepicker` offers no week numbers. A browser case reads Tabler's calendar styles on the open popup, and the whole spec runs on both stylesheets (the `min` leg), so the page declares `since: '@tabler/core 1.6.0'`. The popup's classes are the calendar's own (`vc-*`), which Tabler styles through `data-vc` attributes, so the class contract covers the field the component renders, not the popup.
- On import, each widget's own `initAll` scans the page for its selector, and several are un-namespaced attributes a page may already use (`[data-mask]` for input-mask, `[data-sortable]`, `[data-countup]`), so matching consumer markup is initialised as soon as that widget loads. Each public widget documents its selector in the widgets guide (`docs/guide/widgets.md`), as the switch icon and clipboard do.
- `useTablerWidget`'s structural comparison and snapshot now follow cycles, and after a creation failure only a changed element or config retries. Functions and `Date` values still compare by identity, so a fresh one on each render recreates the widget; the widgets guide says so.
- The calendar writes its `layouts`, `popups[].html` and date-range tooltip HTML into `innerHTML` through its `sanitizerHTML` option, whose default returns the string unchanged. `TDatepicker` has no prop for those options, drops `data-bs-*` and `data-tblr-*` attributes from its field, and sets every option Tabler's Datepicker reads itself, `vcpOptions: {}` included (Bootstrap's base class merges an element's `data-bs-*` attributes into the config before the component's own). Tabler's Data API still arms page markup carrying `data-bs-toggle="datepicker"`, at load and on any later click or focus, with options from its attributes, so the namespace the loader writes is the calendar's with a `Calendar` subclass that drops `layouts` and `popups` from every calendar: the library passes neither. The global is written when it holds no `Calendar` class (nothing, or an element whose id is `VanillaCalendarPro`); a page's own calendar is kept, and the page vouches for it, its HTML options included.

The widget code is the 1.7.5 source installed at build time. Tabler 1.6.0's own Datepicker had a `dispose()` that left Vue's input detached after a recreate and accepted no pattern-string `dateFormat`; neither reaches a consumer now, since 1.6.0 supplies only CSS. A Tabler upgrade that changes the widget source is adopted through the Dependabot bump, with these specs run against it.

## Evidence

The installed `@tabler/core/js/src/datepicker.ts` constructor, `_initCalendar`, `_calendarExtensions`, `_buildCalendarOptions` and `dispose` establish the global requirement, extension registration, theme detection and element restoration. `js/src/bootstrap/base-component.ts` supplies `getOrCreateInstance` and instance removal. `dist/js/tabler.esm.js` contains the bundle's Data API registrations and on-load passes, including the `.dropdown-menu` keydown delegation; `js/src/datepicker.ts`'s module-scope code is only its own two delegations and `initAll`, and the helper modules it imports make no module-scope calls. The installed calendar's `index.d.ts`, `types.d.ts` and `options.d.ts` describe its namespace, context and configuration.

`tabler-widget.spec.ts` specifies deferred creation, current config, unmount during loading, deep config recreation, disposal order, teardown, missing elements and error recovery. `widgets.ssr.spec.ts` specifies server rendering without loading or warnings and module imports without browser globals.

`datepicker-spike.spec.ts` specifies both themes: `Escape closes the dropdown before loadDatepicker (control)`, `after loadDatepicker dropdown Escape is not defaultPrevented and nothing throws`, `after loadDatepicker Escape closes the dropdown`, `after loadDatepicker a consumer's data-bs-toggle dropdown stays inert`, `opens and picks a date, emits the dates and hides the popup`, `config recreate preserves the input node and owns only one popup`, `unmount removes the popup and the registered instance`, `mount sets the calendar namespace without a bootstrap global`, `loader preserves a page-provided global`, `open calendar has no axe violations` and `fixture emits only classes in the class contract`. With the loader importing the whole bundle instead, the three post-load dropdown cases fail in both themes; with the per-widget source they pass. `vite-externals.node.spec.ts` specifies which import paths the build keeps external, and `lint-rules.node.spec.ts` the whole-bundle import ban. A build with the loader as an extra entry emits Tabler's `js/src/datepicker` and its Bootstrap helpers into the output (under a `node_modules/.pnpm/...` path, which the public Datepicker must tidy), contains no `dataApiKeydownHandler`, and imports no bare `@tabler/core`. In the axe helper, `{ incomplete: true }` additionally rejects incomplete colour-contrast results only, not incomplete results for every rule.

## The shipping rules (amended with the first public widgets)

Every public widget follows these, and they are checked as follows:

- It wraps upstream's class through `useTablerWidget` (a directive through `createWidgetDirective`, and confetti through `useConfetti`, below) and a loader in `src/widgets/` that declares the instance type it returns.
- A load or create failure is emitted as `load-error` with the reason (a directive dispatches it as a DOM event; `useConfetti` sets its `error` ref), never written to the console, and the markup stays without its behaviour (`switch-icon.spec.ts`, `clipboard.spec.ts`).
- Its browser spec checks, in both themes, that unmounting leaves no instance registered on the element and no element in `<body>` (`test/support/widget-lifecycle.ts`).
- A class that only upstream's widget JavaScript reads or sets, which no stylesheet defines, is accepted by the class contract only when it is listed in `widgetHookClasses` with the source that names it (today `clipboard-label`, `clipboard-feedback` and `copied`, from `js/src/clipboard.ts`).
- Where upstream sets a state class a re-render would overwrite (the switch icon's `switch-icon-loading`), the component renders that state from its own record, so the two never disagree. Where upstream's code can run after `dispose()` (the clipboard's copy resolving later), the loader's subclass skips it.
- Before it creates, `useTablerWidget` disposes any instance already on the element: it creates only when it holds none of its own, and Tabler's page scan arms matching markup with the page's options when a chunk first loads. So the component's own config and subclass always apply.
- A chunk that fails to load is not retried while the component stays mounted; a widget that threw while starting is retried when its element or config changes, and losing its element clears the failure.
- Upstream's own events carry namespaced names (`change.bs.switch-icon`), which a template listener cannot name, so a component listens on its element and removes the listener before unmount.
- A widget that attaches to an element the app renders (`v-autosize` and `v-input-mask`) is a directive built with `createWidgetDirective` (`src/widgets/widget-directive.ts`), the directive form of `useTablerWidget`'s lifecycle: it loads once per element after `mounted`, creates on the element with the config of the binding value (`null` means no widget), disposes a page-scan instance first, recreates only for a structurally different config, runs the widget's own `updated` step after each render, disposes before unmount and adds nothing to a server render (`getSSRProps`). A directive cannot emit, so a failure is a non-bubbling `load-error` DOM event on the element, with the reason in `event.detail` (`widget-directive.spec.ts`, `autosize.spec.ts`).
- A widget with no element of the app's (confetti) is a composable: `useConfetti` loads on the first burst, gives Tabler's instance an element of its own that never enters the page, exposes a failure in an `error` ref, and disposes when its effect scope ends; pieces already falling still land, then Tabler removes its canvas (`confetti.spec.ts`), so the rule that unmounting leaves no element in `<body>` holds for confetti once they have landed. Tabler checks only that each confetti option is a number, so `useConfetti` keeps each within bounds: an infinite count hangs the page and a zero speed never lets the pieces land. Markup bursts through Tabler's own click handler with unchecked options; the widgets guide says so.

## The SortableJS global (amended with the sortable list)

Tabler's Sortable, like its Datepicker, reads its library only from `window`: `js/src/sortable.ts` constructs
`new window.Sortable(this._element, this._config)` and is inert without it. So `loadSortable` (`src/widgets/sortable.ts`)
makes the same kind of write, the second one: `await import('sortablejs')`, then, when `window.Sortable` holds nothing, a falsy value or an
element (named access: an element whose `id` or `name` is `Sortable`), it is set to SortableJS. It runs only on the client when a `TSortable` mounts. Anything
else under that name is the page's own copy, which is kept and which the page vouches for; if it is not SortableJS,
the list can stay inert or fail to start with `load-error`. A falsy value is replaced too, since Tabler's Sortable
would stay inert on it. `sortablejs` is an optional peer, kept external at our build like the calendar, and its types
(`@types/sortablejs`) are a development dependency only: no public declaration names them.

- SortableJS moves the dragged element itself, but Vue owns the list's nodes. `TSortable` records the dragged node's
  next sibling when a drag starts and, on SortableJS's `onUpdate`, puts the node back before it (or at its old
  index, if that sibling has gone), then emits the new order for Vue to render (`sortable.spec.ts`). Each list has a
  SortableJS group of its own with `pull: false` and `put: false`: SortableJS's default group lets any other list
  that takes drops (an app's, or `[data-sortable]` markup) take a node out, and only `remove` would fire, so Vue's
  node would be left in a foreign list. The component sets every SortableJS option it relies on (`draggable`,
  `group`, `handle`, `sort`, `disabled`, `animation` and both callbacks) and drops `data-sortable`, `data-bs*` and
  `data-tblr*` attributes from its list, since Bootstrap's base class (which reads any `dataset` key starting with
  `bs`, with no separator: `data-bsgroup` is the option `group`) and Tabler's Sortable merge options from them.
- SortableJS has no keyboard support, so `TSortable` adds Alt with an up or down arrow, keeps the focus on the moved
  item and announces its new place in a status.
- On import, SortableJS adds its own document listeners for drags, and Tabler's `initAll` starts SortableJS on any
  `[data-sortable]` element on the page, with options from that attribute's JSON. The widgets guide lists the selector
  and tells apps to strip the attribute from untrusted HTML.

## The input mask's window global (added with `v-input-mask`)

Tabler's InputMask, `js/src/input-mask.ts`, reads IMask only from `window.IMask` and is inert without it, like the
Datepicker's calendar. So the input-mask loader makes the third sanctioned window write, by the same rule: it reads
`window.IMask`, imports `imask`, and leaves the global as the page had it when that value is IMask (a function carrying
its `InputMask` class), otherwise sets it to the imported IMask. IMask's own ESM entry writes `globalThis.IMask` at
module scope when it is first imported, over anything already there, so the loader puts a page's own copy back after
the import. The check runs on every load. A page that sets this global vouches for that object. It runs only on the
client when a `v-input-mask` element mounts, never when the module is imported.

`imask` is an optional peer (`^7.6.1`, the range Tabler's own devDependency names), needed only by consumers who use
the directive; the build keeps it external, and no declaration names its types. Its runtime dependency,
`@babel/runtime-corejs3`, brings `core-js-pure`, whose install script prints a funding banner and writes a marker
file in the temp directory; the workspace denies that script (`allowBuilds`). IMask's ESM build imports neither, so neither reaches a consumer's bundle.

The directive and the loader's subclass of Tabler's InputMask make these changes, each a browser case in
`input-mask.spec.ts`:

- The directive's binding is the only source of options: the subclass merges no attribute of the field (`data-mask`,
  `data-mask-visible`, `data-bs-config`, or any name starting with `data-bs` or `data-tblr`), and the directive removes `data-mask` and
  `data-mask-visible` from its field when it mounts, before the chunk loads (`createWidgetDirective`'s `beforeLoad`, run again after each update until the chunk has loaded),
  because the chunk's first-load page scan would otherwise start a mask there that rewrites the value before the
  directive disposes it. So markup that falls through to the field cannot change its mask or its value.
- `v-model` holds the value the field shows. Vue's model reads the field on each input event before IMask rewrites it,
  and IMask's `accept` event does not fire when it puts back a key it refused, so the subclass notes the field's value
  as each input event arrives (a capture listener on the field) and, once IMask's listener has run, dispatches one more
  `input` event when the field now shows something else. IMask's listener sees that event as no change. Outside an
  input event (undo and redo, the commit on blur, the end of an IME composition on `TInput`, whose model writes on `compositionend` with no input event after) IMask's `accept` event tells the
  model the same way. Creation tells it when IMask formats a value the field already held. A capture listener on
  the target runs before the field's other listeners in current engines (Chromium is the one tested).
- Tabler's `update()` only syncs IMask from the field; a value the app sets reaches the field through Vue, not typing,
  so the subclass's `update()` hands that value to IMask, which formats it, and tells the model. Vue renders in the
  microtask checkpoint between a key's listeners, before IMask's has run, so `update()` does nothing while an input
  event is being handled: handing IMask the typed value then would move the caret to the end and commit the value.

On load, the module's `initAll` starts Tabler's InputMask on every `[data-mask]` element of the page, with its pattern
from that attribute and IMask's options from the element's attributes whose names start with `data-bs` or `data-tblr` (no hyphen needed, `data-bs-config` JSON included). IMask writes only the element's
`value` (or `textContent` for an editable element), so such markup formats what is typed into it and nothing more; the
widgets guide lists the selector and the attributes to strip.

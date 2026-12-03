# tabler-vue

## 0.2.0

### Minor Changes

- fbd11fb: Add TNavbar's stacked two-row header, with the toggler, brand and end slot in the top bar and the menu below, and render badges at the end of dropdown items.
- 35f368a: Add section headings in TSidebar's items and a footer slot for Tabler's user menu, and add TDropdown's side prop to open a menu above or below its trigger with collision handling.

### Patch Changes

- d33e446: Prepare the package for npm: add its repository, homepage, issue tracker, keywords and public publish access, and ship a package README.

## 0.1.0

### Minor Changes

- e5b8151: Add an accordion, with one or many sections open, and a collapse, both animated with Bootstrap's own height transition and bound with `v-model`.
- e5b8151: Add `TAsyncState` and its `AsyncState` type for loading, empty, error and ready content, with configurable strings and focus-preserving retry controls.
- e5b8151: Add the `v-autosize` directive, which makes a textarea grow with its content through Tabler's own autosize widget, and the `useConfetti` composable, which pours Tabler's confetti over the page from a call and draws nothing when the user prefers reduced motion. Both load Tabler's widget code only in the browser and add nothing to a server render. A directive cannot emit, so `v-autosize` reports a failure to start as a `load-error` DOM event on its textarea; `useConfetti` returns it in an `error` ref.
- e5b8151: Add TButton and TBadge.
- e5b8151: Add composable cards with decorative status bars and stamps, heading titles, and ribbons with accessible icon labels.
- e5b8151: Add a carousel with slide and fade transitions, indicators, keyboard control and an accessible autoplay.
- e5b8151: Add a check, a radio group and a switch: one check or switch takes a boolean `v-model`, a check group an array of the checked values, and a radio group the checked value, and each reads its form field.
- e5b8151: Add reactive locale strings and direction configuration through provideTablerVue, useTablerVue and TConfigProvider.
- e5b8151: Add TConfirm, TConfirmHost and useConfirm for controlled and queued confirmation dialogs, with a modal closed event after the fade and describedBy for accessible descriptions.
- e5b8151: Add the opt-in `tabler-vue/extras.css` with a WCAG AA contrast mode.
- e5b8151: Add `TDatagrid` and `TDatagridItem`, Tabler's label and value grid, as a description list that pairs each value with its label.
- e5b8151: Add `TDatepicker`, a date field with Tabler's calendar popup. Its `v-model` is the picked date as `YYYY-MM-DD` (or an array in `multiple` and `range` modes), and it takes a display format, minimum and maximum dates, a locale, the first weekday, the popup's placement, the control sizes and the form field's state. Inside a modal, offcanvas or popover the calendar opens in that overlay and Escape closes only the calendar. It needs the optional peer `vanilla-calendar-pro`. A calendar that fails to load makes the component emit `load-error`. The calendar it installs drops its HTML options (`layouts` and `popups`), and the field drops `data-bs-*` and `data-tblr-*` attributes.
- e5b8151: Add dropdown menus, row actions and form panels with nearest-layer portals and shared Tab focus handling.
- e5b8151: Add alerts, spinners, single and stacked progress bars, placeholders, and empty blocks with localized accessible labels.
- e5b8151: Add a form field, a text input and a textarea: the field links its label, hint and validation feedback to the control inside it, and both controls take `v-model`.
- e5b8151: Add button lists, avatars and avatar lists, removable tags and tag lists, and accessible statuses and status dots.
- e5b8151: Add an image check, a color input and a file input: the image check is Tabler's radios or checkboxes with a picture for each option, in columns, with captions or an `image` slot for avatars; the color input is Tabler's colour swatches from its colour names, single or multiple, square or round; and the file input is Tabler's native file control with `multiple`, `accept`, sizes and a `v-model` of the chosen files that a parent can reject or change. Each reads its form field.
- e5b8151: Add tracking, signal, legend lists and read-only star ratings with accessible names and configurable locale strings.
- e5b8151: Add an input group and a range: the input group is Tabler's text, icons or buttons before and after one form control, flat or sized, with an input group text for icons and links, and the range is Tabler's native range slider with a number `v-model`, `min`, `max` and `step`; each control reads its form field.
- e5b8151: Add the `v-input-mask` directive, which formats what is typed into an input as a pattern (a phone number, a date)
  through Tabler's own input-mask widget and IMask. IMask is a new optional peer (`imask`), needed only by apps that use
  the directive. The input's `v-model` (not `v-model.lazy`) holds the value it shows, and a value the app sets is formatted on
  the next render. The directive's value is its only source of options, it loads Tabler's widget code only in the browser and
  adds nothing to a server render, and it reports a failure to start as a `load-error` DOM event on its input.
- e5b8151: Add TModalHost and useModal: open a component in a Tabler modal from code, with a handle that closes it and a promise of its result. Modals opened this way stack above any open modal, and every pending result resolves when the host unmounts.
- e5b8151: Add TModal with configurable focus, dismissal, layout and closing transitions.
- e5b8151: Add a nav overflow component: a row of nav links that moves the items that do not fit into a More menu, keeping the current item in the row.
- e5b8151: Add TNavbar, Tabler's top navbar: typed nav items with icons, badges and dropdown children, brand and end slots, an item slot for router links, a toggler that opens the menu under its breakpoint without Bootstrap's JavaScript, and the dark, sticky, transparent and overlap variants. The `TNavItem` type is exported for the sidebar.
- e5b8151: Support nested modals with viewport positioning, stacked backdrops and inert lower layers. Keep keyboard dismissal and focus in the topmost modal, and restore focus to the opener, the next dialog or the page when closing.
- e5b8151: Add TOffcanvas with modal and docked modes, accessible focus handling and sliding transitions.
- e5b8151: Add two form widgets that run Tabler's own widget code: an OTP input, one text field drawn as one cell per character with a string `v-model`, paste and Backspace across the cells, groups, masking and a `complete` event; and a password strength field, a password input with Tabler's segmented meter, which emits the level and never logs, stores or sends the password. Both read the form field context and take `invalid` and `valid`. The locale gains `passwordStrength`, `strengthWeak`, `strengthFair`, `strengthGood` and `strengthStrong`.
- e5b8151: Add TPageHeader and TStatTile, with a breadcrumb slot whose navigation label comes from the locale, actions that wrap under the title on narrow screens, a toned change badge and a loading placeholder.
- e5b8151: Add TPage, the page shell: sidebar, navbar, header and footer slots around a main landmark, a skip link that moves focus to the main content with its text from the locale, a centered variant for single-card pages, and the fluid and boxed layouts.
- e5b8151: Add pagination, editable filter chips and scoped table state with configurable interface strings, and expose a close-auto-focus hook on `TDropdownPanel`.
- e5b8151: Add a select and a select group: the select is Tabler's native select with an `options` list or slotted options, a placeholder and sizes, and a select group is Tabler's set of radios or checkboxes styled as buttons, pills or boxes; each takes a `v-model` and reads its form field.
- e5b8151: Add breadcrumbs, steps, progress steps, timelines, list groups and dividers with accessible semantics and configurable locale text.
- e5b8151: Add TSidebar, Tabler's vertical navbar: the same typed nav items as TNavbar, with groups that open their links in place as disclosures (the current one starts open), brand, icon and item slots, a toggler that opens the menu under its breakpoint without Bootstrap's JavaScript, and the dark and end variants.
- e5b8151: Add `TSortable`, a list whose items can be dragged into a new order through Tabler's own sortable widget and SortableJS, which becomes an optional peer. It emits the new order through `v-model` for Vue to render, moves the focused item with Alt and an arrow key, and announces where it went. It loads its widget code only in the browser, sets `window.Sortable` to SortableJS unless the page set its own, and adds nothing to a server render. The locale gains `sortableMoved`.
- e5b8151: Add `TSparkline`, a small inline line, bar, win and loss or circle chart named for assistive technology by its label and values, and `TCountUp`, a number that counts up to its value with grouping, decimals, a prefix and a suffix. Both run Tabler's own widget code: new values redraw the live chart or count on from the current number, and both follow the reduced-motion setting.
- e5b8151: Add the first Tabler widget components: a switch icon, the button that swaps between two icons with a boolean `v-model` and Tabler's cancel-or-wait `toggle` event, and a clipboard button that copies a text and shows a copied word. Both run Tabler's own widget code, compiled into the package under `dist/vendor/tabler-core/` with Tabler's and Bootstrap's MIT notices in `THIRD-PARTY-NOTICES.md`, and emit `load-error` when the widget fails to start. The locale gains `copy` and `copied`.
- e5b8151: Add `TTable` and `TableColumn` for text-safe data tables with sort controls, async states, keyboard row activation and slotted toolbar, cells and footer.
- e5b8151: Add tabs, plain or in a card header, and a segmented control, both with keyboard navigation and `v-model`.
- e5b8151: Add a theme controller with validated settings, storage adapters and Vue dependency injection.
- e5b8151: Add TToast, TToastHost and useToast: Tabler toasts with a queued, positioned host, an autohide that pauses on hover and focus, and a status or alert role by intent. A press on a toast no longer closes an open modal or offcanvas.
- e5b8151: Add a tooltip, shown on hover and keyboard focus, and a popover, opened by a press, both placed with floating-ui and drawn with Tabler's own arrow on the side that faces their trigger.

### Patch Changes

- e5b8151: The package now depends on `reka-ui` for its overlay behaviour layer, with no public API change yet.
- e5b8151: Add an optional peer on vanilla-calendar-pro for the coming Datepicker, with no public API change yet.
- e5b8151: Preserve custom trigger names and Tab focus destinations, distinguish item hints from labels, and scroll tall dropdowns within the viewport.
- e5b8151: Build the library to `dist/` as ES modules with type declarations, and build it on install from git.
- e5b8151: Ship the MIT license text with the package.
- e5b8151: The package now declares `@floating-ui/vue` as a dependency for the coming tooltip and popover; nothing public uses it yet.

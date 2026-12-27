# Pokemon DraftZone — Client

Angular 21 SPA (standalone components, signals, zone-based); `strict` and
`strictTemplates` on. The API lives in the sibling repo `pokemon-draftzone-server`.
Area rules live in nested CLAUDE.md files: `src/pdz/shared/` (primitive details) and
`features/{league-zone,drafts,leagues-home,planner,tier-lists}/`.

## Commands

| Task | Command |
| --- | --- |
| Dev server (local / deployed API) | `npm run local-dev` / `npm run api-dev` |
| Typecheck | `npx ng build --configuration development` |
| All linters + contrast | `npm run lint` (parts: `lint:styles`, `lint:templates`, `lint:ts`, `check:contrast`) |
| Per-component audit | `npm run audit` (`-- --code=hdr`, `-- --json`) |
| Regenerate color ramps | `npm run gen:colors` |
| Deploy to prod | `npm run deploy` (`-- --dry-run`); only when the user asks |

Run `npm run lint` before you finish; it must stay clean. Genuine one-offs go on the
allowlist at the top of the relevant linter, not in a lint-disable comment.

**Never run bare `jest` or `npm test`** (~23 workers exhaust RAM; a hook blocks it). Use
`npx jest --runInBand <path>` (preferred) or `npm run test:safe`. The suite passes on a
clean tree; a failure is yours. `provideAuthStub()` from `@pdz/core/testing/auth-stub`
stands in for Auth0; `setup-jest.ts` polyfills `showModal` and `ResizeObserver`.

## Layout

`src/pdz/{core,layout,shared,features}`, `src/styles/` (tokens, mixins, themes), `tools/`
(linters, audit, contrast, color generator, deploy). Import via `@pdz/core/*`,
`@pdz/shared/*`, `@pdz/features/*`, `@pdz/layout/*`, `@pdz/environments/*`, never deep
relative paths. Route paths are constants in `src/pdz/core/route-paths.ts`.

## Design system

**Read `docs/design-principles.md` before any visual or styling work**; it is the single
source for how the site looks and why. This file holds the enforceable form. Prefer an
existing primitive in `src/pdz/shared/` over hand-rolled markup; extend it when there is a
gap.

**Pages.** Every routed page is wrapped in `<pdz-page type="hub|index|detail|workspace|tool|form|dashboard">`
in its own template. The type sets width, density and header (index and workspace default
to `compact`). The density drives `section-gap`, `stack`, `card-pad` and table padding, so
never hardcode a table's `data-density`; the `density` input asks for the other one (an
owner call). The page component's `:host` is just `display: block` (plus `height: 100%` for
a workspace), with no max-width, padding or gap. `flush` is only for a workspace that owns
its edges. Exceptions with their own layout: `home`, `legacy-homepage`, `not-found`, `external-link`.

Every routed page opens with `<pdz-page-header>` (`title`, `eyebrow`, `subtitle`, `help`,
`logo`, `backLink`, `backLabel`, `compact`, plus projection slots), never a hand-rolled title
bar. `help` is a `pdz-help` beside the title saying what the page is for (a string or
paragraphs). `subtitle` only shows facts about this thing (its description, version), never
explains the page (About and Support excepted). `backLabel` names the destination
("Teams"), never "Back to…". The `eyebrow` shows only
when there is no `backLink`.
A page with no data shows `<pdz-empty-state>`, never a bare sentence or endless spinner;
every `md`/`lg` one takes a `kind` (`empty` | `waiting` | `error` | `no-access`). An
`error` state says what did not come back and offers Try Again (`retry="event"` +
`(retried)`, or `retry="reload"`); never "refresh the page". A `waiting` state says who and
when.

### Hard rules

- **No Angular Material, no Tailwind.** Don't reintroduce either.
- **No code comments, in either repo.** Keep tool directives (`eslint-disable-next-line`,
  `@ts-`) and `_color.scss`'s generated header. The linters fail on comments.
- **`@angular/cdk` only for drag-drop, table, scrolling, clipboard, coercion.** Overlays go
  through pdz primitives on the native popover API.
- **No `::ng-deep`, no `!important`.** Project content or pass an input. For third-party DOM
  (d3 axes), `ViewEncapsulation.None` with every selector scoped under the host name.
- **No `alert`/`confirm`/`prompt`.** Use `DialogService.confirm(...)` or a toast. Unsaved
  work is guarded with `unsavedChangesGuard` (`@pdz/core/guards/unsaved-changes`).
- **Don't narrate what the screen already shows.** No toast or note confirming what the user
  just watched happen. Words are for failures, blocked actions, off-screen results.
- **Explanations are one short line** (~10 words): help, tooltips, hints, blurbs, empty
  states. Cut what the screen shows and edge cases.
- **Storage goes through `safeStorage`** (`@pdz/core/utils/storage`), never `localStorage`.
- **Never find a special thing by a user-editable name** (e.g. a tier named "Banned").
- Draft links use `draftLinks(teamId, area)`; tier list links use `tierListBase()`.

### Controls

| Instead of | Use |
| --- | --- |
| `<button>` | `<button pdz-button>` (also `a[pdz-button]`, `label[pdz-button]`) |
| a button that navigates | `<a pdz-button [routerLink]>`, never `<button routerLink>` |
| a row that opens or picks inside a list | plain `<button type="button">` styled as the row: no border/fill at rest, `state-hover`, `pdz.focus-ring` |
| `<input>` / `<textarea>` | `<input pdz-input>` inside `label[pdz-field]` or `div[pdz-field]` |
| `<select>` | `<pdz-select>` + `<pdz-option>`, the only dropdown |
| checkbox / radio | `<input pdz-checkbox>` / `<input pdz-radio>` (literal `type`), or `label[pdz-check]` |
| a small count (0–24) | `<pdz-stepper [label] [max] [(value)]>` |
| a 2–5 way choice | `<pdz-segmented>` + `<pdz-segmented-option>` |
| a 2–4 way choice a newcomer needs explained | `<pdz-choice-cards>` + `<pdz-choice-card>` |
| explaining a setting or term | `<pdz-help [label] [text]>` beside the title; never a "More" toggle or hover-only tooltip |
| a button that is blocked for a reason | `<button pdz-button [disabledReason]>`: grayed but focusable, the reason shows on hover, focus or tap (the one allowed tooltip-only explanation) |
| icons | `<pdz-icon name>`, buttons take `icon="..."`; never a raw glyph or `<img>` |
| a roster as a group | `<pdz-roster-sprites layout="wrap\|tiers">` |
| a team's standout Pokémon | `<pdz-season-mvp>` |
| an achievement | `<pdz-achievement-badge>` |
| a season's top three | `<pdz-podium>`, only once completed |
| an unpickable / fainted / benched Pokémon | `<pdz-sprite state="taken\|banned\|fainted\|benched">`, never hand-rolled grayscale |
| a team by name | `<pdz-team size="inline\|row\|card\|hero">` |
| two teams facing off | `<pdz-matchup size="hero\|card\|row">`, sides ordered by `orderForViewer()` |
| a Pokémon by name | `<pdz-pokemon size="inline\|row\|card\|hero">`; sprite-only grids stay `pdz-sprite` |
| a team or league logo | `<pdz-team-logo>`: fallback is the DraftZone logo, never initials |
| W-L or W-D-L | `<pdz-record>` (`size="lg"` in a page header) |
| a result, score or form letter | `<pdz-result-box>`; no trophies, W/L chips or hand-colored numbers |
| a Pokémon's KOs / faints in a table | `<pdz-result-box result="win">` / `result="loss"`; games and brought stay plain |
| a signed margin (GD, PD, +/−) | `<pdz-diff [value]>`, never a hand-built `+` or tinted chip |
| any other number | plain tabular text with a muted unit; a filled box only for the rows above, never a pill |
| a progress or share bar | `<pdz-meter>` |
| a Pokémon type | `<pdz-pokemon-type [type]>` |
| loading | `<pdz-skeleton-layout layout="list\|table\|cards\|form\|text\|board\|chart">`; a spinner only inside a busy button |
| Pokémon compared by stats | `<pdz-stat-table>` + `<pdz-stat-table-row>` |
| one Pokémon's stats | `<pdz-stat-strip>`, never stat bars |
| a tabular list | `<table class="pdz-table">` |
| a long page with jump links | `<pdz-page-sections>` around the whole body, header included |

Icon-only buttons need an `aria-label`. When a pdz control replaces a native one a
`<label for>` pointed at, drop the `for` and give the control an `aria-label`.

### Styles

Every component stylesheet starts `@use "pdz-theming" as pdz;` and uses token functions,
never literals:

```scss
padding: pdz.space(md);                 // not 12px
gap: pdz.layout(section-gap);           // page-gap, section-gap, card-pad, stack, inline, cell-*
max-width: pdz.content-width(default);  // narrow, default, wide
height: pdz.control-height(sm);         // xs, sm, md, lg
width: pdz.sprite-size(md);             // xs 24, sm 32, md 48, lg 64, xl 96
color: pdz.color(on-surface);
border-radius: pdz.shape(corner-sm);
@include pdz.text(body-sm);
font-weight: pdz.font-weight(semibold);
font-family: pdz.font(mono);            // display, body, mono
@include pdz.numeric;
@include pdz.focus-ring;                // every custom :focus-visible
@include pdz.respond-above(medium);     // never a raw @media width query
transition: color pdz.duration(fast) pdz.easing(standard);
```

- **Type roles:** `display`, `headline`, `title`, `subtitle`, `section-title`, `card-title`,
  `body`, `body-sm`, `body-sm-strong`, `meta`, `field-label`, `label`, `label-strong`,
  `label-caps` (the only uppercase). Nasalization (display font) is for page titles and hero
  numbers only and is the only text at weight 700; everything else is 400 or 600. Muted text
  uses `on-surface-muted`, never opacity.
- **Loud moments:** solid fills, gradients, Nasalization and 32–40px numbers belong only to
  the homepage band, matchup scoreboard, your pick on the clock, final results, page title,
  and your own row as a tint. Exceptions go in `LOUD_MOMENTS` in `tools/lint-styles.mjs`.
- **Case:** titles, headings, buttons, tabs, nav and menu items are Title Case; body, hints,
  empty states and toasts are sentence case. The brand is "Pokémon DraftZone".
- `_color.scss` is generated: edit the generator and run `npm run gen:colors`. Ramp steps are
  roles (`soft`/`accent`/`strong`), not lightness levels.
- `pdz-icon` ignores SCSS `font-size`; size it with `size`/`width`/`height`. `pdz-sprite`
  takes `size="xs|sm|md|lg|xl"` (`fill` only when the layout computes the size).
- Art and uploaded images take `filter: pdz.color(image-tone)` (sprite and team-logo already
  do).
- **Selection** (option, row, filter you set) uses `state-selected` and primary.
  **Navigation location** (current tab, rail, menu or section link) is not selection:
  `@include pdz.nav-current` (`$fill: false` for tabs) and `pdz.nav-indicator()`.
- **Surfaces rise, never sink:** `ground` (page, sticky headers) → `raised` (panels,
  cards) → `raised-high` (card in a card) → `overlay` (dialogs, drawers, save bar) →
  `floating` (menus, popovers, toasts). Only `inset` sinks (tracks, code, empty slots).
  Fields fill with `field` behind an `outline` border; inside a box that is already the
  control's frame they go plain. Themes set hues only; never hand-tune surfaces or text.
- **Panels and cards are a border, not a shadow:** use `<pdz-card>` (`raised`, `1px solid
  border-subtle`, `corner-lg`). Controls use `border-control`. `--pdz-elevation-1..3` is
  only for things that float, drag previews and hover lifts. Whole-card tints are only for
  alerts (`<pdz-card color="danger|warning|info|success">`).
- **Boxes don't nest.** Inside a card, split rows with `@include pdz.row-divider` and groups
  with space and a `label-caps` heading. Repeated tiles take a fill (`state-hover`), not a
  border. Exceptions: draggables, board slots, dashed drop zones. Drag previews use
  `@include pdz.drag-lift`.
- **Hover, pressed and neutral fills are state layers** (`state-hover`, `state-pressed`,
  `state-strong`). Never hover to a darker fill; interactive cards lift instead.

### Two colors, two teams

Primary and secondary are side A and side B, never decoration.

- Anything two-sided uses the team aliases (`team1`, `on-team1`, `team1-accent`, `-soft`,
  `-subtle`, `-border`, `-container`, `-container-low`, `on-team1-container`, `-wash`, same
  for `team2`) plus `versus-wash`, `versus-wash-vertical`, `versus-gradient`.
- The viewer is always team 1: order sides with `orderForViewer()` (`@pdz/core/utils/versus`;
  score entry uses `scoreEntryOrder()`), mark their row with `.pdz-table__row--you`. No "You"
  tag anywhere; the color says it.
- Team names stay ink; color goes on half washes, score numerals and value chips. No edge
  bars or rings. Status (pending, forfeit) beats team color.
- Buttons are primary or neutral, never secondary. Non-side accents are neutral.
- Single-focus pages (search, planner, tools): primary marks what you do, secondary what you
  should notice. Blocked or over-budget uses warning or danger.

### Change detection

New components use signals and `OnPush`, except router-outlet hosts (layouts, shells) and
components rendering reactive-form state mutated from outside or hosting a child with
mutable fields (`pdz-pokemon-search`, score entry), which stay on Default.

## API errors

- `ApiService` throws `ApiError` (`@pdz/core/services/api-error`), never a raw
  `HttpErrorResponse`. Show it with `apiErrorMessage(err, 'Could not …')`; read `status`,
  `code` and `details` off it, never the response body.
- Every `error:` callback and `catchError` shows the failure (toast, inline message, error
  empty state) or is a deliberate fallback for secondary data. Resetting a spinner alone
  swallows the error. A handler that shows the failure must not also call
  `ErrorService.reportError`.
- `suppressStatuses` / `suppressErrorReporting` only keep expected failures out of telemetry.

## Verification and gotchas

- `/debug/components` is the gallery for every primitive; update it when you add or change
  one. `/debug/sprites` browses sprites.
- No Playwright in this repo. If you can't check visually, say so.
- Unrouted components aren't compiled by `ng build`; a clean build doesn't prove they
  typecheck.
- Prettier doesn't run on save.
- A feature can take over the navbar's mobile hamburger via `NavContextService`.
- `pdz-card`'s body isn't a flex container; wrap multi-part content and give it the `gap`.
- A `pdz-button` with a `.disabled` class is still clickable; render a disabled `<button>`.

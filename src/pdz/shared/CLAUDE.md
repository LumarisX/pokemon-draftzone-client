# pdz primitives — details

The root CLAUDE.md maps each native control to its primitive. This file holds the details.
When you add or change a primitive, update the gallery at `/debug/components`
(`src/pdz/core/debug/`) in the same pass.

Inventory: buttons, data (badge, card, chip, meter, record, result-box, diff, grade, podium, season-mvp,
team-roster, skeleton, sort, stat-table, stat-strip, pokemon-type, pokemon, team, matchup),
dialogs, dropdowns (select, pokemon-search, format, ruleset), feedback (empty-state,
save-bar, toast, tour), images (icon, sprite, team-logo, roster-sprites, roster-pattern, loading),
inputs (field, choice, choice-cards, segmented, slide-toggle, slider, stepper, duration), layout (page,
page-header, page-sections, section, tab-nav, widget, disclosure, masonry), help, menu, pipes,
time, tooltip, widgets.

## Page header slots

`[pdz-page-header-detail]` (meta line under the title), `[pdz-page-header-meta]` (status
chips, records), `[pdz-page-header-actions]` (a `div` wrapper already lays its buttons out
in a spaced, wrapping row; don't restate that), `[pdz-page-header-center]` (fills the bar
between title and actions: the matchup versus strip, a team's sprite row),
`[pdz-page-header-backdrop]` (a faint layer that fades toward the title, such as
`<pdz-roster-pattern [pokemon]>`; unused since 2026-10-15), and default content below the
bar (tab navs, switchers). Plain-tone headers paint `header-backdrop`, switched by
`$-header-backdrop` in `themes/_defaults.scss`: `none` (current) or `lines`.

## Primitive notes

- **`pdz-tour`** `steps` (`target`, optional `fallback` target, `title`, `text`), `index`, `(stepChange)`, `(ended)`, slot
  `[pdz-tour-finish]` on the last step. The parent owns the index. Mark targets with
  `data-tour="name"`, never match text or classes. It never locks the page, docks on phones,
  and shows centered when a target is missing.
- **`pdz-section`** `heading`, `help` (a `pdz-help` beside the heading), slots `[pdz-section-title]` (a control as the title, such as
  the draft board's team dropdown, used when `heading` is unset), `[pdz-section-subtitle]`
  and `[pdz-section-trailing]`: a page section's title sits on the page above its card, never
  inside it (trial on the team pages, 2026-12-05). Cards that are one of many (team, trade,
  matchup cards) keep their own header.

- **`pdz-roster-sprites`** `[pokemon] [spots] [name] layout="wrap|tiers"`: every Pokémon as a
  bare sprite in draft order, no floor, shadow or fill. `wrap` (default): `md` sprites
  wrapping and centered (roster cards). `tiers`: two rows at a fixed height on a faint
  `team1-subtle` fade (`tone="team2"` for another team), split in half (odd count puts the
  extra below), first picks 1.2× bigger (`TIER_STEP`), sized to fit; as a card banner put it
  in `pdz-card`'s `[pdz-card-media]`. Pass `spots` only when the pick count is known.
  `[states]` lines up a `SpriteState` per Pokémon; `[fade]="false"` drops the tier fade;
  `flipped` turns every sprite to face right (the left side of a face-off).
  Sprites never take a ground shadow.
- **`pdz-season-mvp`** `[pokemon] [knockouts] [detail] [types] [stats]`: most KOs, ties to
  fewer faints then fewer games; the page picks the Pokémon and builds `SeasonMvpStat[]`
  (games, fainted, KOs/game, share of team KOs); the card owns the look. Hide it until
  something has a KO.
- **`pdz-achievement-badge`** `[name] [icon] [rarity] size="sm|md|lg" labelled`: rarity
  colors (`bronze`, `silver`, `gold`, `platinum`, used nowhere else); `rarity` null is
  locked (dashed). Catalog and rules live on the server
  (`modules/achievement/domain/catalog.ts`, person ones in `person-catalog.ts`, shown only
  on profiles); the client renders what `hall-of-fame` returns. A `hidden` achievement
  stays off the wall and team page until earned.
- **`pdz-podium`** `[places]` (`PodiumPlace[]` in finishing order: name, logo, coach,
  record, top three scorers as `pokemon`, `link`). Only once the tournament is completed,
  from stored final placements (`podiumPlaces()`), never guessed from standings.
- **`pdz-sprite`** `state="taken|banned|fainted|benched"`, `[takenLogo] [takenBy]`; shiny
  sparkles are automatic; forme cycling is opt-in with `interactive`.
- **`pdz-team`** `[name] [logo] [coach] [link] size="inline|row|card|hero" align`: extra
  lines in `[pdz-team-meta]`; `align="end"` for the far side of a versus layout;
  `[headingLevel]` when the name is the heading; `[showLogo]="false"` where teams never have
  logos (external draft opponents). `card` and `hero` names wrap to two lines, then clip.
- **`pdz-matchup`** `[team1] [team2] size="hero|card|row|list" [label]` with `MatchupTeam` sides
  (name, logo, coach, link, you, score, result, pending, selectable, pokemon), ordered with
  `orderForViewer()`. `hero` is the scoreboard (versus wash, display-font numerals in team
  colors, "VS" while `score` is null, rosters facing); `row` stacks the
  sides below 28rem, each score at the end of its line; `list` is always stacked, unframed and
  one line a team, for a row in a pick list.
  Slots: `[pdz-matchup-status]`,
  `[pdz-matchup-center]`, `[pdz-matchup-team1]`/`[pdz-matchup-team2]`,
  `[pdz-matchup-actions]`. A pending `selectable` side emits `(sideSelect)`.
- **`pdz-pokemon`** `[pokemon] size="inline|row|card|hero" [tier] [cost] [types] align`:
  captain marks from `pokemon.capt`; `[pdz-pokemon-badge]` beside the name,
  `[pdz-pokemon-meta]` under it, `[pdz-pokemon-top]` above it, `[pdz-pokemon-end]` at the far end of the detail line
  (shown only when there is a detail line); `state`/`takenLogo`/`takenBy` pass to the sprite.
  Sprite-only strips and grids stay `pdz-sprite`.
- **`pdz-result-box`** `size="sm|md|lg"`: `[result]` for an outcome (green won, red lost,
  gray drew); `side="team1|team2"` for a score. A team page match row is a W/L/D box beside
  a plain score, since the page's team is in every row; no row washes. Neutral two-sided cards get no W/L; the loser's name is
  muted. The hero scoreboard keeps team-colored numerals with a small W/L box under each.
- **`pdz-meter`** `[value] [max] [label] [segments] tone="secondary|primary|neutral|warning|danger"
  size="md|sm"`: secondary by default; primary when it is yours; danger when over a limit
  that blocks you; `segments` for equal steps; `[parts]` (`{ value, soft }[]`) for one share per
  thing that uses up the total, with `[activePart]` and `(partHover)` to link shares to rows.
- **`pdz-stat-table`** `[sort] (sortChange) [neutral] [lead] [trailLabel] [trailSort]
  fit="scroll|collapse"` around `pdz-stat-table-row [entry] clickable (activated)
  [selected]`, each projecting `[pdz-stat-table-sprite]`, plus `[pdz-stat-table-lead]` and
  `[pdz-stat-table-trail]`; `pdz-stat-table-foot [entries]` adds Average/Median/Max. The
  consumer sorts. `collapse` drops abilities, then base stats, then scores as it narrows.
  Colors from `statColor`/`bstColor`/`scoreColor` in `@pdz/core/utils/styling`.
- **`pdz-stat-strip`** `[stats] group="base|scores" [neutral] fill`: one Pokémon's cells; put two
  strips in a wrapping row. `fill` drops the heading and stretches to a card's width. Never stat bars.
- **`pdz-page-sections`** `[sections] heading` (`PageSection[]`: `id`, `label`, `count`, `nested`
  to indent a link under the one before):
  wraps the whole page body, `pdz-page-header` included. Sticky left column at 768px+,
  sticky strip when narrower; fewer than two sections drops the nav. `pdz-page` widens by
  the nav on both sides so the content stays centered.
- **`pdz-disclosure`** `heading tone="plain|panel" [(open)] chevronPosition icon`, slots
  `[pdz-disclosure-heading]` and `[pdz-disclosure-trailing]`; `--pdz-disclosure-gap`
  (default `md`) sets the open gap, tightened to `2xs` where a table sits under the heading.
- **`pdz-choice-cards`** `size="md|lg"` + `pdz-choice-card [label] [description] [icon]
  [note] [points]`: `note` marks a suggestion. An `<ng-template>` inside a card is its
  drawing, shown above the label, for a choice words explain badly. `points` is a short checklist under a
  divider; `lg` (bigger padding, icon and type) is for a choice that starts something big,
  like Add a League.
- **`pdz-stepper`** `[label] [min] [max] [(value)]`: a small count between − and + (tier picks,
  rerolls); `label` is the plural noun the buttons read out.
- **`pdz-help`** `[label] [text]`: `text` takes a string, paragraphs or projected content.
  Every settings node carries one (`help` is required on `NodeFor`).
- **`pdz-pokemon-search`** `[options$] [takenIds] [maxCost]`: options with a `tier` group
  under headings in the order given, so pass them in tier order; typing flattens the list.
  Anything over `maxCost` is muted but pickable, and the list opens at the first tier within it.
- **`pdz-select`**: `searchable` adds a filter box; `showGroupInTrigger` (default true);
  `collapsibleGroups` (`openGroups="all"` to open all); `descriptions="help"` moves each
  description into a tooltip; `disabled` is a `model()`, so `[disabled]="true"`.
- **`.pdz-table`**: `data-sticky`, `pdzSort`; `data-surface="clear"` on the table and its
  `.pdz-table-wrapper` drops their fill (ignored with `data-sticky`).
- **`pdz-pokemon-dialog`** (`PokemonDialogData`): `panel` (`label`, `component`, `inputs`,
  `injector`) renders a component as the first tab and opens on it, for when acting on the
  Pokémon is the point (the draft board's Draft tab); stats and moves stay a tab away. The
  panel gets the dialog's `DialogRef`; pass the opener's `injector` so it reaches page state.
  `pdz-tier-list [pickPanel]` builds it.
- **`DialogService.choose(heading, { message, choices })`**: more than two ways out
  (Lock In / Discard / Keep Editing); each choice has `value`, `label`, `color`, `variant`
  (neutral outlined by default). Resolves the value, or null when dismissed. Two ways out
  stay `confirm`.
- **`pdz-button [disabledReason]`**: a non-empty reason blocks the button without the
  native `disabled` (`aria-disabled`, still focusable), skips its hover fill, swallows the
  click and shows the reason as a tooltip on hover, keyboard focus or tap. Pass `null` when
  allowed. Use it when the action exists but isn't available yet; plain `disabled` stays for
  a control whose reason is already on screen.
- **`DialogService.confirm(heading, { confirmPhrase })`**: the user types the phrase (a
  league or tournament name) before confirming; for deletes that can't be undone. The
  button stays enabled and a mismatch shows a field error.
- **`pdz-ko-recap`** `[game] [sideNames]` (`widgets/ko-score/`): one played game, read only.
  Arrows from attacker to victim, lit on hover, tap or focus, with a box only for an entered
  note (move or cause), never a generic "Direct KO"; a dot marks the arrows that have one. Unused Pokémon sit grayed in an On Bench row. A fainted Pokémon stays full color on a red tile, not faded.
  With a score but nobody marked as played, the sheets show in color as Brought. `game.kills` gives counts for older games with no KO list.
  Build `game` with `koRecapGame()`. Arrow geometry (`ko-wires.ts`) and arrow styles
  (`_ko-wires.scss`) are shared with the scoring board `pdz-ko-graph`.
- **`pdz-empty-state`** `kind="empty|waiting|error|no-access"` stands Ditto, Slowpoke,
  Psyduck or Snorlax above the message (`md`/`lg`); `sm` keeps an inline icon.

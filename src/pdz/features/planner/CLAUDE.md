# Planner

The planner is a `flush` workspace with no page header.

**Plans save to the account when signed in.** `PlannerSyncService` reconciles browser
storage with the server in a route resolver before the planner opens and pushes after each
autosave, so the planner itself still only reads and writes `safeStorage`. Signed out,
nothing is sent. Never make the planner wait on the network or require an account.

**One planner, two modes.** `/planner` is the free planner. `.../tournaments/:t/planner`
(rail, Tournament group; route `data: { planner: 'tournament' }`) is the same
`PlannerComponent` with a `PlannerContext` from `TournamentPlannerService`: format,
ruleset, size and budget are fixed by the tournament, the row search and Find only offer the
tier list, tier and cost fill in on their own, and each plan starts from the viewer's
roster. Another team's Pokémon stays addable as a trade (its sprite `taken` with that team's
logo). A plan remembers the roster it last saw (`baseline`), so a new pick is added to every
plan while a Pokémon the coach dropped stays dropped. A pick entering the baseline is locked.
Unmet tier requirements reserve open slots (`reservedTiers`): their search offers only that
tier, and Find won't fill them with anything else. Find lists every Pokémon but hides **+**
on ones the budget can't fit. The analysis request names the tier list, so the server leaves
out its banned abilities; Find drops them too through the pool's `bannedAbilities`. Plans are stored per tournament
(`plannerData:<league>/<tournament>`) through `safeStorage`. Anything added to one mode
should work in the other unless it needs the tournament.

**A free plan can hold a tier list** (`tierList: { slug, name }`), at its latest version. The
list sets format and ruleset, so attaching one replaces those two fields. Read the current
list through `pool()`, which covers both modes; `context()` is only for what needs a tournament.
A list loads after the planner opens, and one that is gone leaves the saved costs editable.
A Pokémon off the list stays in the plan with a warning row, never removed. New List and
Import a Sheet leave for the real pages and return through `injectPlannerReturn()`; pass its
`params` on every link between those pages, and never attach a list with no Pokémon in a tier.

**Layout.** A plan picker (the current plan's name, opening a menu of every plan with its
sprites) heads the editor column; the ⋮ beside **+** holds every plan action (rename,
duplicate, delete, reset to roster, clear, Track League from Plan), and the plan's
settings are one bordered button under it (`pdz-planner-settings`) of labeled values, never dot-joined, that opens every field in a popover. The Analysis / Tier List / Find switcher heads the analysis column, with the
save state as an icon beside it. Tier List shows only while `pool()` exists and is `pdz-tier-list`
fed by the pool's `view` and a `plan` (team, `maxCost`), so it never loads its own list; its **+**
follows Find's rules. **Compare** is hidden until it is built (2026-11-27).

Planner rows are a box that is already the control's frame: fields inside go plain
(`appearance="plain"` on `pdz-pokemon-search`, a muted line under the name through
`detail` for the tier and `note` for its status). Remove is the search's own X beside the name, shown on hover, and
`(selectionCleared)` resets the row's value. Lock is a state, not a delete guard: a
locked row is tinted, keeps its pick and value, survives Clear Team, and still drags.
Lock is a place, not a button: locked slots always come first, above a lock line that is
itself a row in the drop list (`planner-lock.ts`), so any code that locks a slot must keep
them first. Dragging a row across it or tapping a row's number locks or unlocks it, dragging
the line does several, and an empty slot never locks. The budget meter has a share per pick, solid when locked.
The budget and unmet tier requirements sit above the rows.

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

**Layout.** A plan picker (the current plan's name, opening a menu of every plan with its
sprites) heads the editor column; the ⋮ beside **+** holds every plan action (rename,
duplicate, delete, reset to roster, clear, Track League from Plan), so the settings and team
rows carry no buttons. The Analysis / Find switcher heads the analysis column, with the
save state as an icon beside it. **Compare** is hidden until it is built (2026-11-27).

Planner rows are a box that is already the control's frame: fields inside go plain
(`appearance="plain"` on `pdz-pokemon-search`, `[clearable]="false"`, the row owns the
remove button and passes a muted line under the name through `detail`).

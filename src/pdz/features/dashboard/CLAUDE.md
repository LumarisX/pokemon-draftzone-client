# Dashboard and Profile

**The Dashboard** (`/dashboard`, signed in only, a `hub` page) is the user's hub: one card
per tournament they coach or organize, hosted or external, ordered by their most urgent
item. A card's top line is the team, its roster and its record and standing (or the
tournament, for organizer-only cards); below one divider it lists every item (to-dos and
what you are waiting on), most urgent first. Every item is one of two things: a **to-do**
(it has somewhere to go: one tonal neutral button, the same for all; your pick is the only
filled primary one; a match keeps Prep Matchup however far off it is) or a **status line**
(muted, no button: sign-ups closing, a draft date, a round deadline, no match). The tier
only orders items; it never decides the look.
Something waiting on someone else, like a trade or score the organizer hasn't ruled on,
is neither and isn't shown (owner, 12-05). A side-by-side split was tried on 12-05 and
dropped as too segmented and empty. There is no separate feed. Below the rows, one slim link row: Your Leagues
(`/leagues?mine`), Tier Lists and Completed (the profile).

The client only displays. `GET /dashboard` returns `{ rows, completedCount }` with each
row's items already decided, tiered (`now`, `soon`, `waiting`) and sorted; every row has at
least one item. `describeItem()` in `dashboard.model.ts` is the only place that turns an
item into words, a time and a button; add a kind there and on the server together.
Clicking a row opens your team page (organizer-only rows open Manage, external rows their
draft page).

**The Profile** (`/profile`, `features/profile/`) holds what is finished: the career strip,
achievements and Completed seasons by year, from `GET /profile`. It borrows
`pdz-dashboard-section`.

The plan is in `docs/dashboard-plan.md`.

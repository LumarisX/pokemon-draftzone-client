# Dashboard and Profile

**The Dashboard** (`/dashboard`, signed in only, a `hub` page) is the user's hub: one card
per tournament they coach or organize, hosted or external, ordered by their most urgent
item. A card leads with the tournament (its logo, else the league's; "League · Tournament";
format, ruleset, Organizer), because people reuse one team name and logo everywhere. Each
item sits under what it belongs to (`itemTeamIndex()`): organizer work in a section right
under the header, then one section per team you coach there (several teams in one
tournament share the card), its team line followed by its own items. Grading and fallback
statuses go with the first team. Items stay urgency-ordered within a section. Every item is one of two things: a **to-do**
(it has somewhere to go: one tonal neutral button, the same for all; your pick is the only
filled primary one; a match keeps Prep Matchup however far off it is) or a **status line**
(muted, no button: sign-ups closing, a draft date, a round deadline, no match). The tier
only orders items; it never decides the look.
Something waiting on someone else, like a trade or score the organizer hasn't ruled on,
is neither and isn't shown (owner, 12-05). A side-by-side split was tried on 12-05 and
dropped as too segmented and empty. There is no separate feed. Below the rows, one slim link row: Your Leagues
(`/leagues`), Tier Lists and Completed (the profile). The header has no actions: joining,
tracking and starting a league live on Your Leagues (owner, 12-06), and the empty state
repeats all three (Find, Track, Start a League, the last only for those who may host).

The client only displays. `GET /dashboard` returns `{ rows, completedCount }` with each
row's items already decided, tiered (`now`, `soon`, `waiting`) and sorted; every row has at
least one item. `describeItem()` in `dashboard.model.ts` is the only place that turns an
item into words, a time and a button; add a kind there and on the server together.
Clicking a row opens your team page (the tournament if you have two teams there; organizer-only rows open Manage, external rows their
draft page).

**The Profile** (`/profile`, `features/profile/`) holds what is finished: the career strip,
achievements and Completed seasons by year, from `GET /profile`. It borrows
`pdz-dashboard-section`.

The plan is in `docs/dashboard-plan.md`.

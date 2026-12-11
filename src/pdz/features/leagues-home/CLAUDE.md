# Leagues Home and Profile

**Leagues** (`/leagues`, signed in only, a `hub` page; signed-out visitors go to Find) is
the user's hub. It merged the old Dashboard and Your Leagues (owner, 12-11); `/dashboard`
redirects here and the navbar has one Leagues tab. The API is `GET /leagues-home` (server
module `leagues-home`); client and server share the file names (`leagues-home.model.ts`,
`leagues-home.service.ts`) and the `LeaguesHome` / `Home*` types, so both repos grep by one
word. It is not under `/leagues/` because `/leagues/:leagueSlug` would shadow it.

The header holds Find a League (the one filled button), Add a League, and Completed (the
profile, with its count). There is no link row below the page. Add a League
(`injectAddLeague()`, `league-zone/dialogs/add-league-dialog/`) opens one dialog with
three large choice cards, each with a one-line description and a short checklist: Host a
League (to `/leagues/new`; disabled with a beta note unless `injectCanCreateLeague()`
allows), Join a League (Find) and Track a League (the external draft form). "Track" alone
confused users; it stays only beside its explanation in this dialog (owner, 12-11).

The body is one card per tournament they coach or organize, hosted or external, ordered by
their most urgent item, as full-width ribbons stacked down the page; the league cards
below stack the same way. A two-across grid of cards (with the team page's tiers roster)
was tried 12-11 and dropped by the owner in favor of ribbons. Ribbon layout (12-11 trial):
the row's most urgent item that isn't a match (`headlineIndex()`) sits at the right of
the league header, text then button, and is left out of the lists below. Each team line is
name with record and standing under it (`hasPlayed()` hides 0–0), then the roster; a match
item renders as "NEXT" + opponent logo + "vs Name" with round and time. A card leads with the tournament (its logo, else the league's; the
league name links to the league page, the tournament name opens the row; format, ruleset,
Organizer), because people reuse one team name and logo everywhere. Each
item sits under what it belongs to (`itemTeamIndex()`): organizer work in a section right
under the header, then one section per team you coach there (several teams in one
tournament share the card), its team line followed by its own items. Grading and fallback
statuses go with the first team. Items stay urgency-ordered within a section. Organizer
reviews (sign-ups, scores, trades) are never the headline; they share one line, a TO REVIEW
label then one button per kind carrying its count ("2 Scores"), so the label and button
don't repeat each other (owner, 12-11; a tally block with a count column was the runner-up). Every item is one of two things: a **to-do**
(it has somewhere to go: one tonal neutral button, the same for all; your pick is the only
filled primary one; a match keeps Prep Matchup however far off it is) or a **status line**
(muted, no button: sign-ups closing, a draft date, a round deadline, no match). The tier
only orders items; it never decides the look.
Something waiting on someone else, like a trade or score the organizer hasn't ruled on,
is neither and isn't shown (owner, 12-05). A side-by-side split was tried on 12-05 and
dropped as too segmented and empty. There is no separate feed.

Below the cards, **Your Other Leagues** (just **Your Leagues** when there are no cards)
lists the leagues you run or have coached in that have no tournament card right now, as
`pdz-league-card`s, the same card Find a League uses: each league's live seasons with their
status and Sign Up / Your Team / Manage, so a new season of an old league isn't missed.
The server builds it with `LeagueService.getMemberDirectory(sub, exclude)`, the directory's
own rule, excluding leagues that have a row; a league never shows both. Tournament cards and
league cards share one header, `pdz-league-card-head` (logo, linked title parts, meta), so
the two can't drift. "Between Seasons" was rejected as a heading (owner, 12-11). With no
cards and no such leagues, one empty state offers Find and Add a League.

The client only displays. `GET /leagues-home` returns `{ rows, leagues, completedCount }` with
each row's items already decided, tiered (`now`, `soon`, `waiting`) and sorted; every row
has at least one item. `describeItem()` in `leagues-home.model.ts` is the only place that turns
an item into words, a time and a button; add a kind there and on the server together.
Clicking a row opens your team page (the tournament if you have two teams there;
organizer-only rows open Manage, external rows their draft page).

**The Profile** (`/profile`, `features/profile/`) holds what is finished: the career strip,
achievements and Completed seasons by year, from `GET /profile`. It borrows
`pdz-hub-section`.

The plan is in `docs/dashboard-plan.md`.

# League Zone

## Tournament shell

Pages inside the tournament shell get **no back button**; the nav does that. Exceptions,
each rendering the eyebrow as a link through `backLink`/`backLabel`: the tournament
landing page (up to the league), a pool's draft board (back to Draft Pools, `/pools`, when
the tournament has more than one pool), a team page (back to Teams), and the organizer
pages off the rail: Edit Rules (back to Rules) and Final Results (back to Overview).

A `waiting` empty state on a tournament page uses `waitingMessage()` from
`@pdz/features/league-zone/tournament-milestones` to append the next milestone.

Every organizer change (settings, rules, tier list, pools, sign-up approvals, team moves)
lands in its **Log** (`/log`, rail Reference group) from creation on, with no "once live"
gate; give organizers a note field on those actions, not a separate dialog. The tier list
editor has none (owner, 2026-12-06): its log entry's diff says enough. Each entry type
has a server-set minimum reader (public, coach, organizer); the page marks entries above
public with a lock chip and needs no change for a new type. The Log page
filters by search plus tag chips, and tags come from the server (`TYPE_TAGS`), so a new log
type needs no client change unless its details want a custom view.

## Organizers belong to the league (2026-11-29)

`League.organizers` plus the owner run the league and every tournament in it with one role
(all tournament actions, starting tournaments, editing the league); only the owner invites
or removes them. One page, `/leagues/:league/organizers`, and one invite link
(`/leagues/:league/organizer-invite`); the Settings page's Organizers row links there.
Completing a tournament stores who organized it (`finalOrganizers`), and the Hall of Fame
shows those names, so removing someone later keeps the record. Finer roles may come later;
add them to the league entry, not a tournament.

Public Rules and Tier List pages show organizers an Edit button (`injectIsOrganizer()` from
`@pdz/features/league-zone/organizer-access`).

## Organizer pages

The rail's Manage group is the only map: Overview, Sign-Ups, Draft Control, Schedule,
Results, Trades, Reports, Settings.

- Every setting lives on the one Settings page (`manage/settings`, jump-linked sections,
  one save bar); other pages link to their section with a `fragment` (`signup`, `pools`,
  `season`, …) instead of carrying settings of their own.
- Overview's Next Up list comes from `nextSteps()` in `settings-schema.ts`: add a step
  only when it blocks the next phase, never for a setting with a default.
- Applicant decisions save separately (`saveApplicants`) and refresh the roster without
  touching unsaved settings.
- Settings that would rewrite what already happened lock on facts, never dates (`lock.when`
  on a section in `SETTINGS_SECTIONS`: Draft Rules, trade limit included, once any pool
  starts drafting; Standings once a result is recorded). Dates are editable, so a lock
  keyed to one could be lifted by moving it. Locked sections stay visible but disabled
  under a lock bar; Unlock opens a confirm that says what changes; the section relocks on
  save, revert or leaving the page. A save sends `unlocked` only for sections it changed,
  and the save bar's log note goes out as `reason`. Pool turn order, duplicates and timer
  length are `fixed` once that pool starts (the server refuses them), so they lock with no
  Unlock. A completed tournament is read-only, with one bar pointing to Final Results. No
  warning banners on the page.
- Completing a tournament goes only through the Final Results review page
  (`manage/final-results`, `store.completeTournament`, the `complete` phase move),
  never a settings toggle. It is final (no Reopen) and blocked, not confirmed past, while
  any paired match lacks a result; the page lists those matches as links. The server
  snapshots each team's placement, record and MVP, and the league's Hall of Fame
  (`/leagues/:league/hall-of-fame`) reads that snapshot.
- Organizers swap, start or pull a tournament's tier list from the settings Tier List
  panel, never by editing `tierListId`.

## League Directory

One component (`league-directory/`), two routes, picked by route `data.scope` (owner,
12-05): `/leagues/find` is **Find a League**, the only way to discover a league, with search and a
status filter; `/leagues` is **Your Leagues** (`GET /leagues/directory/mine`: leagues you
run or coach in, plus `external`, the off-site leagues you track, as rows after them that
open the external draft), signed in only, sending signed-out visitors to Find. Your
Leagues' header holds Find, Track and Start a League; it is the one home for Track. Start a
League shows only when `injectCanCreateLeague()` (`GET leagues/capabilities`) allows it,
which during beta means the `tournament-creator` role or site staff. The navbar's
Leagues tab goes to whichever applies. Listing is the owner's opt-in ("List on Find a
League" on Edit League, off by default); a listed league shows only its live tournaments
(sign-ups not `closed`, or approved teams; `isListed` in the server's
`league-directory.ts`, the same rule as public tier lists), and "No active tournament" when it
has none. Off-site ads (Open
Leagues, `/league-list`) are retired and redirect to Find. Both pages are `hub` rows
like the dashboard: one card per league that opens the league page, its running
tournaments below a divider, status as words in the line, then what the viewer can do from
the server's `role`, `teamSlug` and `applied`: Manage, Your Team, Sign Up, or a muted
"Applied".

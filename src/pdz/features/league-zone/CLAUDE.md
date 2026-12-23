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

## Private tournaments (2026-12-14)

`TournamentLayoutComponent` probes `getLeagueInfo` once; a `TRN-036` 403 swaps the whole
shell for one `no-access` empty state (nav and child pages never mount, so nothing else
shows that 403). The invite link is `/leagues/:l/tournaments/:t/access?token=`
(`tournaments/tournament-access/`), a sibling route outside the shell behind `AuthGuard`.

## Organizers belong to the league (2026-11-29)

`League.organizers` plus the owner run the league and every tournament in it with one role
(all tournament actions, starting tournaments, editing the league); only the owner invites
or removes them. One page, `/leagues/:league/organizers`, and one invite link
(`/leagues/:league/organizer-invite`); the Settings page's Organizers row links there.
Completing a tournament stores who organized it (`finalOrganizers`), and the Hall of Fame
shows those names, so removing someone later keeps the record. The owner can hand the
league to an existing organizer (Make Owner, typed-name confirm, 2026-12-13); the old owner
stays an organizer. A tournament's owner is read from the league, so nothing else moves.
Finer roles may come later;
add them to the league entry, not a tournament.

Public Rules and Tier List pages show organizers an Edit button (`injectIsOrganizer()` from
`@pdz/features/league-zone/organizer-access`).

## Organizer pages

The rail's Manage group is the only map: Overview, Sign-Ups, Draft Control, Schedule,
Results, Trades, Reports, Settings.

- Every setting lives on the one Settings page (`manage/settings`, one tab per section in
  `tournament-settings/sections/`, one save bar for all of them); other pages link to a section
  with a `fragment` (`signup`, `pools`, `season`, …, mapped in `settings-pages.ts`) instead of
  carrying settings of their own. A setting is a `pdz-setting-row`; its keys and validation go in
  `SETTINGS_NODES`, and `settings-pages.ts` must map its node to the section that shows it, or
  the tabs' unsaved and problem marks point to the wrong place.
- Overview's Next Up list comes from `nextSteps()` in `settings-schema.ts`: add a step
  only when it blocks the next phase, never for a setting with a default.
- Results (2026-12-17) is a match list beside the selected match (`?match=slug`; one pane at a
  time when narrow). To Do holds coach reports, oldest first, then missing results only for
  rounds that are due (`todoGroups` in `results.model.ts`: the live round and earlier, or a
  passed deadline or match time); future rounds are never to-dos. Approving or recording
  opens the next to-do. A report shows its games (`pdz-matchup-games`, shared with the
  matchup page) so nobody approves a score blind. A completed tournament is read-only.
- Pool rules are shared (`setShared`), and a pool holds only what it changes (`setOwn`,
  `followShared` in the settings store). "Changed" means the value differs from the shared
  one; never store a list of overrides.
- Applicant decisions save separately (`saveApplicants`) and refresh the roster without
  touching unsaved settings.
- Settings that would rewrite what already happened lock on facts, never dates
  (`SETTINGS_LOCKS`: tier list, roster and trades once any pool starts drafting; standings
  once a result is recorded). Dates are editable, so a lock
  keyed to one could be lifted by moving it. Locked settings stay visible but disabled,
  with one `pdz-lock-button` on the section's title row; Unlock opens a confirm that says what
  changes and frees only that group, which relocks on save, revert or leaving the page. A save sends `unlocked` only for sections it changed,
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
- Visibility (Public or Private) lives in General with Advertise on Find a League and,
  when private, the `/access?token=` link (which also lets people sign up); Sign-Ups
  shows that same link when private, or its own `/sign-up?invite=` link when public. Private disables "Anyone can apply" and
  `reconcileSettings` moves open access to invite and clears `advertised`, so private + open
  is never saved. Advertise can only be turned on while public + open, but stays on (and
  stays untickable) once set, even after sign-ups close; going private sends `false`.
  Prize Split is in General too (there is no Prizes section).
- A completed tournament keeps one editable setting: Visibility (rows lock
  through `SETTINGS_READ_ONLY`; `alwaysOpen` opts one out). Its save sends only `visibility` (+ `reason`). Final Results offers
  Make Public (default) or Keep Private for a private tournament, sent with `complete`.
- Organizers swap, start, update or copy a tournament's tier list from the settings Tier List
  panel, never by editing `tierListId`.
- Deleting (2026-12-13) is owner-only and hard: a tournament until any pool starts
  drafting (`delete-tournament` in the server's `PHASE_RULES`), a league only while every
  tournament in it still could be. The server sends `deletion` (`allowed`, `reason`). The
  Settings page's last section and Edit League always show Delete to organizers, blocked
  through `disabledReason` (the server's reason on hover, focus or tap) when not allowed,
  and behind a typed-name confirm when it is. Nothing that
  has been played can be deleted; an abandoned season gets completed instead.

## Rounds and deadlines (2026-12-23)

Say "round", never "week" (rounds can be 3 or 5 days); name new ones with
`defaultRoundName()`. Deadline maths (pace, moving later rounds) is `schedule-deadlines.ts`, in
local wall-clock time. A match's `deadline`, `ownDeadline` and `late` come from the server
(`stage/domain/match-deadline.ts`); never compare a round's deadline with now to call a match late.

Automatic rounds: the server decides when the next round starts and why it waits
(`stage/domain/round-start.ts`), and sends organizers `roundStart` with the bracket; render it,
never work it out here. A live round set by hand is never undone by an automatic start.

## Who acts on reports and trades (2026-12-23)

Whose job a held report is (`report.reviewer`, from the match deadline), what the viewer may do
(`canApprove`, `canDispute`) and which team a trade waits on (`awaitingTeamId`) come from the
server (`stage/domain/report-review.ts`, `trades.ts`); never work them out here. The opponent can
always dispute, whatever the settings, and the other coach must always agree to a trade.

## Withdrawing a sign-up (2026-12-13)

A pending or waitlisted applicant sees their status ("Applied" or "Waitlisted") and
Withdraw in the tournament landing header, where Sign Up was. Withdraw deletes the
application (`DELETE .../signup`, `withdraw-application` in `PHASE_RULES`: Sign-Ups and
Roster Locked) and logs `signup.withdrawn` for organizers; they can sign up again while
sign-ups are open. Denied, approved or seated applications can't be withdrawn, so
withdrawing never undoes a decision.

## Substitute sign-ups (2026-12-14)

Locking the roster does not close sign-ups. Once the roster is locked, or the sign-up
deadline passes, every new sign-up is a substitute (`signUpMode` from the server's
`HostedTournament.signUpMode`, which forces `intent: "sub"`); the sign-up page says so and the
landing page offers Sign Up as a Sub. Only Closed access stops them. After the lock, organizers
can't accept anyone into a new team (`seat-team` in `PHASE_RULES`); Waitlist becomes Add to
Sub Pool, the pool the replace-coach picker draws from.

## Leaving and rejoining (2026-12-13)

Leaving is the coach's choice; organizers can't refuse it. The main coach leaves from the
team page's actions menu (Leave Tournament, shown when the server sends `canLeave`), with
a required reason (the server refuses a blank one), any phase from Sign-Ups through Matches. The team becomes `dropped`,
exactly like an organizer drop; unplayed matches stay for the TOs to settle. A coach who
left on their own sees Dropped plus Rejoin in the tournament landing header while sign-ups
are open (`canRejoin` from the server); Rejoin sends their sign-up back to pending, and
approving it restores the same team. Otherwise only an organizer can restore a team.
An organizer's Drop Team also requires a reason (`drop-reason-dialog`, shared with
leaving); it rides the staged drop and the server refuses a new drop without one. Drop
reasons are private to organizers: they live only in `teamdrops` and show on the sign-up
row ("Left on Their Own" or "Dropped by Organizers", from the server's `drop`), never in
the Log, which other coaches read.

## League page

`/leagues/:league` (`league-landing/`, a `hub`) has two sections: **Current Tournaments**,
one row card each (sign-ups open first, newest first), sharing `pdz-league-card-head` and
`tournament-status.ts` (status words and Manage / Your Team / Sign Up) with Find a League,
and **Past Seasons**, one card of rows, newest first, with the stored champion. A
tournament in `setup` isn't announced (`isAnnounced` in the server's `league-directory.ts`):
only organizers see it, with a lock "Private" chip by the name (the Log's restricted
look; status reads "Setup"), and it stays off Find, a tier
list's "Used in" links and other people's Leagues home. Its direct URL is refused too: the server's
`TournamentSetupGuard` answers every `leagues/:l/tournaments/:t/...` route with
`TRN-006` unless the caller is the owner or an organizer.

## Demo league

`/demo/leagues/<stage>` (a coach's view) and `/demo/organizer/<stage>` (the organizer's) run
these same pages on recorded answers (`@pdz/core/demo/`, files in `assets/demo/`), never the
server. When a page here reads a new endpoint, query or
field, re-record with `npm run record:demo-league` in the server repo (and add new paths to
its `record.ts`). Ask whether the viewer is signed in through `injectLeagueSignedIn()`, not
`AuthService`, and guard a route the demo opens with `signedInOrDemo`, not `AuthGuard`.

Its guided tours are data in `core/demo/demo-tours.ts`, pointing at `data-tour` marks in the
page templates; `demo-tours.spec.ts` fails when a mark is removed, so move the mark along with
the thing it names.

## League Directory

`league-directory/` is **Find a League** (`/leagues/find`), the only way to discover a
league, with search and a status filter. `/leagues` itself is the signed-in Leagues home
(`features/leagues-home/`, see its CLAUDE.md). Both pages' headers carry Add a League, one
dialog to host, join or track a league. Hosting is enabled only
when `injectCanCreateLeague()` (`GET leagues/capabilities`) allows it, which during beta
means the `tournament-creator` role or site staff. The navbar's Leagues tab goes to `/leagues`
when signed in, Find otherwise. Listing is per tournament (2026-12-14): Advertise on Find a
League in its Settings, which can only be turned on while the tournament is Public with open
sign-ups and stays on through the season. A league appears only while one of its tournaments is
advertised and live (announced, and sign-ups not `closed` or approved teams; `isListed` in the
server's `league-directory.ts`). There is no league-level
listing any more. Off-site ads (Open
Leagues, `/league-list`) are retired and redirect to Find. Find is a `hub` page of rows: one `pdz-league-card` (`league-card/`, shared with
the Leagues home) per league that opens the league page, its running
tournaments below a divider, status as words in the line, then what the viewer can do from
the server's `role`, `teamSlug` and `applied`: Manage, Your Team, Sign Up, or a muted
"Applied".

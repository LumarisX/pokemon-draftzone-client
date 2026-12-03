# League Zone

## Tournament shell

Pages inside the tournament shell get **no back button**; the nav does that. Exceptions,
each rendering the eyebrow as a link through `backLink`/`backLabel`: the tournament
landing page (up to the league), a pool's draft board (back to Draft Pools, `/pools`, when
the tournament has more than one pool), a team page (back to Teams), and the organizer
pages off the rail: Edit Rules (back to Rules) and Final Results (back to Overview).

A `waiting` empty state on a tournament page uses `waitingMessage()` from
`@pdz/features/league-zone/tournament-milestones` to append the next milestone.

Changes that affect how a tournament is played land in its **Log** (`/log`, rail Reference
group); give organizers a note field on those actions, not a separate dialog.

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
- Settings that would rewrite what already happened lock by phase (`lock` on a section in
  `SETTINGS_SECTIONS`: Draft Rules once a draft starts, Standings once the season starts):
  visible but disabled under a lock bar; Unlock opens a confirm that says what changes; the
  section relocks on save, revert or leaving the page. Pool turn order, duplicates and
  timer length are `fixed` once that pool starts (the server refuses them), so they lock
  with no Unlock. No warning banners on the page.
- Completing a tournament goes only through the Final Results review page
  (`manage/final-results`, `store.setCompleted`), never a settings toggle; the server
  snapshots each team's placement, record and MVP, and the league's Hall of Fame
  (`/leagues/:league/hall-of-fame`) reads that snapshot.
- Organizers swap, start or pull a tournament's tier list from the settings Tier List
  panel, never by editing `tierListId`.

## League Directory

`/leagues` is the public League Directory (`league-directory/`): hosted leagues whose owner
listed them (the toggle is on Edit League), each card showing its running tournaments.

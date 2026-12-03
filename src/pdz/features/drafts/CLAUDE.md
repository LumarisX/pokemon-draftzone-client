# Drafts (external drafts)

## Two draft areas, for now

The live site still links to the old **My Drafts** list (`/drafts`) and the old draft page
(`/drafts/:team`), restored from before the refresh in `legacy/` and exempted by name in
the linters (`LEGACY_DRAFT_PAGES`). The new draft page at
`/dashboard/external-tournaments/:team` is reachable only by URL for testing. Both areas
share the draft sub-pages (forms, score entry, matchup, stats); the `DRAFT_AREA` token
(`@pdz/features/drafts/draft-area`), provided on the `/dashboard/external-tournaments`
route, tells them which area to link back into, so build draft links with
`draftLinks(teamId, area)`, never a literal `/drafts`.

## The new draft page

Laid out like the league team page: plain header with no logo, a Schedule card on
`pdz-team-season` in the left column (`entries` plus a `rowActions` ⋮ menu; one section per
match about the opponent, played ones collapsed), and `pdz-team-roster` on the right
(season MVP over the Draft Roster table), the same components as the league team page so
the two can't drift. Per-match actions live in that row menu and in the breakdown page
header (`manage` in `MatchupPageConfig`). Its sub-pages (opponent form, score entry) are
their own pages with a `compact` header and a back link to the draft.

Seasons end by being marked **Completed** (archive is legacy): an owner completes a hosted
tournament in settings, a coach can complete their own entry, and an external draft is
completed from its page menu.

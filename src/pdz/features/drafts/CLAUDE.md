# Drafts (external drafts)

## Where external drafts live

External drafts live under `/dashboard/external-tournaments/:team` (the URL outlived the
Dashboard page, which is now `/leagues`); the Leagues home lists them as tournament cards,
and Add a League → Track a League creates one. The old My Drafts pages were deleted 12-05; `/drafts`
redirects to `/leagues` and
`/drafts/...` to the same path under `/dashboard/external-tournaments/`, query string
included, so old links keep working. Build draft links with `draftLinks(teamId)`
(`@pdz/features/drafts/draft-area`), never a literal path.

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

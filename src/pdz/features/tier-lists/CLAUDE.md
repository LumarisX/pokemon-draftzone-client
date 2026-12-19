# Tier Lists

`/tier-lists` is Tier Lists, the user's own lists (`tier-lists-home`; signed out, it redirects
to `/tier-lists/find`), the same split as `/leagues` and
`/leagues/find`. Both are `index` pages (a card grid
needs the width; `hub` was too thin) and show a grid of `pdz-tier-list-card`s (2026-12-19): the top of the
real list as a cover (the five priciest tiers with Pokémon in them, each tier's four highest
BSTs, the same order the list page opens in; built by `previewOf()` on the server), then the
name with a visibility icon on a list you can edit, and one line (format, ruleset, the owner if
it isn't you). `pdz-tier-list-actions` holds one visible action (Edit, or the Save bookmark)
and the More menu. Everything else belongs on the list's own page. Full-width rows, gray
column boxes, horizontal tiers and tiers sampled across the whole price range were tried and
dropped; the cheap tiers look the same on every list.

A list is **owned by one person** (2026-12-19), never a league; there are no members, roles
or invite links. Its owner can let one league's organizers edit it (`editableBy`, Who Can
Edit in Share): they have `access: 'edit'` and change everything but visibility, tags,
`editableBy` and deletion, which need `manage`. New and Copy always make a list of your own.
A tournament references a list and a version, it never copies one on attach. The model and its
rules are in `docs/tier-lists-standalone-plan.md`.

Tier Lists and `tier-list-picker` group lists the same way (2026-12-19): Owned, Shared
(a league you run may edit it) and Saved, a bookmark on someone else's list, never a copy.
Save shows only when `access` is `view` and outside a tournament; read and change it through
`TierListSaveService`, which keeps every card for a list in step.

The byline is the owner's display name, filled by the API and missing once the account is
gone. `usedBy` lists only tournaments the viewer may see. Find holds only lists their owner
made public. Featured is a staff spotlight, pinned first in
Find's results whatever the sort (`featuredFirst`), never its own section; Official (`verified` chip)
marks the canonical list for a format and ruleset, gets a Find filter and sorts first in
`tier-list-picker`. Staff toggle both from the list's More menu.

Untiered and Banned are built-in groups, not tiers (2026-12-01): the API sends them as
`untiered` and `banned` beside `tierList`, saves take `{ tiers, banned }`, and no code may
match a tier by its name; the names are reserved (`isReservedTierName()`).

Move and ability bans (2026-12-18) are either list-wide (`bannedMoves`, `bannedAbilities`, set
in a dialog opened from the top of the editor's Banned column, so every ban lives there;
undoable) or an ability on one Pokémon (its own
`bannedAbilities`, set in its Rules tab). List-wide ones show once, as a line above the tiers.
The warning icon is only for a Pokémon's own banned abilities, a Tera ban or a note. A
Pokémon's `banned` is everything that applies to it, for display; never save it back.

The editor has two layouts (2026-12-15): columns with drag-and-drop for a mouse, and
`pdz-tier-touch-board` below 768px or on a touch screen, with the same columns condensed to
icons: Untiered and Banned stay pinned on the left, each column scrolls itself, tap selects,
tapping a tier name places the selection (or opens the tier's menu when nothing is selected),
and long press opens details. Both share the state and undo history in
`TierListFormComponent`, so a change to one needs checking in the other.
A column's header drags it (2026-12-18): the grip only shows on hover or focus, in space the
header always reserves, and takes the arrow keys. Delete and Position live in Edit Tier.
Change the tiers through `changeTiers()` so it lands in undo, and mark an edit that has no
undo with `markLooseEdit()`.
Below `medium` the tournament layout has no fixed height, so the tiers there
size themselves from `100dvh` (`tier-list-phone-page`) and the title scrolls off above them; check height changes on a tournament's list with long tiers, not only standalone.

A tournament uses one version of its list (2026-12-19): inside a tournament read it with
`TierListService.getTierList()` or `getTournamentTierList()`, never by `info.tierListId`, which
loads the latest version.

Anything that changes a list from inside a tournament goes through `TierListEditGateService`
(2026-12-19): it asks Edit the List or Make a Copy when the list is public or used elsewhere,
offers Update to Latest or Make a Copy when the tournament is behind, and asks again if the
server refuses. Never call `saveTierListEdit` straight from a page. Someone who runs the
tournament but can't edit the list gets Make a Copy to Edit.

The same view, editor, import, history and compare components serve a tournament's list
under `.../tier-list/...`; `TierListService` picks the API route from the routed slug, and you build links with `tierListBase()` from
`@pdz/features/tier-lists/tier-list-links`, never a relative `'..'`.

# Tier Lists

`/tier-lists` is the user's own lists (signed out, it redirects to `/tier-lists/find`), the
same split as `/leagues` and `/leagues/find`. A card shows the top of the real list
(`previewOf()` on the server), one line of facts and one action; everything else belongs on
the list's own page.

A list is **owned by one person**, never a league; there are no members, roles
or invite links. Its owner can let one league's organizers edit it (`editableBy`, Who Can
Edit in Share): they have `access: 'edit'` and change everything but visibility, tags,
`editableBy` and deletion, which need `manage`. New and Copy always make a list of your own.
A tournament references a list and a version, it never copies one on attach. The model and its
rules are in `docs/tier-lists-standalone-plan.md`.

Lists are grouped as Owned, Shared (a league you run may edit it) and Saved, a bookmark on
someone else's list, never a copy. Save shows only when `access` is `view` and outside a tournament; read and change it through
`TierListSaveService`, which keeps every card for a list in step.

`usedBy` lists only tournaments the viewer may see. Featured is a staff spotlight, pinned
first in Find's results, never its own section. Official (`verified` chip) marks the canonical
list for a format and ruleset. Staff toggle both from the list's More menu.

Untiered and Banned are built-in groups, not tiers: the API sends them as
`untiered` and `banned` beside `tierList`, saves take `{ tiers, banned }`, and no code may
match a tier by its name; the names are reserved (`isReservedTierName()`).

Move and ability bans are either list-wide (`bannedMoves`, `bannedAbilities`, in the Banned
column's dialog) or an ability on one Pokémon (its own `bannedAbilities`, in its Rules tab).
The warning icon is only for a Pokémon's own banned abilities, a Tera ban or a note. A
Pokémon's `banned` is everything that applies to it, for display; never save it back.

The editor has two layouts: columns with drag-and-drop for a mouse, and
`pdz-tier-touch-board` below 768px or on a touch screen. Both share the state and undo history
in `TierListFormComponent`, so a change to one needs checking in the other.
Change the tiers through `changeTiers()` so it lands in undo, and mark an edit that has no
undo with `markLooseEdit()`.
Below `medium` the tournament layout has no fixed height, so the tiers size themselves from
`100dvh` (`tier-list-phone-page`); check height changes on a tournament's long list too.

A tournament uses one version of its list: inside a tournament read it with
`TierListService.getTierList()` or `getTournamentTierList()`, never by `info.tierListId`, which
loads the latest version.

Anything that changes a list from inside a tournament goes through `TierListEditGateService`,
which asks whether to edit the list, update to its latest version or make a copy. Never call
`saveTierListEdit` straight from a page.

The same view, editor, import, history and compare components serve a tournament's list
under `.../tier-list/...`; `TierListService` picks the API route from the routed slug, and you build links with `tierListBase()` from
`@pdz/features/tier-lists/tier-list-links`, never a relative `'..'`.

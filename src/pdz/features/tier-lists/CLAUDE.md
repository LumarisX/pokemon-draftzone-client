# Tier Lists

`/tier-lists` is Your Tier Lists (signed out, it redirects to `/tier-lists/find`), the same
split as `/leagues` and `/leagues/find`. Also New (scratch,
copy, import), Import, the list, its editor, History and Compare.

A list is **owned, not shared** (2026-11-29): its `owner` is a person or a league, and a
league's lists are edited by its owner and organizers; there are no members, roles or
invite links. New and Copy always make a list of your own (2026-12-06: a list reaches a
tournament by being attached to it, which copies it to the league); only Save to Library
asks for an Owner (`tier-list-owner/`), and Move to League hands a personal list over, one
way. Each copy keeps `copiedFrom` so Pull works. A tournament holds its own copy, owned by
the league and frozen once the tournament completes.

The byline is the owner's display name or the league's name, filled by the API; Share asks
only for visibility (2026-12-06). Featured is a staff spotlight; Official (`verified` chip)
marks the canonical list for a format and ruleset, gets a Find filter and sorts first in
`tier-list-picker`. Staff toggle both from the list's More menu.

Untiered and Banned are built-in groups, not tiers (2026-12-01): the API sends them as
`untiered` and `banned` beside `tierList`, saves take `{ tiers, banned }`, and no code may
match a tier by its name; the names are reserved (`isReservedTierName()`).

The editor has two layouts (2026-12-15): columns with drag-and-drop for a mouse, and
`pdz-tier-touch-board` below 768px or on a touch screen, with the same columns condensed to
icons: Untiered and Banned stay pinned on the left, each column scrolls itself, tap selects,
tapping a tier name places the selection (or opens the tier's menu when nothing is selected),
and long press opens details. Both share the state and undo history in
`TierListFormComponent`, so a change to one needs checking in the other.
Below `medium` the tournament layout has no fixed height, so the tiers there
size themselves from `100dvh` (`tier-list-phone-page`) and the title scrolls off above them; check height changes on a tournament's copy with long tiers, not only standalone.

The same view, editor, import, history and compare components serve a tournament's copy
under `.../tier-list/...`; build links with `tierListBase()` from
`@pdz/features/tier-lists/tier-list-links`, never a relative `'..'`.

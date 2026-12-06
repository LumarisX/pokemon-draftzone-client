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

Untiered and Banned are built-in groups, not tiers (2026-12-01): the API sends them as
`untiered` and `banned` beside `tierList`, saves take `{ tiers, banned }`, and no code may
match a tier by its name; the names are reserved (`isReservedTierName()`).

The same view, editor, import, history and compare components serve a tournament's copy
under `.../tier-list/...`; build links with `tierListBase()` from
`@pdz/features/tier-lists/tier-list-links`, never a relative `'..'`.

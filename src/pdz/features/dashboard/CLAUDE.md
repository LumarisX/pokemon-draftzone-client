# Dashboard and Profile

**The Dashboard** (`/dashboard`, signed in only) is the launchpad for everything that is
yours: Up Next, Your Teams (hosted and external in one card), Organizing, Leagues You Run
and My Tier Lists. It only composes. The server's `GET /dashboard` returns the teams
already ordered, with phase, record, rank, next match and the Up Next items decided, so the
client never works those out; tier lists and planner plans load in their own calls and fail
on their own.

**The Profile** (`/profile`, `features/profile/`) holds what is finished: the career strip,
achievements and Completed seasons by year, from `GET /profile`.

The plan is in `docs/dashboard-plan.md`.

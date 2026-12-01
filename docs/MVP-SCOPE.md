# MVP scope — what shipped, what was cut, and why

The PRD's §25 *"MVP Scope"* has the heading and the line *"I would not build
everything above in version 1. MVP should contain:"* — but the bullet list
underneath is **empty**. This document is that list: the scope was derived
from §26 (MVP user journey), §27 (core user loop), §14–§21 (feature
breakdown) and §37 (the US/UK-as-inspiration rule).

---

## 1. Derived MVP list

Mapped to §27's loop — every item below serves at least one stage.

| Loop stage | MVP capability | Screens |
|---|---|---|
| **DISCOVER** | Browse communities, sessions, venues, trainers by area/category | `/app/discover`, `/app/community`, `/app/community/[id]`, `/app/trainers/[id]` |
| **CONNECT** | Join a community, join a session, see who's coming, host your own | `/app/match` (onboarding), `/app/sessions`, `/app/sessions/[id]`, `/app/sessions/new` |
| **COMMIT** | Weekly commitment, preferred days/times, session schedule | `/onboarding/level`, `/app/progress`, `/app/plans` |
| **TRAIN** | QR + manual venue check-in, spot meter | `/app/checkin`, `/app/sessions/[id]` |
| **TRACK** | Manual workout log, streaks, personal records, wearable connections | `/app/log`, `/app/progress`, `/app/wearables` |
| **IMPROVE** | Weekly volume, consistency heatmap, PR list, activity split | `/app/progress` |
| **SHARE** | Fitness-first community feed, challenges, leaderboards | `/app/community`, `/app/boards` |
| **RETURN** | Narrow notification set, accountability nudge on Home | `/app/notifications`, `/app` |

### Supporting MVP surfaces
- **Onboarding** — 7 steps covering §26's new-user journey end to end.
- **Profile** — goals, activities, level, communities, edit sheet.
- **Wearables** — connection UI only (`/app/wearables`): pairing saves a
  preference on the device, and the copy states that nothing is read yet.
- **Weekly plan** — `/app/plans`, derived from the setup and the live
  session board; no seeded programme behind it.
- **Offline** — service worker + `/offline` with the low-bandwidth copy (§37).
- **Safety** — report, block, privacy controls, no exact location shown (§24).

---

## 2. Explicitly cut from v1

| Cut | PRD | Why |
|---|---|---|
| **Gym crowd levels** | §14 *"Cut, revisit after PMF"* | Marked experimental by the PRD itself. Discover shows a line stating it is cut rather than a disabled placeholder. |
| **GPS-based check-in** | §13 | Needs per-gym geofencing, which depends on the business layer. v1 ships QR + manual venue code. |
| **Wearable data imports** | §15 | Connection UI ships (Phase 1, `/app/wearables`) but pairing only saves a preference — no platform API is called, so no workout data is imported. Manual entry stays first. |
| **WhatsApp session flyer** | — | Borrowed as an idea, **not built**. The Phase 1 host flow creates sessions in-app instead. |
| **Bookings & payments** | §32 | Phase 2. `/app/trainers/[id]` says so on-screen rather than showing a dead booking button. |
| **Monetization** | §28 | PRD: monetisation comes *after* engagement is validated. No pricing UI. |
| **Admin self-serve** | — | **Admin is never self-serve.** Admin accounts are provisioned by the team: there is no sign-up, role switch or claim flow anywhere in the product, so the prototype ships no admin routes and no admin UI to cut. |
| **Non-Lagos cities** | §35 | Lagos only: Lekki, VI, Ikoyi, Yaba, Ikeja, Surulere. |

Phase 1 moved four items **out** of this table into §4: the weekly plan,
the wearable connection UI, full trainer profiles and the create-session
host flow.

---

## 3. Deliberate borrows

The redesign borrowed three ideas from competitors that fit the existing
prototype, without adding new modules:

| # | Borrow | Where it landed |
|---|---|---|
| 1 | **Show who's going**, not just a count | `AvatarStack` on Home's today-session, session list rows, session detail, community rails |
| 2 | ~~WhatsApp session flyer~~ | **Not built** — the host flow creates sessions in-app instead |
| 3 | **Create-session host flow** | Phase 1 — `/app/sessions/new` writes through `addSession` into the shared board |
| 4 | **Public weekly commitment** | Home callout ("This week I'm training 4×"), Progress commitment line and `/app/plans` |
| 5 | — | — |
| 6 | **Low-bandwidth / copy discipline** | `/offline` copy, short verbs, plain sentence lengths throughout |

---

## 4. Roadmap position

| Phase | Content | Status in this prototype |
|---|---|---|
| **0 — Now (MVP)** | 6 modules above, Lagos only, manual entry, QR check-in | **Built** |
| **1** | Workout plans, wearables, full trainer profiles, host flow | **Built** — `/app/plans` (plan derived from setup + board), `/app/wearables` (connection UI only), `/app/trainers/[id]`, `/app/sessions/new` |
| **2** | Bookings, payments, business subscriptions, trainer marketplace | Not built (information only) |
| **3** | Events & paid event commission, sponsored challenges | Not built |
| **4** | AI assistance, advanced analytics | Not built |
| **5** | Marketplace (equipment, apparel, wellness, nutrition) | Not built |

Monetisation enters only from Phase 2, per §28.

---

## 5. Data the prototype assumes

Static mocks in `src/lib/mock-data.ts` — no backend:

- 12 people (including `ME`), 8 communities, 8 sessions, 6 posts, 19 discover
  items (gyms, trainers, events, challenges), 3 challenges, 8 notifications,
  6 workouts, 1 progress snapshot, 4 check-in venues with rotating codes.
- Areas, activities, goals, levels, time slots, weekdays and notification
  kinds are declared in `src/lib/types.ts` and are the vocabulary the icons
  are keyed on.
- Phase 1 state is not mock data: hosted sessions (`extraSessions`) and
  wearable connections live in the prototype store and are written through
  `addSession` / `toggleWearable`.

**No emoji reaches the render layer.** The `emoji` fields on `types.ts` /
`mock-data.ts` are retained as a future REST contract; the UI keys icons by
domain id instead.

---

## 6. Acceptance for "MVP done"

- [x] §26 new-user journey walkable end to end in the prototype
- [x] All 8 loop stages have at least one working screen
- [x] QR and manual check-in both functional
- [x] Manual workout log writes to shared state and updates progress
- [x] Cuts are *stated in the UI*, not shown as disabled placeholders
- [x] Lagos-only vocabulary throughout (areas, venues, ₦ pricing)
- [x] Works offline (service worker + `/offline` recovery route)
- [x] 25 routes build, lint clean, type clean

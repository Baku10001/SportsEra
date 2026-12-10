# ASTRA ARENA — Master Implementation Plan

**Inter-College Sports & Esports Tournament Management Platform**

> One campus. Multiple competitions. One unforgettable championship.

---

## 1. Repository Assessment

The repository is a **fresh scaffold**, not an existing application. It contains only configuration files:

| Item | Finding |
|---|---|
| Framework | Next.js `16.5.1` (App Router) |
| UI | React `19.3.1`, Tailwind CSS `4`, Framer Motion `12`, Lucide |
| Data | Prisma `6`, `@prisma/client`; existing `.env` points to SQLite (`file:./dev.db`) |
| Auth primitives | `jose`, `bcryptjs` already installed |
| Imports | `exceljs` already installed (CSV + XLSX parsing) |
| Charts | Recharts `3` |
| Utilities | `date-fns`, `clsx`, `tsx` |
| App code | **None yet** — no `src/`, `app/`, `prisma/`, or public assets |
| Package name | `astra-arena` |

### Key decisions

1. **Preserve the existing stack.** No unnecessary migration to a different framework or ORM.
2. **SQLite for local development.** The existing `DATABASE_URL` is SQLite and `.gitignore` already excludes `prisma/dev.db`. The Prisma schema will avoid SQLite-incompatible features (no native enums, no scalar arrays) and remain PostgreSQL-portable. Production can switch the provider and `DATABASE_URL`.
3. **Next.js Server Actions + server-side services** are the API surface for mutations. Route Handlers are used for streaming (SSE), CSV exports, and image serving where needed. Permissions are enforced inside every action, not only in UI.
4. **Real-time via Server-Sent Events (SSE)** with a process-local event bus, plus an automatic polling fallback. This works on a single Next.js node without extra infrastructure. For a multi-instance deployment, the bus is the single seam to replace with PostgreSQL `LISTEN/NOTIFY` or a hosted pub/sub.
5. **Brand:** ASTRA ARENA / ASTRA CUP 2026. Existing package name is kept.
6. **No placeholder features.** Any UI that exists must read/write real data or clearly explain a disabled state (e.g., registration closed). No dead buttons.

---

## 2. Product Definition

Two experiences sharing one identity:

### Public championship website
For students, participants, spectators, and visitors. Immersive sports-editorial presentation with live data, schedules, brackets, standings, registration, and results.

### Administrative system
For Super Administrators, Tournament Organizers, Event Coordinators, and Scorekeepers. A professional, dense, efficient management application: dark sidebar, light workspace, real tables, forms, conflict resolution, audit logs.

### Brand personality
Competitive · energetic · premium · youthful · precise · trustworthy.

### Visual concept
**Immersive Sports Editorial + Dynamic Tournament Showcase**

- Full-bleed hero, oversized uppercase display type, layered depth, floating 3D objects.
- Championship purple as the anchor, with section-specific accents: red/orange for outdoor, green for indoor, neon violet for esports.
- Photography-led event cards, asymmetric grids, editorial numbers, motion only where it adds meaning.
- Admin uses the same type and palette but in a restrained, data-first application shell.

---

## 3. Design System

### 3.1 Tokens

```
--ink:          #101116   near black
--charcoal:     #1C1D23
--purple:       #6415B8
--purple-hi:    #8B5CF6
--red:          #E52D55
--orange:       #F47727
--green:        #159B60
--paper:        #F5F5F7
--white:        #FFFFFF
--muted:        #92929B
```

Derived tokens for borders, overlays, success/warning/danger states, and event accents. Colors are never all used in one section; each section has a controlled palette.

### 3.2 Typography

- **Display:** Anton — uppercase, tight tracking, 64–180px hero scale.
- **Body/UI:** Manrope Variable — 14–18px, clear hierarchy.
- **Scores/data:** Space Mono — tabular numbers, match scores, IDs.

Fonts are installed locally via Fontsource (no build-time Google network dependency).

### 3.3 Composition rules

- 12-column public grid with deliberate asymmetry; admin uses a 240px sidebar + fluid content.
- Cards vary in span and aspect ratio; avoid identical repeated tiles.
- Section headings use oversized type with a small eyebrow label and optional index number.
- Use grain, subtle line grids, radial glows, and floating layered objects instead of generic gradient blobs.
- Border radius is controlled: sharp-ish (8–18px) for content, pill for statuses/CTAs only.
- Images: curated, sport-specific. Local generated assets stored in `public/images`.

### 3.4 Motion

- Framer Motion hero entrance, slide transitions, card reveals, number counters, live pulse.
- Respect `prefers-reduced-motion`; no essential information conveyed only through motion.
- Page transitions kept subtle. Tables and admin screens do not animate heavily.
- Real-time score updates flash once; live indicators pulse softly.

### 3.5 Accessibility

Semantic landmarks, visible focus states, keyboard-operable dialogs/menus, AA contrast on text, reduced-motion support, descriptive alt text, labels on every input, error text associated with fields.

---

## 4. Application Architecture

```
src/
  app/
    (public)/                 public pages + public layout
      page.tsx                homepage
      events/
      schedule/
      live/
      results/
      leaderboard/
    admin/                    management application
      page.tsx                overview
      events/
      students/
      teams/
      registrations/
      schedule/
      fixtures/
      matches/
      imports/
      reports/
      audit/
      users/
      settings/
    login/
    api/
      realtime/               SSE stream
      exports/                CSV report exports
  components/
    public/                   navbar, hero, event cards, live boards...
    admin/                    sidebar, topbar, tables, forms...
    ui/                       button, input, badge, modal, toast...
    motion/                   reusable animated primitives
  lib/
    auth/                     session, password, permissions
    db.ts                     Prisma singleton
    domain/                   events, registrations, teams, scheduling,
                              conflicts, fixtures, scoring, standings
    realtime.ts               event bus + broadcast
    validation/               Zod schemas
    utils.ts
  prisma/
    schema.prisma
    seed.ts
public/
  images/                     local hero/event photography
  templates/                  import CSV templates
```

### Rendering strategy

- Server Components for data reads (direct Prisma in server pages).
- Client Components only for interactivity: hero slider, nav, forms, dialogs, filters, search, live sync, charts, bracket interactions where needed.
- Mutations through Server Actions; validation on the server with Zod.
- `revalidatePath` where needed; live pages additionally refreshed via SSE.
- No secrets or DB access in client bundles.

---

## 5. Database Schema

Normalized SQLite-compatible Prisma schema. Statuses are string constants validated in `src/lib/domain/constants.ts`.

### Core

- **User** — id, name, email (unique), passwordHash, role, active, timestamps.
- **Tournament** — name, slug, tagline, description, dates, status, branding.
- **Event** — tournamentId, name, slug, category, sport, description, image, type (individual/team), team sizes, capacity, venueId, registration window, event dates, match duration, format, rules, eligibility, tie-break rules, lifecycle status, featured, accent, schedule publication fields, creator.
- **Venue** — unique name, location, capacity.
- **EventCoordinator** — join table between User and Event.

### People & teams

- **Student** — unique studentId, fullName, email, phone, course, semester, department, image, eligible, active.
- **Team** — eventId, name, captainId, logo, status.
- **TeamMember** — teamId + studentId unique; role (CAPTAIN/MEMBER).
- **Registration** — eventId + either studentId (individual) or teamId (team), status, source, timestamps; unique per student/team per event.

### Competition

- **Match** — eventId, round, roundName, matchNumber, bracketPosition, groupName, scheduledAt, duration, venueId, status, published, scorekeeperId, nextMatchId, nextSlot, notes, timestamps.
- **MatchParticipant** — matchId + side (HOME/AWAY), studentId or teamId, score, isWinner, seed.
- **ScoreHistory** — score snapshot, status, actor, reason, timestamp.
- **ConflictRecord** — persisted conflict findings / resolutions / override reasons.
- **Notification** — user-targeted in-app notification.
- **AuditLog** — actor, action, entity, previous/new JSON snapshot, timestamp.
- **Setting** — key/value system config (schedule buffer, tournament metadata).

### Integrity rules

- Student ID unique and enforced at DB + validation layers.
- Duplicate individual registration blocked by a unique index.
- Duplicate team registration blocked by a unique index.
- Roster duplicates blocked by `@@unique([teamId, studentId])`.
- Winners only advance through explicit, validated scoring; downstream completed matches block unsafe corrections.
- Important writes (registration, result confirmation, correction, winner advancement, import) run inside Prisma transactions.
- Audit entries record before/after values.

---

## 6. Roles & Permissions

| Capability | Super Admin | Organizer | Coordinator | Scorekeeper |
|---|---|---|---|---|
| Manage users/roles | ✓ | — | — | — |
| System settings | ✓ | — | — | — |
| Create/edit/cancel events | ✓ | ✓ | assigned only | — |
| Manage students | ✓ | ✓ | ✓ | — |
| Manage teams/rosters | ✓ | ✓ | ✓ | — |
| Import data | ✓ | ✓ | ✓ | — |
| Generate/publish schedules | ✓ | ✓ | assigned, prepare only | — |
| Override hard conflicts | ✓ | ✓ | — | — |
| Manage fixtures | ✓ | ✓ | assigned | — |
| Enter/submit scores | ✓ | ✓ | — | assigned matches |
| Correct results | ✓ | ✓ | — | request only |
| View reports/audit | ✓ | ✓ | event scope | — |
| Public read | ✓ | ✓ | ✓ | ✓ |

Enforcement: `permissions.ts` + guards in every server action/page. Scorekeeper access to a match is checked against assignment; coordinators' event access is checked against `EventCoordinator`.

---

## 7. Public Experience

### Global shell
- Transparent-over-hero navigation; solid blurred states after scroll.
- Links: Home, Events, Schedule, Live Scores, Results, Leaderboard; Sign In; “Register” CTA.
- Mobile sheet navigation; accessible focus trap.
- Global live-sync listener + notification-free public footer.

### Homepage
1. **Hero** — full viewport, slide-based (Championship / Outdoor / Indoor / Esports), oversized rotating words (`GAME ON.`, `COMPETE.`, `CONQUER.`, `MAKE HISTORY.`), floating trophy/gamepad object, animated entry, CTAs, indicators, ticker.
2. **Featured events** — asymmetric image-led grid from published events; category, roster type, dates, registration status.
3. **Live now** — real ongoing matches; if none, next fixtures. Dark esports-inspired scoreboard, subtle live pulse, venue/time, links.
4. **Stats band** — actual counts from DB: participants, teams, events, matches played/remaining, winners.
5. **What's next** — upcoming published matches; filters by sport/date/venue; complete schedule link.
6. **Race for glory** — standings derived from completed results; event filter; position movement where available.
7. **Winners** — completed event champions and final scorecards with trophy treatment.
8. **Footer** — branding, tournament info, links, contact, social placeholders that are real anchors.

### Events discovery
- Search across event name, sport, category, venue, participant/team names, student ID, date.
- Filters: status (upcoming/ongoing/completed), registration state, individual/team, category.
- Sort by date/name; stable empty states; query-param driven, shareable.

### Event detail
- Hero with event image, accent, title, category, registration status, key metadata.
- Sticky tab navigation: Overview, Participants, Teams, Fixtures, Bracket, Standings, Results. Only relevant tabs render.
- Overview: format, roster rules, capacity, venue, dates, rules, eligibility, tie-breakers.
- Participants/teams: real confirmed records.
- Fixtures: grouped by round/date, live scores.
- Bracket: always rendered by format (single-elimination) with scrollable columns and connectors; round-robin shows fixtures grouped.
- Standings: derived W/L/Pts and score difference.
- Results: completed matches with winner, score, date.
- Registration: student-ID + email verification against database, eligibility/capacity/duplicate checks; team form with roster; pending confirmation messaging.

### Schedule
- Calendar, week, day, list, and venue views.
- Filters by date, sport/event, venue, status.
- Color coding by sport; live highlighting; no horizontal overflow on phones.
- Only published schedules are public.

### Live Scores
- All live matches with auto-updating SSE; next matches fallback; score animation.

### Results & Leaderboard
- Completed results grouped by event; champion presentation.
- Standings for all events; filter event; tiebreak = points, score difference, wins.

---

## 8. Administrative Experience

### Shell
- Fixed dark sidebar: brand, role-aware navigation groups, current tournament, user card.
- Top bar: breadcrumbs, search shortcut (page-level), notification tray, profile menu.
- Responsive: collapsible rail/drawer on tablet/mobile.
- Content: page title, description, actions, filters, tables/cards.

### Dashboard
- KPI cards: students, participants, teams, active events, upcoming/live/completed matches, open conflicts.
- Charts: registration trend (line/area), participants by sport (bar), events by category (donut), completion stats.
- Recent activity from audit logs.
- Quick actions to real create/import/register/generate/report pages.
- Conflict alert queue.

### Events
- List with filters/status tabs, search, featured toggle.
- Create/edit form with all fields, validation, publish/cancel/archive transitions.
- Event detail hub: overview stats, registrations, teams, fixture controls, schedule status, coordinator assignment.
- Lifecycle: Draft → Published → Registration Open → Registration Closed → Ongoing → Completed/Cancelled/Archived, with guarded transitions.

### Students
- Searchable/filterable table; add/edit, deactivate, profile with registrations, teams, match history.
- Duplicate checks on student ID, email warning and explicit confirmation for shared contacts.

### Teams
- Team list with event/roster status; create team, add/remove members, change captain, approve/withdraw.
- Full roster eligibility checks and duplicate membership prevention.
- Team profile with fixtures/results and members.

### Registrations
- Inbox of pending individual/team registrations; approve/reject with reason; capacity enforcement; audit logs.

### Scheduling
- Tournament-wide schedule grouped by day.
- Generate event fixtures into time slots using venue and match duration.
- Create/reschedule match dialog; inline conflict warnings.
- Conflict center: hard/soft, affected student/team, both matches, overlapped interval, suggestions, override (Super Admin/Organizer with mandatory reason).
- Publish schedule blocked by hard conflicts unless override.

### Fixtures & brackets
- Generate single-elimination (with byes) or round-robin per event.
- Admin bracket view mirrors public, with match action links.
- Guards: no regeneration after completed results; incomplete matches cannot advance.
- Round-robin home/away options.

### Scorekeeping
- Scorekeeper's assigned matches, live/completed.
- Start match; enter live score; final submission.
- Tie handling: draw for round robin; knockout requires tiebreak winner; otherwise result unresolved and organizer action required.
- Result confirmation transaction: score history, winner flags, next bracket slot.
- Corrections restricted; downstream guard and audit.

### Imports
1. Choose type: Students / Teams / Team Members / Registrations.
2. Download generated template (CSV route).
3. Upload CSV/XLSX (ExcelJS).
4. Server parses and returns preview + row-level issues.
5. Editable preview table; fix errors without re-upload.
6. Commit valid rows transactionally; report imported/failed/skipped and retain errors.
- Validation: required fields, duplicates, email/phone formats, unknown events/student/team references, duplicate registrations, roster rules.

### Reports
- Participation, teams, registrations, results, standings, venue utilization, conflicts.
- CSV export route + print-optimized PDF export screen (native browser PDF).
- Date/event filters.

### Audit & users
- Audit log with actor/action/entity/time, value diff expansion.
- Super Admin user management: invite/create, role, activate/deactivate; password reset.
- Settings: schedule buffer minutes, allow staff conflict checks, default tournament details.

### Notifications
- In-app notifications for approvals/rejections, schedule changes, result submission/correction, upcoming matches.
- Unread count; mark read; generated for relevant admins/users.

---

## 9. Domain Rules

### Registration
- Event must be `PUBLISHED`/`REGISTRATION_OPEN`; now inside registration window.
- Student exists, is active/eligible; no duplicate confirmed or pending registration for the event.
- Individual: capacity counts registrations.
- Team: event must be team type; team size within min/max; every member eligible and not already on another team for the same event; captain must be a member; no duplicate team registration.
- Public requests are PENDING until organizer approval (configurable later); admin entries may be confirmed with explicit action.
- All counts derived from confirmed data unless explicitly labeled pending.

### Teams
- One roster per team; students may join multiple different events.
- Captain change is transactional; new captain must be on roster.
- Removing a captain requires selecting another.
- Team event scheduling inspects every roster member, not only captain.

### Scheduling & conflicts
- Overlap interval: `[start, end + buffer)` against `[start, end)`.
- Hard conflicts:
  - Venue double-booking (same venue, overlapping).
  - Team scheduled in simultaneous matches.
  - Any roster member scheduled in another match at the same time (all events).
  - Individual participant in simultaneous matches.
  - Assigned scorekeeper/staff double-booking when staff checks enabled.
- Soft conflict: buffer violation only (if buffer > 0).
- Cancelled/completed/BYE matches excluded appropriately.
- All checks use match duration or event default.
- Suggestions: same venue/day available slots, or venue-free slots that avoid participant overlaps.
- Publishing: requires no unresolved hard conflicts unless organizer override with recorded reason (audited).
- Schedule changes broadcast in real time.

### Fixtures
- **Single elimination:** next power of two; byes distributed deterministically (top seeds bye); rounds named First Round/Quarter-final/Semi-final/Final depending on size; `nextMatchId` links built before insert.
- Bye matches auto-resolve without inflating “matches played” stats.
- **Round robin:** circle method; single or double round (home/away); valid for odd participant counts with bye rounds; all pairings exactly once (or twice).
- Generation is refused if completed/live results exist. Regeneration is destructive and confirmed.
- Winner advancement only from a completed match with a resolved winner.
- Score corrections invalidate/clear downstream only if downstream has not started; otherwise blocked.

### Scoring
- Scores are non-negative integers; both sides required.
- Knockout draw needs explicit tiebreak winner; otherwise result remains unresolved and cannot advance.
- Round-robin draws allowed; standings points = win 3, draw 1, loss 0 (configurable audit-safe constant).
- Every final submission writes ScoreHistory + AuditLog.
- Completed match results are public (subject to event visibility); live scores public while in progress.
- Corrections require organizer/super admin and a reason.

### Standings & winners
- Derived from completed, non-bye matches (wins, losses, draws, points, score diff, score for; deterministic tiebreaks).
- Event champion = final winner for elimination; top standing for round robin when event is completed. No winner while unresolved.
- Homepage stats exclude draft/cancelled events.

---

## 10. Authentication & Security

- Email/password sign-in; passwords hashed with bcrypt (12 rounds).
- Signed JWT (HS256 via `jose`) stored in an `httpOnly`, `sameSite=lax`, `secure` (production) cookie; 7-day session.
- AUTH_SECRET from `.env`; no secret in client.
- Server-side guard helpers:
  - `getSession()`
  - `requireUser()`
  - `requirePermission(permission)`
  - `requireEventAccess(eventId)` for coordinators
  - `requireMatchAccess(matchId)` for scorekeepers
- Zod validation for every mutation.
- Uploaded file size/type limits; ExcelJS parsing server-side only.
- Server Actions inherit Next.js origin checks; no raw SQL.
- Audit trail on sensitive operations.
- Rate-limit login attempts in-memory for local deployment (best-effort), with generic auth errors.
- No client-side authorization dependency.

---

## 11. Real-time Design

- `src/lib/realtime.ts`: typed event bus with topics (`matches`, `schedule`, `results`, `events`, `registrations`) and `broadcast(topics)`.
- `/api/realtime` SSE route: heartbeat every 25s; cleanup on abort.
- `<LiveSync />` client component in public and admin layouts: EventSource + 30s polling fallback + refresh on visibility change.
- Score submission, status changes, schedule updates, event publication, and result corrections broadcast.
- Server pages remain source of truth; SSE triggers router refresh rather than trusting payloads.
- Documented production upgrade path for multi-node deployments.

---

## 12. Dependencies to Add

- `zod` — shared validation.
- `react-hook-form` + `@hookform/resolvers` — event/team/student forms.
- `@fontsource/anton`, `@fontsource-variable/manrope`, `@fontsource/space-mono` — self-hosted type.
- `sonner` — accessible toast feedback.
- Optional dev only: nothing else required. CSV/XLSX via existing `exceljs`; charts via existing Recharts; auth/crypto via existing jose/bcryptjs.

No component library is added; the design system is custom.

---

## 13. Environment Variables

```
DATABASE_URL="file:./dev.db"
AUTH_SECRET="<32+ byte random string>"
```

Optional future production:
```
DATABASE_PROVIDER=postgresql (schema provider change)
```

Setup:
```bash
npm install
npx prisma db push
npm run db:seed
npm run dev
```

Seed accounts (development only, shown on login screen in dev):
| Role | Email | Password |
|---|---|---|
| Super Admin | admin@astraarena.dev | admin123 |
| Organizer | organizer@astraarena.dev | organize123 |
| Coordinator | coordinator@astraarena.dev | coordinate123 |
| Scorekeeper | scorer@astraarena.dev | score123 |

---

## 14. Delivery Phases

### Phase 0 — Foundation & design system
- Install dependencies; Prisma schema; DB singleton; auth; permissions; constants; utilities.
- Global styles/tokens/fonts; UI primitives; public shell; admin shell; seed infrastructure.
- Generated local visual assets.
- **Exit:** app boots, seeded login works, both shells render responsively.

### Phase 1 — Core organization
- Students CRUD/profile; venues/settings.
- Events CRUD/lifecycle; public event pages; search/filter.
- Teams/rosters; individual/team registration with validations.
- CSV/XLSX import wizard for students, teams, team members, registrations.
- Schedule builder, conflict engine, conflict center, publish/override.
- **Exit:** import students → create event → register → build rosters → schedule → resolve conflicts → publish, all from real data. Tests cover domain functions.

### Phase 2 — Competition
- Fixture generator (single elimination with byes, round robin).
- Admin/public bracket views.
- Match management; scorekeeper UI; live/final scoring; tiebreak rules.
- Score history/correction; automatic advancement with guards.
- Public results/fixtures/standings.
- **Exit:** full event lifecycle from generated fixture to champion; bracket integrity verified.

### Phase 3 — Live, analytics, polish
- SSE live updates on all public surfaces; fallback polling.
- Homepage live stats/leaderboard/winners; animations and responsive polish.
- Notifications, reports CSV/PDF, audit UI, user management.
- Final accessibility/performance pass, empty/loading/error states, end-to-end smoke test.

### Phase 4 — Hardening (if scope allows)
- Advanced tie-breakers, additional formats (groups + knockout), email notification stub, deeper seed scenarios, Postgres verification.

---

## 15. Testing Strategy

### Automated
- Domain unit tests (Vitest or Node test runner):
  - conflict intervals, buffers, venue/member/team overlaps
  - single-elimination bracket sizes/byes/progression
  - round-robin pairings for even/odd counts
  - standings points/ties
  - registration capacity/duplicates (service-level integration with test DB)
- Type-check (`tsc --noEmit`) and ESLint.
- Production build (`next build`).

### Manual critical paths
1. Login each role; verify denied access to restricted routes/actions.
2. Public registration success, duplicate rejection, closed-event rejection, capacity/team rules.
3. CSV import: valid file, invalid rows corrected inline, duplicates skipped, transactional commit.
4. Conflict scenarios: same student in two events; teammate overlap; venue clash; buffer; override requires reason.
5. Publish schedule blocked with hard conflict.
6. Generate bracket with byes; score a match; winner advances; tie unresolved is blocked.
7. Score correction guard; audit and history present.
8. Public pages update via SSE without refresh.
9. Mobile viewport 375px: nav, hero, tables, bracket, forms; no horizontal page overflow.
10. Empty data states and unauthorized states.

---

## 16. Seed Data Plan

- 1 tournament (ASTRA CUP 2026) with running dates around seed time.
- 4 venues (Main Stadium, Indoor Arena, Court Complex, Esports Lab).
- 34 students across departments with realistic IDs.
- 10 events across outdoor, indoor, esports, and strategy; mixed individual/team, formats, statuses.
- Teams with complete rosters for football, basketball, volleyball, Valorant, Mobile Legends; individual registrations for badminton/chess/table tennis.
- Some events open, some closed, some completed, one cancelled/archived for state coverage.
- Scheduled fixtures: 1 live match, several completed with results, upcoming matches, a bracket with byes, a round robin.
- Notifications, audit entries, and at least one resolved conflict/override for UI coverage.
- All stats, leaderboards, winners derive from seeded records.

---

## 17. Quality Bar / Definition of Done

- Every action reads/writes actual database records with loading, empty, success, and error states.
- Every form validates on client and server; meaningful field errors.
- RBAC enforced server-side; scorekeepers cannot mutate protected data by direct action calls.
- No duplicate registration, invalid bracket advancement, or untraceable score change.
- Public and admin experiences are visually distinct but unmistakably the same brand.
- No horizontal overflow at 375px; all tables scroll within their containers.
- Animations respect reduced motion and never block interaction.
- Local setup documented; seed works from a clean database; production build passes.
- No unused/placeholder nav links or dead action buttons.

---

## 18. Immediate Execution Order

1. Install dependencies and self-hosted fonts.
2. Create Prisma schema + seed foundation.
3. Build design tokens, global styles, UI primitives, brand assets.
4. Implement auth, permissions, admin/public shells.
5. Build the public homepage with real queries and hero motion.
6. Implement Phase 1 modules in order: students → events → registrations → teams → imports → scheduling/conflicts.
7. Build fixtures, scoring, results, bracket/progression.
8. Add real-time sync, reports, notifications, audit, user management.
9. Seed, test, type-check, lint, production build; fix all findings.

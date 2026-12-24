# TUBWIRE – Backend Progress

Stack: Node/Express 5, Mongoose 9, Socket.io, Multer. Location codes stay dash-separated strings (`01`, `01-01-01`, …).

## Access model (implemented in `backend/utils/accessPolicy.js`)

Depth: 1 Province · 2 District · 3 Sector · 4 Cell · 5 Village. `targetDepth` is derived from `targetJurisdictionLevel`.

| Viewer | Sees / acts on |
|---|---|
| Admin | everything (internal visibility, incl. anonymous identity); cannot change status |
| Country Leader | everything nationwide; comment + escalate; **cannot** change status |
| Province/District/Sector/Cell Leader (depth D) | issues whose `locationPath[D-1]` equals their `assignedLocationId` **and** `targetDepth >= D`, **or** that are assigned to them (`assignedTo`) inside that geography |
| Citizen | own issues only |

`targetDepth >= D` means "addressed to my tier or a more local one". A Cell Leader (4) therefore cannot see a District-targeted (2) issue in their cell, and loses access once an issue is escalated above them. (The brief wrote `<=`; that contradicts its own examples with Province=1, so `>=` is used.)

Confirmed rule: **`targetDepth >= leaderDepth`** (Province 1, District 2, Sector 3, Cell 4, Village 5), as implemented in `buildIssueQueryFilter` / `canAccessIssue`.

Delegation exception: the leader named in `issue.assignedTo` keeps access (view, comment, change status) even when `targetDepth < leaderDepth`, so a District Leader can hand a District-targeted ticket to one Sector Leader without exposing it to other Sector Leaders. The delegating leader keeps oversight. Solved/Archived tickets still cannot be reopened.

Anonymous issues (`isAnonymous`): everyone except the author and Admin sees `citizenId = { fullName: "Anonymous Citizen" }`; citizen-authored notes are masked the same way; `upvotes` ids are only shown to Admin.

## Routes

Auth (`/api/auth`)

| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/register` | public, rate-limited | `email, password, fullName, phoneNumber` |
| POST | `/login` | public, rate-limited | 403 if `isActive === false` |
| POST | `/admin/create-leader` | Admin | `email, password, fullName, phoneNumber, role, assignedLocationId`. `supervisorId` = caller; no JWT returned. Country Leader: `assignedLocationId` null/omitted; others must match tier depth 1–4. 409 on 2nd Country Leader or 2nd Province Leader for a province |
| GET | `/profile` | any | |
| PUT | `/profile` | any | `fullName, phoneNumber, currentPassword/newPassword, preferredLanguage (en\|rw), defaultLocation {province,district,sector,cell,village}` (validated parent→child chain, no skipped levels; `null` clears) |

Users (`/api/users`) – new

| Method | Path | Role | Notes |
|---|---|---|---|
| POST | `/subordinates` | Province/District/Sector Leader (403 for Citizen, Cell, Country, Admin) | `email, password (>=6), fullName, phoneNumber, assignedLocationId, preferredLanguage? (en\|rw)`. Child role is fixed by the caller's tier (Province→District, District→Sector, Sector→Cell); a mismatched `role` in the body → 400. `assignedLocationId` must exist at the child depth (400) and start with `${caller.assignedLocationId}-` (403 if outside). `supervisorId` = caller (body ignored). 409 on duplicate email/phone. No password/JWT in the response. Sends a non-blocking `leaderWelcome` email (no password) |
| GET | `/subordinates` | leaders, Country Leader, Admin | Province/District/Sector: leaders strictly below their tier and inside their area; Cell Leader: `[]`; Country Leader: Province..Cell nationwide; Admin: all leaders. Filters `role`, `active=true\|false`, `locationCode` (that code or anything under it). No `password` |
| PATCH | `/subordinates/:id/status` | Province/District/Sector Leader | `{ isActive: boolean }`. Only a direct subordinate (`supervisorId === caller`) inside the caller's area, else 403 |
| GET | `/admin/directory` | Admin | all users; `role`, `active`, `search` (name/email/phone), `page` (1), `limit` (20, max 100); returns `data.users` + `data.pagination {page,limit,total,pages}` |
| GET | `/admin/bootstrap-status` | Admin | the "1 + 5" checklist: `countryLeader {exists,isActive,leader}`, `provinces[] {code,name,assigned,leader}` (all 5, `assigned` = a Province Leader exists for it, `leader.isActive` reported), `summary {assignedProvinces,totalProvinces,complete}` |
| PATCH | `/admin/:id/status` | Admin | `{ isActive: boolean }`. 400 when deactivating yourself, 409 when deactivating the last active Admin (a defensive guard: an acting Admin is always active, so over HTTP the self check fires first). Deactivated users cannot log in and existing tokens get 403 |

`POST /api/auth/admin/create-leader` is unchanged (it now also sends the welcome email).

Rate limit: 20 requests / 15 min / IP on login and register, 429 + `Retry-After` (in-memory; override with `AUTH_RATE_LIMIT_MAX`).

Issues (`/api/issues`) – all require auth except `public-stats`

| Method | Path | Role | Key payload / behavior |
|---|---|---|---|
| GET | `/public-stats` | public | `total, solved (Solved+Archived), inProgress, avgResponseTimeHours (null if < 3 samples), districtsCovered` |
| GET | `/stats` | any | scoped to viewer: `total, pending, inProgress, reportedToHigherLevel, escalated (alias), solved, archived, overdue, avgSatisfaction` |
| POST | `/` | Citizen | multipart or JSON: `title, description, category, targetJurisdictionLevel, locationPath (JSON array), isAnonymous?, coordinates? {lat,lng}`, files in `media` (≤5). Assigns `trackingId`; notifies leaders of the target tier |
| GET | `/` | any | filters: `status, category, province, district, sector, cell, village, assignedTo, from, to, search, overdue=true, sort=newest\|oldest\|upvotes`. Always `$and`-ed with the viewer's visibility filter |
| GET | `/:id` | access check | 403 if no access |
| GET | `/:id/notes` | access check | |
| POST | `/:id/notes` | access check | `textNote`. Citizen comment → notifies target-tier leaders; leader/admin comment → notifies citizen |
| PUT | `/:id/status` | Province–Cell leaders with access | `status, note?, resolutionNote?`, optional `media` (≤3 images, multipart) |
| POST | `/:id/re-escalate` | authoring Citizen | issue must be `Solved` (409). `targetJurisdictionLevel`/`targetLevel?` (any strictly higher code in `locationPath`, default one up), `reasonCode? (not_fixed\|partial_repair\|no_response\|other)`, `reason\|note?` |
| POST | `/:id/confirm` | authoring Citizen | issue must be `Solved` (409). `rating? 1–5`, `note?` → `Archived` |
| POST | `/:id/escalate` | Country…Cell leaders with access | `reason` (required), `reasonCode?`, `targetJurisdictionLevel?` (strictly higher, default one up). 409 for `Solved`/`Archived` |
| PATCH | `/:id/assign` | Province/District/Sector/Cell Leader passing `canAccessIssue` (403 for Citizen, Country Leader, Admin) | `{ assigneeId }` (`null` unassigns; the key must be present). 409 for `Solved`/`Archived`. Assignee must be an active leader, strictly lower tier, inside the caller's area and the issue's `locationPath` (400 otherwise). Cell Leaders cannot delegate (400). Adds a `kind: 'system'` timeline note; notifies the assignee (in-app + `issueDelegated` email). Returns `data.issue` + `data.assignee` |
| GET | `/nearby-open` | any authenticated | `locationCode` (required; Sector, Cell or Village code, else 400), `category?`. Only `isAnonymous:false`, `Water/Road/Electricity`, open statuses; `Security`/`Social Welfare` → empty list. Max 10, sorted `upvoteCount` desc, `createdAt` desc. Per item: `_id, trackingId, title, category, status, locationPath, targetDepth, upvoteCount, hasUpvoted, coordinates, createdAt` (no citizen, description, notes or media). Response is `data.issues` inside the usual envelope |
| POST | `/:id/upvote` | Citizen | toggles the caller's upvote atomically (single pipeline update, `upvoteCount` = array length, `updatedAt` untouched). Returns `data { upvoted, upvoteCount }`. 403 for anonymous or `Security`/`Social Welfare` (checked first so private reports reveal nothing), 409 for `Solved`/`Archived` |
| GET | `/export.csv` | Admin + leaders (403 Citizen) | same visibility filter and query filters as `GET /` (`status, category, province…village, assignedTo, from, to, search, overdue`); newest first, max 5000 rows. Columns: `Tracking ID, Title, Category, Status, Target Depth, Target Code, Location Path, Overdue, Upvotes, Re-Escalation Count, Satisfaction Rating, Assigned To, Reporter Name, Reporter Email, Created At, Updated At`. Anonymous reports export `Anonymous Citizen` with a blank email for everyone except Admin (same rule as the API). Cells starting with `= + - @ TAB CR` get a leading `'`; RFC 4180 quoting, CRLF rows |

Status transitions (leaders): `Pending → In Progress | Solved`; `In Progress → Solved | Pending` (note required); `Reported to Higher Level → In Progress | Solved`. `Solved` requires a non-empty `resolutionNote`. Changing a `Solved`/`Archived` issue → 409.

Errors: malformed JSON 400, bad ObjectId/validation 400, duplicate key 409, oversize body/file 413, no internals or stacks on 500 in production.

## Schemas

**User** (added): `isActive` (default true), `preferredLanguage` (`en|rw`, default `en`), `defaultLocation {province,district,sector,cell,village}` (default null each).

**Issue** (added/changed): `trackingId` (unique sparse, `TBW-YYYY-NNNN`), `targetDepth` (1–5), `status` += `Archived`, `citizenConfirmedAt`, `reEscalationCount`, `satisfactionRating` (1–5), `resolutionNote` (≤2000), `resolutionMediaUrls[]`, `isAnonymous`, `coordinates {lat,lng}` (null), `assignedTo`, `upvotes[]`, `upvoteCount`; `notes[]` += `authorId`, `kind (comment|system|resolution|escalation)`, `reasonCode`. Indexes: `{locationPath,targetDepth,status}`, `{category,status,isAnonymous}`. `findByLocation` replaced by `findByTargetCode`. Media URLs are stored relative (`/uploads/<file>`); old absolute URLs are left untouched.

**Counter** (new): `{_id: String, seq: Number}`; `nextTrackingId()` is atomic (`tracking-<year>` counter).

## Uploads

`backend/services/storageService.js` picks the driver from `STORAGE_DRIVER` (`local` default | `cloudinary`): `isCloudinaryEnabled()`, `saveUploadedFiles(files, folder)` (returns URLs), `deleteStoredMedia(urlOrRef)` (never throws). Used by `createIssue` (folder `issues`) and `updateStatus` resolution photos (folder `resolutions`); the stored URLs are removed again if the DB write fails. Validation below always runs first.

- `local`: URLs stay `/uploads/<file>`; files live in `backend/uploads/` (deletes are confined to that folder).
- `cloudinary`: needs `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`; a missing one fails with an error naming it (import never fails). Multer stages files in the OS temp dir instead of `uploads/`, each file is uploaded with `folder: 'tubwire/<folder>'`, `resource_type: 'auto'`, the temp file is deleted in `finally`, `secure_url` is stored, and a failed upload deletes what was already uploaded (502). Switching drivers only needs `.env` changes.
- Resolution photos sent with a non-Solved status change are now discarded instead of left on disk.

MIME + lowercase extension allowlists (JPEG/PNG ≤5 MB; MP4/MOV/3GP ≤25 MB), on-disk extension derived from MIME, magic-byte check after save, 400 on mismatch and 413 on oversize, with every file for the request deleted on any failure (`cleanupUploadedFiles`).

## Email

`backend/utils/emailService.js` has `en`/`rw` templates (`newIssueAssigned, statusChanged, issueSolved, newComment, issueEscalated, issueDelegated, leaderWelcome`) rendered in each recipient's `preferredLanguage` (default `en`) through the escaping `buildEmailHtml`. `notifyUsers` takes `template: { key, params }`. Sending stays fire-and-forget. `DISABLE_EMAIL=true` or `NODE_ENV=test` skips the SMTP transport entirely and returns `{ success: false, skipped: true }`. In-app notification text is still English only.

## Env vars

New in `backend/.env.example`: `NODE_ENV, ALLOWED_ORIGINS, APP_BASE_URL, STORAGE_DRIVER, EMAIL_FROM, ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_FULL_NAME, ADMIN_PHONE, CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET, AUTH_RATE_LIMIT_MAX, DISABLE_EMAIL` (default `false`) (plus existing `PORT, MONGO_URI, JWT_SECRET, EMAIL_*`). `frontend/.env.example`: `VITE_API_URL, VITE_SOCKET_URL`.
`JWT_SECRET` must be ≥32 chars: the server exits in production and warns in development. `npm run seed` now requires `ADMIN_PASSWORD` to create the first Admin.

## Data findings

Cell count is **2,149** in both `rwanda_hierarchy.json` and `data.json` (5 provinces, 30 districts, 416 sectors, 2,149 cells, 14,837 villages). The two files agree with each other and are internally clean: no duplicate codes, no duplicate cell names within a sector, no orphan or wrong-level parents, every cell has villages, and codes are gap-free per sector. The only structurally odd entry is `03-02-14-05` "Va" (sector Muyongwe, district Gakenke, 5 villages: Bukwera, Businde, Gikombe, Mutoyi, Ranzi), the shortest name in the set. The data alone cannot prove which cell is the extra one: compare Muyongwe's cell list against an official source before removing anything.

## Backfill

`node backend/utils/backfillIssues.js` is a dry run. `--apply` writes `targetDepth`, `trackingId`, `upvoteCount`, `isAnonymous` and `notes[].kind` on older issues. Not yet applied to `tubwire`.

## Still to build

- Frontend (nothing here has been wired up yet): subordinate create/list/activate screens for leaders; Admin directory + bootstrap checklist; delegate control on the issue page; "similar open issues" panel and "me too" button in the report wizard (`/issues/nearby-open`, `/issues/:id/upvote`, `sort=upvotes`); CSV export button (`/issues/export.csv`, needs an authenticated download, not a plain link); consume `Archived`, confirm/re-escalate/escalate, `trackingId`, `avgResponseTimeHours`, `assignedTo`, absolute Cloudinary media URLs alongside relative `/uploads/` ones, and `.env` for API/socket URLs
- Escalating an assigned ticket does not clear `assignedTo`; decide whether it should
- Decide whether to clear the 2,149th-cell discrepancy in the location data

## Frontend foundation

**Theme.** All design tokens live in `frontend/src/index.css` under `@theme` (Tailwind v4, CSS-first). Added semantic tokens: `navy`, `success`, `archived`, `danger`, `warning-container`, plus a `.btn-cta` amber button, a global `:focus-visible` ring and `@media print` rules (`.no-print`). `frontend/tailwind.config.js` (dead v3 config, no `@config` reference) was deleted; `postcss` and `autoprefixer` were removed from `package.json` (nothing imported them).

**`frontend/dev-dist/`.** It is generated output of `vite-plugin-pwa` (`devOptions.enabled: true` in `vite.config.js` is still active) and is git-ignored. Not an old artifact; it is rebuilt by `npm run dev`.

**Env / media.** `services/api.js` reads `VITE_API_URL` (default `http://localhost:5000/api`) and exports `getApiOrigin()`; `SocketContext` uses `VITE_SOCKET_URL || getApiOrigin()`. `utils/media.js`: `resolveMediaUrl(url)` (keeps `http(s):`, `blob:`, `data:`; prefixes `/uploads/...` with the API origin) and `isVideoUrl(url, mediaType)`. `utils/imageCompressor.js`: `compressImage(file)` (JPEG/PNG only, skips files under 1 MB, resizes past 1920 px, re-encodes toward 4 MB, returns the original on failure or when not smaller). `utils/sizeChecker.js` keeps 5 MB image / 25 MB video limits and now also checks the extension.

**Upload progress convention.** `api.post(url, formData, { onUploadProgress: progressHandler(setPercent) })` with `progressHandler` from `utils/sizeChecker.js` (calls back with 0–100).

**Contexts and shared components.** Provider order in `App.jsx`: `ToastProvider` > `AuthProvider` > `LanguageProvider` > `SocketProvider`.
- `ToastContext`: `useToast()` gives `success/error/warning/info(message)`, `toast`, `dismiss`.
- `LanguageContext`: `useLanguage()` gives `t(key, fallback, params)`, `lang`, `setLang` (also `PUT /auth/profile`, error toast on failure), `hydrateLang`. Dictionary in `src/i18n/translations.js` (`en`/`rw`), persisted as `tubwire_lang`, synced from `user.preferredLanguage`. `register` ignores a language, so `RegisterPage` saves it with a follow-up profile call.
- `components/common`: `Skeleton` (`variant` card/kpi/detail, plus `SkeletonBlock`), `EmptyState`, `StatusBadge` (all 5 statuses, icon + text + color; same props as before), `SlaBadge` (`status`, `createdAt`), `MediaLightbox` (`url`, `mediaType`, `onClose`), `LanguageToggle`, `TextField`, `PasswordToggle`.
- `components/layout`: `AppShell` (desktop collapsible sidebar + top header, mobile top bar + bottom nav with unread badge), `navConfig.js` (role nav), `useUnreadCount`. `Sidebar` (drawer) and `AppHeader` keep their props and now use i18n and the language toggle, so untouched pages still work.

**Screens done:** Landing (live `GET /issues/public-stats`; `avgResponseTimeHours` null shows "Building baseline"), Login, Register, Profile (cascading `/locations/*` default location, saved through `PUT /auth/profile`).

**Remaining frontend work.** See "Citizen portal and map" below for what is done; the rest is listed there.

**Remaining backend item.** Clear `assignedTo` when an issue is escalated or re-escalated above the assignee's tier.

## Citizen portal and map

**Screens (all inside `AppShell`, no drawer/header duplication):** `/dashboard` (`CitizenDashboard`), `/report` (`ReportWizard`), `/issue/:id` (`IssueDetailPage`, all roles), `/map` (`MapPage`, citizens and leaders; the shell shows the viewer's role links). Routes in `App.jsx` are unchanged.

**Shared pieces (new):** `components/issues/` `ConfirmArchiveModal`, `StarRating`, `useLocationNames` (cached `GET /locations/path/:code` names, plus `depthOf` and `issueMedia` helpers). `IssueCard` now takes `onClick`, `onConfirm`, `onReEscalate` (a missing handler hides that button). `ReEscalateModal` takes `issue`, `onClose`, `onDone`. Copy lives in `i18n/citizenKeys.js` (spread into `translations.js`), en + rw.

**Behaviour notes**
- Dashboard: status tabs use `GET /issues/stats` counts; list uses `GET /issues?status&search&sort`. The amber decision bar (Confirm & Archive, Re-Escalate) shows on every Solved card; the report FAB sits above the mobile bottom nav with safe-area clearance.
- Wizard: pre-fills `user.defaultLocation`; location load failure shows an inline Retry and blocks submit (no hardcoded province fallback). One radio card per tier in the chosen path, default Cell. Duplicate check queries `nearby-open` with the Cell code (Sector code when no cell), because a Village code only matches issues filed at village depth. Uploads must be sent with an explicit `Content-Type: multipart/form-data`: the client default is JSON, and axios then flattens the FormData to JSON and the files are silently dropped (the issue is created without media). `onUploadProgress` drives the bar; 413 and 400 are translated.
- Detail: tracking ID copy, evidence in `MediaLightbox`, emerald resolution card, citizen decision panel, timeline by `note.kind`, comment composer (closed when Archived), 403/404 `EmptyState`s.
- Map: Leaflet + react-leaflet + OpenStreetMap tiles were already installed and are kept. Marker icons are now bundled from `leaflet/dist/images` instead of unpkg. Only issues with finite numeric `coordinates.lat/lng` get a pin; a chip counts pinned vs without coordinates. The map wrapper uses `isolate` so Leaflet panes cannot cover the header or bottom nav.

**Backend findings (not changed)**
- `GET /issues/:id` hides `upvotes` for non-admins, so the detail page cannot tell whether the viewer already upvoted. It reads `hasUpvoted` from `nearby-open` when the issue is at Sector depth or deeper and otherwise starts unknown (the first toggle reveals the state). Exposing `hasUpvoted` on the issue view would remove the workaround. In practice a citizen can only open their own issues, so this only matters for a future leader or public view.
- Escalation still does not clear `assignedTo` (unchanged item).

**Live browser verification.** Real Chrome driven by a temporary `playwright-core` kept outside the repo. Temporary backend on port 5055 against `tubwire_test` only (`DISABLE_EMAIL=true`), frontend built with `VITE_API_URL` pointing at it and served by `vite preview` on 4173, fresh browser contexts with service workers blocked. Seed: 1 admin, 1 Cell Leader, 2 citizens, a Pending issue with coordinates, 2 Solved issues with resolution notes, 1 public duplicate without coordinates.
- Viewports 360x800, 768x1024, 1280x720, 1440x900: Landing, Login, Register, Profile, Dashboard, Report, Issue detail and Map had no horizontal overflow, no console or page errors and no unexpected 4xx/5xx; `ReEscalateModal` fit all four viewports.
- Flows passed end to end at 360x800: login, EN/RW toggle, Profile default-location save, dashboard tabs/search/sort/empty state, wizard (pre-filled location, 5 tier cards, duplicate list + Me Too, anonymous and Security hide duplicates, GPS pin, oversize PNG compressed, thumbnails, upload, redirect to the new issue), detail (lightbox, copy ID, comment), re-escalate to a higher tier with reason chip, Confirm & Archive with a star rating and closed comments, 403 and 404 states, map pins vs unpinned counter, popup link, empty state, and a Cell Leader viewing the map in the leader shell.
- Bugs caught and fixed: (1) report media was dropped because of the JSON default header (above); (2) duplicate check used the Village code and found nothing; (3) the map bottom edge reached under the mobile bottom nav at 360x800 (height formula adjusted).
- Cleanup: servers stopped, test uploads removed, `tubwire_test` dropped, `tubwire` unchanged (6 users, 0 notifications, 1 issue before and after).

## Leader portal, team management, admin portal and notifications

**Routes (all inside `AppShell`, no drawer or second header):** `/leader` (`LeaderDashboard`, open issue in `?issue=<id>`), `/leader/team` (`TeamManagementPage`), `/admin` (`AdminDashboard`), `/notifications` (`pages/Shared/NotificationsPage.jsx`, moved from `pages/Citizen/`). Nav: leaders get Overview, Team, Map, Notifications, Profile (Team hidden for Cell Leaders, who get an explanation page if they open the URL). `Sidebar` reads the same `navConfig`, so it picks the link up too. Copy lives in `i18n/portalKeys.js` (spread into `translations.js`, en + rw).

**New shared pieces:** `components/common/` `Modal`, `ConfirmDialog`, `MediaThumb`; `components/issues/LocationName`; `components/leader/` `IssueDetailPanel`, `StatusChangeModal`, `EscalateModal`, `DelegateControl`, `LeaderTimeline`; `utils/roles.js` (tier depths, `canManageTeam`, `childRoleOf`), `utils/locations.js` (`fetchLocations(level, parentCode)`), `utils/apiErrors.js` (server message extraction incl. blob errors). `index.css` gained `.print-only`.

**Behaviour notes**
- Leader list uses real query params (`status, category, <level>=<code>, search, from, to, overdue, sort`). Sub-location chips are one level below the leader (Country: provinces via `/locations/provinces`; Province: `/locations/districts/:code`; District: sectors; Sector: cells; Cell: villages).
- KPI cards (Total, Pending, In Progress, Solved) filter the list; chips show Reported to Higher Level, Archived, Overdue and the average rating. CSV export is an authenticated blob download (`tubwire-issues-YYYY-MM-DD.csv`); Print uses a print-only council summary table.
- Status control: Country Leader sees an oversight pill only; Solved shows "Awaiting Citizen Confirmation"; Archived shows the rating and closes comments. Solved needs a resolution note and accepts up to 3 JPEG/PNG photos (sent as `media`, explicit multipart header); In Progress back to Pending needs a note. Nothing is applied locally: the detail reloads after success, so a failure leaves the screen as it was and shows the server message in a toast.
- Escalation uses `POST /issues/:id/escalate`, offers only tiers above the current target, and closes the detail only when the leader loses access (new tier above theirs, not assigned to them).
- Delegation (`PATCH /issues/:id/assign`) is offered to Province/District/Sector leaders; candidates are active subordinates whose `assignedLocationId` is in the issue's `locationPath`. `assignedTo` arrives as a bare id, so assignee names come from `/users/subordinates`.
- Admin form sends only `fullName, email, phoneNumber, password, role, assignedLocationId` (`null` for Country Leader). Missing slots in the checklist pre-select role and province in that form. A leader created from Team Management sends no role (the server fixes it by tier).

**Live browser verification.** Real Chrome via a temporary `playwright-core` outside the repo (`package.json` unchanged). Temporary backend on port 5055 against `tubwire_test` (`DISABLE_EMAIL=true`), frontend built against it and served with `vite preview` on 4173. Seed: 1 Admin, Country, Province, District, Sector and Cell leaders, 2 Citizens, 6 issues (Pending at Cell depth, Pending at District depth, In Progress overdue, Solved, Archived, anonymous).
- 360x800, 768x1024, 1280x720, 1440x900 across Leader (list and open issue), Team (District, Country, Cell), Admin and Notifications: 38 of 38 checks clean (no console errors, page errors, unexpected 4xx/5xx, or horizontal overflow), plus an EN | RW toggle check.
- Interactive flows, 103 checks, all passed: Admin checklist (1 of 5 then 2 of 5), pre-select on Assign, clean create payload, duplicate province and second Country Leader rejected inline with 409, directory filter/search, deactivate/reactivate with confirmation, self toggle disabled. Province to District to Sector to Cell creation chain, duplicate email error, non-direct subordinate toggle disabled, Cell Leader empty state, Country Leader read-only. District Leader KPI filters (including In Progress), sector chips without 404, `?sector=`, overdue, sort and search params, CSV download (header and 6 rows), print summary, delegation to a Sector Leader (visible to the Sector Leader, not the Cell Leader, whose deep link gets the 403 state). Pending to In Progress to Solved with a note and a real JPEG (multipart, saved, renders in the lightbox), Solved lock, Archived state, anonymous masking for District and Country, Country comment and escalate (tier list, reason required, reason label in the timeline), notifications (unread count, mark one/all, delete, clear all, click-through for leader and citizen), and the Map popup link opening `/leader?issue=<id>`.
- Bugs caught and fixed: (1) a successful Country escalation closed the open issue instead of refreshing it; (2) Kinyarwanda KPI labels differed from the `status.*` words used elsewhere. The one sweep failure on the first run was an external `ERR_NETWORK_CHANGED` on a font request and passed on rerun.
- Cleanup: servers stopped, test uploads removed, `tubwire_test` dropped, `tubwire` unchanged (6 users, 1 issue, 0 notifications).

**Remaining work**
- Small backend tweaks: clear `assignedTo` on escalation; accept `preferredLanguage` in `/api/auth/register`; return a safe `hasUpvoted` boolean on `GET /api/issues/:id`.
- ESLint: touched files are at 0 errors. Repo-wide, the remaining problems are `src/context/AuthContext.jsx` (4 errors, 1 warning) and the generated `dev-dist/` files (git-ignored).
- Route-level `React.lazy` code-splitting (main chunk is now about 692 kB, 207 kB gzip).
- Remove the unused Socket.io pieces if they stay unused.
- Final end-to-end security test suite.
- Update `README.md` and `TESTING_GUIDE.md`.
- Notification text is still English only (server side).

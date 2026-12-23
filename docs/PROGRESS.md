# TUBWIRE – Backend Progress

Stack: Node/Express 5, Mongoose 9, Socket.io, Multer. Location codes stay dash-separated strings (`01`, `01-01-01`, …).

## Access model (implemented in `backend/utils/accessPolicy.js`)

Depth: 1 Province · 2 District · 3 Sector · 4 Cell · 5 Village. `targetDepth` is derived from `targetJurisdictionLevel`.

| Viewer | Sees / acts on |
|---|---|
| Admin | everything (internal visibility, incl. anonymous identity); cannot change status |
| Country Leader | everything nationwide; comment + escalate; **cannot** change status |
| Province/District/Sector/Cell Leader (depth D) | issues whose `locationPath[D-1]` equals their `assignedLocationId` **and** `targetDepth >= D` |
| Citizen | own issues only |

`targetDepth >= D` means "addressed to my tier or a more local one". A Cell Leader (4) therefore cannot see a District-targeted (2) issue in their cell, and loses access once an issue is escalated above them. (The brief wrote `<=`; that contradicts its own examples with Province=1, so `>=` is used.)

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

Status transitions (leaders): `Pending → In Progress | Solved`; `In Progress → Solved | Pending` (note required); `Reported to Higher Level → In Progress | Solved`. `Solved` requires a non-empty `resolutionNote`. Changing a `Solved`/`Archived` issue → 409.

Errors: malformed JSON 400, bad ObjectId/validation 400, duplicate key 409, oversize body/file 413, no internals or stacks on 500 in production.

## Schemas

**User** (added): `isActive` (default true), `preferredLanguage` (`en|rw`, default `en`), `defaultLocation {province,district,sector,cell,village}` (default null each).

**Issue** (added/changed): `trackingId` (unique sparse, `TBW-YYYY-NNNN`), `targetDepth` (1–5), `status` += `Archived`, `citizenConfirmedAt`, `reEscalationCount`, `satisfactionRating` (1–5), `resolutionNote` (≤2000), `resolutionMediaUrls[]`, `isAnonymous`, `coordinates {lat,lng}` (null), `assignedTo`, `upvotes[]`, `upvoteCount`; `notes[]` += `authorId`, `kind (comment|system|resolution|escalation)`, `reasonCode`. Indexes: `{locationPath,targetDepth,status}`, `{category,status,isAnonymous}`. `findByLocation` replaced by `findByTargetCode`. Media URLs are stored relative (`/uploads/<file>`); old absolute URLs are left untouched.

**Counter** (new): `{_id: String, seq: Number}`; `nextTrackingId()` is atomic (`tracking-<year>` counter).

## Uploads

MIME + lowercase extension allowlists (JPEG/PNG ≤5 MB; MP4/MOV/3GP ≤25 MB), on-disk extension derived from MIME, magic-byte check after save, 400 on mismatch and 413 on oversize, with every file for the request deleted on any failure (`cleanupUploadedFiles`).

## Env vars

New in `backend/.env.example`: `NODE_ENV, ALLOWED_ORIGINS, APP_BASE_URL, STORAGE_DRIVER, EMAIL_FROM, ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_FULL_NAME, ADMIN_PHONE, CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET, AUTH_RATE_LIMIT_MAX` (plus existing `PORT, MONGO_URI, JWT_SECRET, EMAIL_*`). `frontend/.env.example`: `VITE_API_URL, VITE_SOCKET_URL`.
`JWT_SECRET` must be ≥32 chars: the server exits in production and warns in development. `npm run seed` now requires `ADMIN_PASSWORD` to create the first Admin.

## Data findings

Cell count is **2,149** in both `rwanda_hierarchy.json` and `data.json` (5 provinces, 30 districts, 416 sectors, 2,149 cells, 14,837 villages). The two files agree with each other and are internally clean: no duplicate codes, no duplicate cell names within a sector, no orphan or wrong-level parents, every cell has villages, and codes are gap-free per sector. The only structurally odd entry is `03-02-14-05` "Va" (sector Muyongwe, district Gakenke, 5 villages: Bukwera, Businde, Gikombe, Mutoyi, Ranzi), the shortest name in the set. The data alone cannot prove which cell is the extra one: compare Muyongwe's cell list against an official source before removing anything.

## Backfill

`node backend/utils/backfillIssues.js` is a dry run. `--apply` writes `targetDepth`, `trackingId`, `upvoteCount`, `isAnonymous` and `notes[].kind` on older issues. Not yet applied to `tubwire`.

## Still to build

- Leader downward provisioning (UI + routes), Admin directory
- Delegate/assign endpoint (`assignedTo`)
- Duplicate-nearby and upvote endpoints (duplicate search must exclude `isAnonymous` and `Security`/`Social Welfare`)
- CSV export
- Storage adapter (Cloudinary) behind `STORAGE_DRIVER`
- Bilingual (en/rw) email templates
- Frontend: consume new routes/fields (`Archived`, confirm/re-escalate/escalate, `trackingId`, `avgResponseTimeHours`, relative media URLs, `.env` for API/socket URLs)
- Decide whether to clear the 2,149th-cell discrepancy in the location data

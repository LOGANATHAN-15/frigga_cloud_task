# FlagForge — Feature Flag & Progressive Rollout Manager

## 1. Project Overview & Tech Stack

**FlagForge** is a MERN-stack feature flag and progressive rollout management platform that enables teams to safely control feature releases across environments (`development`, `staging`, `production`), simulate deterministic user evaluations, and track every configuration change with an immutable audit log and one-click rollback.

### Strict Tech Stack
- **Frontend:** React.js (Vite), JavaScript (ES6+), Tailwind CSS, Axios, Lucide React
- **Backend:** Node.js, Express.js (ES modules, `"type": "module"`)
- **Database:** MongoDB with Mongoose
- **Excluded:** No TypeScript, Next.js, Prisma, or Supabase.

---

## 2. Core Workflows

### 2.1 Feature Flag Registry CRUD
- **Create Flag:** Define a unique `key` (kebab-case identifier, e.g. `new-checkout-flow`), human-readable `name`, optional `description`, `tags`, and initial per-environment rules (defaulting to disabled, `0%` rollout, empty `allowList`).
- **List & Filter Flags:** Paginated or searchable registry supporting filtering by `key`/`name`, `tags`, `isArchived`, and environment status.
- **Inspect & Update Metadata:** Update `name`, `description`, `tags`, or `isArchived` status without altering rollout rules.
- **Delete / Archive Flag:** Soft-archive flags to preserve audit history, or permanently delete flags when appropriate (while retaining immutable audit logs).

### 2.2 Per-Environment Rollout Rules
Each feature flag maintains independent configuration for three environments:
- `development`
- `staging`
- `production`

For each environment, teams configure:
1. **`enabled` (Boolean):** Master kill-switch for the environment. When `false`, evaluation always returns `false` regardless of percentage or allow-list.
2. **`rolloutPercentage` (Number, `0–100`):** Percentage of users (who are not on the `allowList`) that receive the feature via deterministic bucketing.
3. **`allowList` (Array of Strings):** Explicit user IDs that always evaluate to `true` when the environment is `enabled`, bypassing `rolloutPercentage`.

### 2.3 Deterministic Flag Evaluation Simulator (`POST /api/flags/evaluate`)
Provides a live simulator to test how a flag evaluates for a given `flagKey`, `environment`, and `userId`:
1. Look up the `FeatureFlag` by `flagKey` (must exist and not be archived).
2. Read the rule for the target `environment` (`development` | `staging` | `production`).
3. **Kill-switch check:** If `enabled === false`, return `enabled: false` with reason `ENVIRONMENT_DISABLED`.
4. **Allow-list check:** If `userId` is present in `allowList`, return `enabled: true` with reason `ALLOW_LIST_MATCH`.
5. **Percentage check:**
   - If `rolloutPercentage === 0`, return `enabled: false` with reason `ROLLOUT_ZERO`.
   - If `rolloutPercentage === 100`, return `enabled: true` with reason `ROLLOUT_FULL`.
   - Otherwise, compute a deterministic hash bucket (`0–99`) from `${flagKey}:${environment}:${userId}` (e.g., SHA-256 / FNV-1a modulo 100). If `bucket < rolloutPercentage`, return `enabled: true` (`PERCENTAGE_ROLLOUT_INCLUDED`); else return `enabled: false` (`PERCENTAGE_ROLLOUT_EXCLUDED`).
6. Return `{ flagKey, environment, userId, enabled, reason, bucket }` so engineers can verify consistent bucketing across repeated calls.

### 2.4 Immutable Audit Log with Rollback
- **Append-Only History:** Every flag creation, metadata update, environment rule update, archive/unarchive, deletion, and rollback writes an immutable `FlagAuditLog` document.
- **Snapshot Capture:** Each log entry stores `previousState` and `newState` snapshots of the flag, along with `action`, `environment` (if environment-scoped), `actor`, `reason`, and `createdAt`.
- **Immutability Enforcement:** Mongoose middleware/hooks and API design forbid updating or deleting `FlagAuditLog` documents.
- **Rollback Workflow:**
  1. User selects a target `FlagAuditLog` entry (or target snapshot) for a flag.
  2. Backend validates that the target log belongs to the flag and contains a restorable state (`previousState` or `newState` depending on rollback mode).
  3. Backend updates the `FeatureFlag` document to the restored configuration (incrementing `version`).
  4. Backend appends a new `FlagAuditLog` entry with `action: "ROLLBACK"` referencing the source audit log ID, preserving a complete, tamper-evident timeline.

---

## 3. Mongoose Schemas

### 3.1 `FeatureFlag` (`server/src/models/FeatureFlag.js`)

| Field | Type | Constraints & Defaults | Notes |
| --- | --- | --- | --- |
| `key` | `String` | `required: true`, `unique: true`, `trim: true`, `lowercase: true`, `minlength: 2`, `maxlength: 64`, `match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/` | Immutable kebab-case flag key |
| `name` | `String` | `required: true`, `trim: true`, `minlength: 2`, `maxlength: 100` | Human-readable display name |
| `description` | `String` | `trim: true`, `maxlength: 500`, `default: ""` | Purpose and rollout notes |
| `tags` | `[String]` | `default: []`, items `trim: true`, `lowercase: true`, `maxlength: 32` | Categorization labels |
| `environments` | `Object` | Nested subdocument for `development`, `staging`, `production` | Required structure below |
| `environments.<env>.enabled` | `Boolean` | `required: true`, `default: false` | Master toggle per environment |
| `environments.<env>.rolloutPercentage` | `Number` | `required: true`, `default: 0`, `min: 0`, `max: 100`, integer/finite | Percentage `0–100` |
| `environments.<env>.allowList` | `[String]` | `default: []`, items `trim: true`, `minlength: 1`, `maxlength: 128` | Deduplicated user IDs |
| `isArchived` | `Boolean` | `default: false` | Soft-archive status |
| `version` | `Number` | `default: 1`, `min: 1` | Incremented on every mutation |
| `createdBy` | `String` | `trim: true`, `default: "system"` | Creator identifier |
| `updatedBy` | `String` | `trim: true`, `default: "system"` | Last modifier identifier |
| `createdAt` | `Date` | Mongoose `timestamps: true` | Auto-managed |
| `updatedAt` | `Date` | Mongoose `timestamps: true` | Auto-managed |

**Indexes on `FeatureFlag`:**
- `{ key: 1 }` — `unique: true` (primary lookup & evaluation key)
- `{ isArchived: 1, updatedAt: -1 }` — registry listing & default sort
- `{ tags: 1 }` — tag-based filtering

---

### 3.2 `FlagAuditLog` (`server/src/models/FlagAuditLog.js`)

| Field | Type | Constraints & Defaults | Notes |
| --- | --- | --- | --- |
| `flagId` | `ObjectId` | `ref: "FeatureFlag"`, `required: true` | Reference to flag |
| `flagKey` | `String` | `required: true`, `trim: true`, `lowercase: true` | Denormalized key for fast queries even if flag deleted |
| `action` | `String` | `required: true`, `enum: ["CREATE", "UPDATE_METADATA", "UPDATE_ENVIRONMENT", "ARCHIVE", "UNARCHIVE", "DELETE", "ROLLBACK"]` | Mutation type |
| `environment` | `String` | `enum: ["development", "staging", "production", null]`, `default: null` | Set when `action === "UPDATE_ENVIRONMENT"` |
| `actor` | `String` | `required: true`, `trim: true`, `default: "system"` | User or system performing change |
| `reason` | `String` | `trim: true`, `maxlength: 300`, `default: ""` | Optional change note |
| `previousState` | `Mixed` | `default: null` | Flag snapshot before change (`null` on `CREATE`) |
| `newState` | `Mixed` | `default: null` | Flag snapshot after change (`null` on `DELETE`) |
| `rollbackFromLogId` | `ObjectId` | `ref: "FlagAuditLog"`, `default: null` | Populated when `action === "ROLLBACK"` |
| `createdAt` | `Date` | `default: Date.now`, `immutable: true` | Append-only timestamp (`updatedAt` disabled) |

**Immutability Constraints:**
- Mongoose schema configured with `timestamps: { createdAt: true, updatedAt: false }`.
- `pre("updateOne")`, `pre("findOneAndUpdate")`, `pre("deleteOne")`, `pre("findOneAndDelete")` hooks reject modifications to enforce append-only behavior.

**Indexes on `FlagAuditLog`:**
- `{ flagId: 1, createdAt: -1 }` — per-flag audit timeline
- `{ flagKey: 1, createdAt: -1 }` — lookup by flag key
- `{ createdAt: -1 }` — global recent activity feed

---

## 4. REST API Endpoints & Response Envelope

### Standardized JSON Response Envelope
Every endpoint returns a consistent JSON structure:

```json
// Success
{
  "success": true,
  "data": { ... },
  "error": null
}

// Error
{
  "success": false,
  "data": null,
  "error": {
    "message": "Human-readable error description",
    "code": "ERROR_CODE",
    "details": null
  }
}
```

### Endpoints Table

| Method | Endpoint | Description | Request Body / Query | Success Status |
| --- | --- | --- | --- | --- |
| `GET` | `/api/health` | Service & MongoDB health check | — | `200 OK` |
| `GET` | `/api/flags` | List feature flags with filtering | Query: `search`, `tag`, `archived` (`true`/`false`), `page`, `limit` | `200 OK` |
| `POST` | `/api/flags` | Create a new feature flag + `CREATE` audit log | Body: `{ key, name, description?, tags?, environments?, actor? }` | `201 Created` |
| `GET` | `/api/flags/:key` | Get single feature flag by `key` | — | `200 OK` |
| `PATCH` | `/api/flags/:key` | Update flag metadata (`name`, `description`, `tags`, `isArchived`) + audit log | Body: `{ name?, description?, tags?, isArchived?, actor?, reason? }` | `200 OK` |
| `DELETE` | `/api/flags/:key` | Delete feature flag + `DELETE` audit log | Body/Query: `actor?`, `reason?` | `200 OK` |
| `PATCH` | `/api/flags/:key/environments/:env` | Update `enabled`, `rolloutPercentage`, `allowList` for `env` + audit log | Body: `{ enabled?, rolloutPercentage?, allowList?, actor?, reason? }` | `200 OK` |
| `POST` | `/api/flags/evaluate` | Deterministic evaluation simulator | Body: `{ flagKey, environment, userId }` | `200 OK` |
| `GET` | `/api/audit-logs` | List global audit logs (paginated) | Query: `flagKey?`, `action?`, `page`, `limit` | `200 OK` |
| `GET` | `/api/flags/:key/audit-logs` | Get immutable audit history for a specific flag | Query: `page`, `limit` | `200 OK` |
| `POST` | `/api/flags/:key/rollback` | Roll back flag to a previous audit log snapshot + `ROLLBACK` audit log | Body: `{ auditLogId, actor?, reason? }` | `200 OK` |

---

## 5. Repository Structure

```text
FlagForge/
├── .gitignore
├── PROJECT_PLAN.md
├── client/
│   ├── .env.example
│   └── src/
│       ├── api/
│       ├── components/
│       ├── hooks/
│       ├── pages/
│       └── utils/
└── server/
    ├── .env.example
    └── src/
        ├── config/
        ├── controllers/
        ├── middleware/
        ├── models/
        ├── routes/
        ├── services/
        └── tests/
```

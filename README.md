# FlagForge — Feature Flag & Progressive Rollout Manager

**FlagForge** is a full-stack MERN (MongoDB, Express.js, React.js, Node.js) feature flag and progressive rollout platform. It solves the practical engineering problem of decoupling **code deployment** from **feature release**: teams can ship dark code to production, target specific canary or internal user IDs via allowlists, gradually ramp traffic from `0%` to `100%` using deterministic SHA-256 user bucketing, simulate evaluations before enabling flags for real users, and roll back any misconfigured environment rule with a single click from an immutable audit trail.

---

## Features & Functionality

- **Feature Flag Registry CRUD:**
  - Create flags with validated lowercase kebab-case `key` slugs (`/^[a-z0-9-_]+$/`), human-readable `name`, `description`, `owner`, `tags`, and initial environment toggles.
  - Search by key, name, or tag; filter by environment (`development`, `staging`, `production`) and enabled status; and view live summary KPIs (`Total Flags`, `Active in Production`, `Gradual Rollouts`, `Audit Events`).
  - Soft-archive flags (`DELETE /api/flags/:id`) so historical audit records remain intact.
- **Per-Environment Progressive Rollouts:**
  - Independent rule configuration per environment (`development`, `staging`, `production`) via a slide-over rule drawer (`RuleDrawerModal`).
  - Master `enabled` kill-switch, `0–100%` rollout slider + numeric input, target `allowList` user ID chip input, and `actor` attribution.
- **Deterministic Hash-Based Evaluation Sandbox (`POST /api/flags/evaluate`):**
  - Uses Node's built-in `crypto.createHash('sha256')` on `${flag.key}:${environment}:${userId}` to deterministically assign every user a stable bucket (`0–99`).
  - Enforces strict evaluation precedence:
    1. `FLAG_ARCHIVED` (when `flag.archived === true`, `bucket: null`)
    2. `ALLOWLIST_MATCH` (when `userId` is in `envConfig.allowList`)
    3. `ENV_DISABLED` (when `!envConfig.enabled` or `rolloutPercentage === 0`)
    4. `PERCENTAGE_ROLLOUT_MATCH` (when `bucket < rolloutPercentage`)
    5. `OUTSIDE_ROLLOUT_BUCKET` (otherwise)
- **Immutable Audit Log with Rollback:**
  - Every `CREATED`, `RULE_UPDATED`, `ROLLED_BACK`, and `ARCHIVED` mutation writes an append-only `FlagAuditLog` document capturing `previousState` and `newState` snapshots.
  - One-click **Rollback to Prior State** (`POST /api/flags/:id/rollback/:auditId`) restores the previous environment rule and appends a new `ROLLED_BACK` audit entry.
  - Global **Audit Log** view with environment/action filters and expandable JSON state diffs.

---

## Technologies Used

### Frontend (`client/package.json`)
- **React:** `^18.3.1` (`react`, `react-dom`)
- **Build Tool:** `vite` `^6.0.5`, `@vitejs/plugin-react` `^4.3.4`
- **Styling:** `tailwindcss` `^4.0.0`, `@tailwindcss/vite` `^4.0.0`
- **HTTP Client:** `axios` `^1.7.9`
- **Icons:** `lucide-react` `^0.469.0`
- **Linting:** `eslint` `^10.17.0`, `@eslint/js` `^10.0.1`, `eslint-plugin-react-hooks` `^7.1.1`, `eslint-plugin-react-refresh` `^0.5.8`, `globals` `^17.15.0`

### Backend (`server/package.json`)
- **Runtime & Framework:** Node.js (ES Modules), `express` `^4.21.2`
- **Database & ODM:** MongoDB with `mongoose` `^8.9.5`
- **Middleware & Utilities:** `cors` `^2.8.5`, `dotenv` `^16.4.5`, `morgan` `^1.10.0`
- **Testing:** Built-in `node:test` and `node:assert/strict`

---

## Application Architecture

### Directory Structure

```text
FlagForge/
├── .gitignore
├── PROJECT_PLAN.md
├── README.md
├── client/
│   ├── .env.example
│   ├── eslint.config.js
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── api/
│       │   ├── auditsApi.js
│       │   ├── client.js
│       │   └── flagsApi.js
│       ├── components/
│       │   ├── CreateFlagModal.jsx
│       │   ├── Navbar.jsx
│       │   ├── RolloutBadge.jsx
│       │   ├── RuleDrawerModal.jsx
│       │   └── StatsBar.jsx
│       ├── hooks/
│       │   ├── useAudits.js
│       │   └── useFlags.js
│       ├── pages/
│       │   ├── AuditLogPage.jsx
│       │   ├── FlagsDashboardPage.jsx
│       │   └── SandboxPage.jsx
│       ├── App.jsx
│       ├── index.css
│       └── main.jsx
└── server/
    ├── .env.example
    ├── package.json
    └── src/
        ├── config/
        │   ├── db.js
        │   └── seed.js
        ├── controllers/
        │   ├── auditController.js
        │   └── flagController.js
        ├── middleware/
        │   ├── errorHandler.js
        │   └── validateRequest.js
        ├── models/
        │   ├── FeatureFlag.js
        │   └── FlagAuditLog.js
        ├── routes/
        │   ├── auditRoutes.js
        │   └── flagRoutes.js
        ├── services/
        │   └── flagEvaluator.js
        ├── tests/
        │   ├── flagEvaluator.test.js
        │   ├── flags.integration.test.js
        │   ├── health.test.js
        │   └── validateRequest.test.js
        ├── app.js
        └── server.js
```

### Request-Lifecycle Walkthrough

```text
React UI (Pages / Modals)
  └──▶ Custom Hooks (useFlags, useAudits)
        └──▶ Axios Instance (client/src/api/client.js)
              │  • Unwraps { success, data, error } envelopes
              │  • Converts backend errors into standard Error instances
              ▼
Express Router (/api/flags, /api/audits, /api/health)
  └──▶ Request Validation Middleware (validateRequest.js)
        │  • Validates ObjectIds, flag slugs, rolloutPercentage (0-100), environments
        ▼
Controllers & Deterministic Evaluator (flagController.js, auditController.js, flagEvaluator.js)
  │  • Performs flag CRUD, rule updates, rollbacks, and SHA-256 bucket evaluation
  │  • Writes append-only FlagAuditLog snapshots on every mutation
  ▼
Mongoose Models (FeatureFlag, FlagAuditLog) ──▶ MongoDB
  │
  ▼
Centralized Error Handler (errorHandler.js)
  • Formats AppError, ValidationError (400), CastError (400), and 11000 Duplicate Key (409)
```

---

## Setup & Installation Instructions

### 1. Clone the Repository

```bash
git clone <repository-url>
cd FlagForge
```

### 2. Configure Environment Variables

Copy the example environment files for both `server/` and `client/`:

```bash
# Backend
cp server/.env.example server/.env

# Frontend
cp client/.env.example client/.env
```

Default values:
- `server/.env`: `PORT=5000`, `MONGO_URI=mongodb://127.0.0.1:27017/flagforge`, `CLIENT_URL=http://localhost:5173`
- `client/.env`: `VITE_API_URL=http://localhost:5000/api`

### 3. Install Dependencies

```bash
cd server && npm install
cd ../client && npm install
```

### 4. Seed the Database (Idempotent & Safe)

Ensure MongoDB is running locally, then run:

```bash
cd server
npm run seed
```

`seed.js` uses `$setOnInsert` upserts to seed 5 realistic feature flags (`new-checkout-flow`, `ai-log-summarizer`, `dark-mode-v2`, `rate-limit-strict`, `beta-webhook-v3`) and their initial `CREATED` audit logs. It refuses to run when `NODE_ENV === 'production'` unless `FLAGFORGE_ALLOW_PRODUCTION_SEED=true` is explicitly set.

---

## Running the Application & Tests

### Start the Backend Server

```bash
cd server
npm run dev    # watch mode (or `npm start` for standard execution)
```

### Start the Frontend Dev Server

```bash
cd client
npm run dev
```

Open `http://localhost:5173` in your browser.

### Run Backend Tests, Frontend Linter, and Production Build

```bash
# Backend unit + MongoDB-backed integration tests (node --test)
cd server
npm test

# Frontend ESLint + Vite production build
cd ../client
npm run lint
npm run build
```

---

## Screenshots & Demo

![FlagForge Dashboard](./screenshots/01-dashboard.png)

![Per-Environment Rule Drawer & Audit History](./screenshots/02-rule-drawer.png)

![Deterministic Evaluation Sandbox](./screenshots/03-evaluation-sandbox.png)

![Server Test Suite & Client Build Passing](./screenshots/04-tests-passing.png)

---

## AI Development Experience (Code0 VS Code Extension)

Throughout the build of FlagForge, the **Code0 VS Code Extension** served as an interactive engineering partner—accelerating scaffolding, enforcing strict MERN stack boundaries (no TypeScript, Next.js, Prisma, or Supabase), and catching subtle state and query bugs early through iterative verification.

### Activity 1: Architecture Blueprint & Workspace Scaffolding
- **Goal:** Establish a clear, production-oriented project blueprint (`PROJECT_PLAN.md`), environment templates, `.gitignore`, and clean `client/` + `server/` directory skeletons before writing application code.
- **How Code0 Helped:** Generated `PROJECT_PLAN.md` with normalized `FeatureFlag` and `FlagAuditLog` schemas, evaluation precedence rules, and `{ success, data, error }` API response envelopes, alongside `.env.example` files and `.gitkeep` directories.
- **Independent Verification:** Reviewed the generated directory tree and `PROJECT_PLAN.md` against the strict MERN constraints to confirm zero TypeScript or unsupported framework dependencies were introduced.
- **Final Outcome:** A well-documented, clean workspace foundation that kept every subsequent backend and frontend module aligned.

### Activity 2: Backend Schemas & Centralized Error Middleware
- **Goal:** Implement `FeatureFlag` and `FlagAuditLog` Mongoose models, `connectDB()`, Express app wiring (`app.js` / `server.js`), and standardized error handling (`AppError`, `notFoundHandler`, `errorHandler`).
- **How Code0 Helped:** Authored `FeatureFlag.js` (with kebab-case slug regex, nested `development`/`staging`/`production` subdocuments, and `{ archived: 1, updatedAt: -1 }` index), `FlagAuditLog.js`, and `errorHandler.js` translating Mongoose `ValidationError`, `CastError`, and `11000` duplicate keys into consistent JSON error envelopes.
- **Independent Verification:** Ran `node --test` against `health.test.js` on an ephemeral HTTP port to verify `GET /api/health` (`200`) and `404` error envelope formatting.
- **Final Outcome:** A clean, testable Express + Mongoose backend foundation with zero `app.listen` side effects during test imports.

### Activity 3: Deterministic SHA-256 Evaluator, Validation & Seed Safeguards
- **Goal:** Build `flagEvaluator.js`, request validation middleware (`validateRequest.js`), flag/audit controllers, and an idempotent database seed script (`seed.js`).
- **How Code0 Helped:** Implemented `evaluateFlagForUser` using `crypto.createHash('sha256')` on `${flag.key}:${environment}:${userId}` with strict precedence (`FLAG_ARCHIVED` → `ALLOWLIST_MATCH` → `ENV_DISABLED` → `PERCENTAGE_ROLLOUT_MATCH` → `OUTSIDE_ROLLOUT_BUCKET`), plus `$setOnInsert` seeding with a `NODE_ENV === 'production'` guard.
- **Independent Verification:** Tested `flagEvaluator.js` unit assertions, ran `npm run seed` twice against local MongoDB to confirm idempotency (`5` inserted on first run, `0` on second), and verified live evaluation in the browser Sandbox.
- **Final Outcome:** Predictable, repeatable flag evaluation and safe database initialization.

### Activity 4: Full-Stack Audit & MongoDB-Backed Integration Test Suite
- **Goal:** Audit both `server/src/` and `client/src/` for subtle state, query, or lint issues and expand `server/src/tests/` with full MongoDB-backed API integration tests.
- **How Code0 Helped:** Identified and fixed a `$or` query-merging bug in `listFlags` (switching to `$and` when combining `search` and `enabled`), decoupled `RuleDrawerModal` tab switching from redundant API re-fetches, resolved `react-hooks/set-state-in-effect` ESLint errors in `useAudits.js`, `RuleDrawerModal.jsx`, and `SandboxPage.jsx`, and authored `flags.integration.test.js`.
- **Independent Verification:** Executed `npm test` in `server/` (`10/10` tests passing across `4` suites) and `npm run lint` + `npm run build` in `client/` (`0` ESLint errors/warnings, Vite production build succeeding in `2.83s`).
- **Final Outcome:** A verified, lint-clean, end-to-end tested MERN application ready for review.

---

## Known Limitations & Future Improvements

- **No Authentication / RBAC Layer:** Mutations currently accept an editable `actor` string without JWT/session authentication or role-based access control (e.g., restricting production rollbacks to release managers).
- **Single-Node MongoDB Evaluation vs. Edge-Cached SDKs:** Flag evaluations currently query MongoDB directly via `POST /api/flags/evaluate`; high-throughput production SDKs would benefit from Redis/in-memory caching, ETags, or SSE/WebSocket streaming updates.
- **No Scheduled Time-Based Rollout Automation:** Rollout percentages are updated manually rather than via scheduled cron/ring progressions (e.g., automatically ramping `10% -> 50% -> 100%` over 24 hours with health-check gates).

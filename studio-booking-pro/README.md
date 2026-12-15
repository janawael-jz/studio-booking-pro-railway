# Studio & Court Booking System

A full-stack web app for booking dance studios, music rooms and sports courts by the hour.
**React** (Vite) · **Node.js / Express** · **MongoDB** (Mongoose) · **Socket.IO** · deployed on **Render + MongoDB Atlas**.

## Live deployment (fill in after deploying)
| | |
|---|---|
| Live URL (HTTPS) | `https://YOUR-APP.onrender.com` |
| API docs (Swagger) | `https://YOUR-APP.onrender.com/api/docs` |
| Health check | `https://YOUR-APP.onrender.com/api/health` |
| Repository | `https://github.com/YOUR-TEAM/studio-booking` (instructor added as collaborator) |

## Test credentials (created automatically by the seed script)
| Role | Email | Password | Can do |
|---|---|---|---|
| **Admin** | admin@studio.com | `Admin@123` | Everything: users and roles, studios (create/edit/delete), categories, all bookings, dashboard |
| **Staff** | staff@studio.com | `Staff@123` | Dashboard, all bookings (filter/cancel/export), create/edit studios, upload images |
| **User** | user@studio.com | `User@123` | Browse, book, cancel own bookings, reviews, notifications |

## Features
- **Auth:** register/login, bcrypt-hashed passwords, JWT access token (15 min) + **rotating refresh token** in an HTTP-only cookie, with reuse detection.
- **RBAC with 3 roles**, enforced by backend middleware (`authenticate`, `requireRole`) and mirrored by protected routes in React.
- **Booking engine:** hourly slots, past-time checks, double booking prevented by a **unique index in MongoDB** (safe even when two people click at the same moment).
- **Advanced workflows (beyond CRUD):**
  1. **Real-time notifications and live slot updates** over WebSockets (Socket.IO).
  2. **Background job** (node-cron, every 5 min): reminder notifications + emails for bookings in the next 24 h.
  3. **Cloud file upload:** studio images to Cloudinary (falls back to local disk if not configured).
  4. Bonus: CSV report export (formula-injection safe).
- **Dashboard:** KPIs, bookings per day, revenue by studio, bookings by category, busiest hours (MongoDB aggregation pipelines + Recharts).
- **Server-side pagination, sorting and multi-criteria filtering** on studios, bookings, users, reviews, notifications.
- **Database:** 8 collections, one-to-many and many-to-many relations, migrations, seed script, indexes.
- **Security:** Helmet (CSP), strict CORS allow-list, rate limiting (global + stricter on auth), NoSQL-injection and XSS sanitisation, Zod validation on every input, secrets only in environment variables, magic-byte check on uploads.
- **Quality:** 39 automated tests, ESLint-free plain JS, OpenAPI docs, CI/CD pipeline.

## Architecture
```mermaid
flowchart LR
    U[Browser: React SPA] -- HTTPS REST /api/v1 --> API[Express API]
    U -- WebSocket --> WS[Socket.IO]
    subgraph Render Web Service
      API --- WS
      API --- CRON[node-cron reminders]
      API -- serves --> STATIC[Built React files]
    end
    API --> DB[(MongoDB Atlas)]
    API -- images --> CL[(Cloudinary)]
    CRON -- email --> SMTP[(SMTP, optional)]
    GH[GitHub Actions: test, then deploy hook] --> API
```

## Database design (8 collections)
```mermaid
erDiagram
    USER ||--o{ BOOKING : makes
    STUDIO ||--o{ BOOKING : "is booked in"
    CATEGORY ||--o{ STUDIO : groups
    STUDIO }o--o{ AMENITY : "offers (many-to-many)"
    STUDIO }o--o{ USER : "managed by staff (many-to-many)"
    USER ||--o{ REVIEW : writes
    STUDIO ||--o{ REVIEW : receives
    USER ||--o{ NOTIFICATION : receives
    USER ||--o{ REFRESHTOKEN : owns
    BOOKING ||--o{ NOTIFICATION : triggers
```
Key indexes: `Booking.slotKey` (unique, prevents double booking), `Booking {studio,date,status}`, `Booking {user,date}`, `Review {user,studio}` (unique), `Notification {user,read,createdAt}`, `RefreshToken.expiresAt` (TTL), `User.email` (unique).

## Run locally (development)
Requires Node 18+ and a MongoDB (local install or a free Atlas cluster).
```bash
cp .env.example .env          # set MONGO_URI and JWT_ACCESS_SECRET
npm install
npm --prefix client install
npm run dev                   # API on :3000, React on http://localhost:5173
```
The database is migrated and seeded automatically on first start. Reset demo data with `npm run seed`.

## Tests
```bash
npm test                      # uses an in-memory MongoDB by default
MONGO_URI_TEST=mongodb://127.0.0.1:27017 npm test   # or your own MongoDB
```
39 tests: authentication and token rotation, RBAC, booking rules and race conditions, pagination/filters, uploads, reviews, notifications, dashboard stats, reminder job, seed, XSS/NoSQL-injection protection.

## Deploy online (step by step)
1. **MongoDB Atlas:** create a free M0 cluster → Database Access: add a user → Network Access: allow `0.0.0.0/0` → Connect → copy the connection string (`mongodb+srv://...`).
2. **GitHub:** push this project to a repository on branch `main`.
3. **Render:** New → Blueprint → select the repo (it reads `render.yaml`). When asked, paste `MONGO_URI`. After the first deploy, open the service → Settings → copy the **Deploy Hook URL**.
4. **CI/CD secrets** (GitHub repo → Settings → Secrets → Actions): `RENDER_DEPLOY_HOOK_URL` and `LIVE_URL` (your `https://...onrender.com`).
5. Every push to `main` now runs the tests, builds, deploys, and checks `/api/health`.
6. Put the real URL in this README. Free-plan note: the service sleeps after inactivity, so open it once before a demo (first load can take ~30 s).

Optional: set `CLOUDINARY_URL` (image hosting) and `SMTP_*` (real emails).

## Deploy on Railway

This repository is configured as **one Railway service**: Railway builds the React/Vite frontend, then the Express server serves both the frontend and `/api` from the same public domain.

1. Push the contents of this project folder (the folder containing `package.json` and `railway.json`) to GitHub.
2. In Railway, choose **New Project → Deploy from GitHub Repo** and select that repository. Railway detects `railway.json` automatically.
3. Open the service's **Variables** tab and add:
   - `NODE_ENV` = `production`
   - `MONGO_URI` = your MongoDB Atlas connection string (the full `mongodb+srv://...` URI)
   - `JWT_ACCESS_SECRET` = a long random secret (at least 32 random characters)
   - `TZ` = `Africa/Cairo`
   - `SEED_ON_START` = `true` for the first demo deployment (creates the demo users/studios if the database is empty). After confirming the demo data exists, you can set it to `false`.
4. In **Settings → Networking**, click **Generate Domain**. Wait until Railway finishes provisioning the domain.
5. Open `https://YOUR-RAILWAY-DOMAIN/api/health`. A healthy deployment returns JSON with `status: "ok"` and `db: "connected"`. Open the root domain to use the website. API docs are at `/api/docs`.
6. For later updates, push commits to the connected GitHub branch; Railway will redeploy automatically.

**Important:** Do not set a separate frontend URL or a second frontend service for this setup. The frontend and backend share the same Railway domain, and the frontend calls the API using relative `/api/v1/...` URLs. Railway supplies `PORT` automatically; the server already listens on it, so do not hardcode a port in Railway Variables.

If the health endpoint reports a database error, check that Atlas Network Access allows Railway connections (for a student/demo deployment, `0.0.0.0/0` is the simplest option) and that `MONGO_URI` has the correct database username/password with reserved characters URL-encoded. Never commit your real `.env` file or paste secrets into GitHub.

## Project structure
```
server/src/   app.js · index.js · models/ · routes/ · middleware/ · services/ · migrations/ · seed.js · openapi.js
server/tests/ auth · rbac · bookings · studios (+ helpers, setup)
client/src/   pages/ · components/ · AuthContext · SocketContext · api.js
docs/         SRS · wireframes · requirements checklist
.github/workflows/ci.yml   render.yaml
```

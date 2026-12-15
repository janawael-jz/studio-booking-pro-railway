# Requirements checklist (course specification -> where it is implemented)

| Requirement | Implementation |
|---|---|
| Component-based modern framework, reusable components, state management, client routing with protected route guards | React + Vite; `client/src/components`, `AuthContext`, `SocketContext`; `ProtectedRoute` with roles |
| Responsive (1440/768/375) and accessible (WCAG AA) | `styles.css` media queries; labels, `aria-*`, focus styles, skip link, live regions, table captions |
| Dashboard with charts, server-side pagination, multi-criteria filters, real-time form validation | `Dashboard.jsx` (Recharts); `ManageBookings.jsx`; `Login/Register/ManageStudios` validate as you type |
| REST API, proper status codes, versioning `/api/v1`, centralized error handling | `app.js`, `routes/*`, `middleware/error.js` |
| Salted hashing, JWT with refresh rotation or secure cookies, 3 roles, backend middleware | `bcryptjs`, `services/tokens.js`, `middleware/auth.js` (admin/staff/user) |
| 3+ non-trivial workflows | WebSockets (`services/socket.js`), cron reminders + email (`services/reminders.js`), image upload (`services/storage.js`), CSV export |
| 6-8 collections with 1-N and N-N relations | 8 models in `server/src/models` (Studio-Amenity and Studio-Manager are N-N) |
| FK-style refs, schema validation, migrations, seeds, indexes | Mongoose schemas, `migrations/`, `seed.js`, indexes in each model |
| OWASP: injection, XSS, CORS, env secrets, rate limiting | `express-mongo-sanitize`, `xss`, Zod, Helmet, CORS allow-list, `express-rate-limit`, `.env` ignored by Git |
| 15+ automated tests | 39 Jest/Supertest tests in `server/tests` |
| Git hygiene (commits, branches, PRs, balanced team) | **You must do this**: make real commits and pull requests as a team |
| Live HTTPS, managed cloud DB, CI/CD on push to main, `/api/health`, README with URLs/diagram/credentials | `render.yaml`, Atlas, `.github/workflows/ci.yml`, `/api/health`, this README |
| M1 documents: SRS, ERD, OpenAPI, wireframes | `docs/SRS.md`, README ERD, `/api/docs` (OpenAPI), `docs/WIREFRAMES.md` |
| Final technical report (PDF) and oral defense | **You must write/present**: use these docs as the base |

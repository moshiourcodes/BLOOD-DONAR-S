# BloodBondu — Backend

Backend API for a blood donation management system. Built with Node.js, Express,
TypeScript, Prisma ORM, JWT authentication and Zod validation.

> **Current state: architecture scaffolding only.**
> No business logic, database models, or seed data have been implemented yet.
> Database models are intentionally on hold pending approval.

## Getting started

```bash
npm install
cp .env.example .env   # then fill in your own local values
npm run dev            # nodemon + tsx, watches src/
```

### Available scripts

| Script | Command | Purpose |
| --- | --- | --- |
| `npm run dev` | `nodemon --watch src --ext ts,json --exec tsx src/server.ts` | Development server with hot reload |
| `npm run build` | `tsc` | Compile TypeScript into `dist/` |
| `npm start` | `node dist/server.js` | Run the compiled production server |
| `npm run type-check` | `tsc --noEmit` | Type-check without emitting files |

## Project structure

```
src/
├── modules/
│   ├── auth/         Authentication and session lifecycle
│   ├── donor/        Donor-only profile and donor search operations
│   ├── admin/        Admin-only user management and global oversight
│   ├── volunteer/    Volunteer-only donation viewing and status updates
│   ├── donation/     Shared donation request business logic
│   ├── funding/      Funding records and totals
│   ├── chatbot/      Conversational assistant endpoints
│   └── dashboard/    Role-specific dashboards and aggregate statistics
├── middlewares/      Auth guards, role guards, validation, error handling
├── config/           Environment and application configuration
├── routes/           Central route aggregator that mounts module routers
├── constants/        Roles, statuses, enums and other fixed values
├── utils/            Reusable helper functions
├── types/            Shared TypeScript types and interfaces
├── app.ts            Express app assembly (global middleware + routes)
└── server.ts         HTTP server bootstrap / listen
prisma/
├── schema.prisma     Prisma schema (placeholder — no models yet)
└── seed.ts           Seed script (placeholder — no data yet)
```

Every module follows the same four-file layout:

| File | Responsibility |
| --- | --- |
| `*.route.ts` | Declares endpoints, attaches auth/role/validation middleware |
| `*.controller.ts` | Translates HTTP requests/responses to service calls |
| `*.service.ts` | Contains the module's business logic |
| `*.model.ts` | Data access / schema-specific types for the module |

## Purpose of each module

- **auth** — Registration, login, JWT issuance/verification, and the
  authenticated-user context. This is the only module that mints tokens.
- **donor** — Donor-specific operations: managing a personal profile and
  searching for blood donors. Donor-owned donation requests use the shared
  donation module rather than duplicating logic here.
- **admin** — Admin-only operations: viewing all users, blocking/unblocking,
  changing roles, and global management/deletion of donation requests.
- **volunteer** — Volunteer-only operations: viewing and filtering donation
  requests and updating their status. Volunteers cannot manage users, change
  roles, or edit/delete request details.
- **donation** — The single shared implementation of donation request logic
  used by donor, admin, and volunteer flows. Keeping it shared avoids
  conflicting copies of the same rules.
- **funding** — Funding records and the totals shown to admins/dashboards.
- **chatbot** — Chat assistant endpoints, isolated so an external provider can
  be swapped without affecting core modules.
- **dashboard** — Aggregates data for the role-specific dashboards (donor,
  admin, volunteer) without exposing data across roles.

## Design rules

1. One shared `User` model with a `role` field (`DONOR` / `ADMIN` / `VOLUNTEER`).
2. One shared `DonationRequest` implementation; module layers only select and
   authorize which operations are exposed.
3. Donor, admin, and volunteer operations stay in separate modules.
4. Role-based authorization is enforced on the backend, not only in the client.
5. Private routes are protected with JWT authentication.
6. Blocked users cannot create donation requests.
7. All incoming requests are validated (Zod).
8. Errors are handled centrally in one error-handling middleware.
9. Secrets come from environment variables only — `.env` is git-ignored.
10. Code stays small, typed, and reusable.

## Next steps (awaiting approval)

- Confirm the database provider (MongoDB vs PostgreSQL) before writing models.
- Implement the Prisma schema and seed configuration.
- Add JWT auth, RBAC middleware, Zod validation, and centralized error handling.
- Wire module routers into `src/routes/index.ts` and `src/app.ts`.
- Implement module business logic one module at a time.

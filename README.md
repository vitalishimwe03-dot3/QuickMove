# Quick Move Rwanda

A curated, Rwanda-first marketplace for houses, apartments, land, commercial property, vehicles, electronics and furniture. Staff publish listings; the public browses and filters them; interest becomes **inquiries** the team follows up by phone, email or WhatsApp. There is no checkout — the platform is a discovery + lead-generation engine for a Rwandan advertising business.

## Monorepo layout

| Path                         | What it is                                                                          |
| ---------------------------- | ----------------------------------------------------------------------------------- |
| `apps/web`                   | React + Vite + Tailwind storefront and admin console (EN/RW i18n, dark mode)        |
| `apps/backend`               | Express + Prisma (MongoDB Atlas) REST API, JWT auth, RBAC, uploads, mailer          |
| `apps/mobile`                | Expo (React Native) browse/detail shell wired to the shared API client              |
| `apps/desktop`               | Tauri shell that embeds the built web app (`frontendDist: ../web/dist`)             |
| `packages/shared-types`      | DTOs, enums, permissions                                                            |
| `packages/shared-validation` | Zod schemas shared by API + forms                                                   |
| `packages/shared-utils`      | Formatting, slugs, pagination helpers                                               |
| `packages/business-logic`    | Status-transition rules, attribute validation, email templates                      |
| `packages/api-client`        | Typed fetch client (access token + http-only refresh cookie, single-flight refresh) |
| `packages/design-tokens`     | Brand colours/fonts                                                                 |

## Quick start

Prerequisites: Node ≥ 20 and a MongoDB Atlas cluster.

```bash
npm install
cp .env.example .env        # set the Atlas DATABASE_URL + JWT secrets (>=16 chars)
npm run db:push             # MongoDB uses db push; Prisma Migrate is not supported
npm run db:seed             # roles, categories, Rwandan locations, settings, demo listings, admin
npm run dev                 # backend :4000 + web :5173 (web proxies /api → :4000)
```

In Atlas, allow the backend's network address and use a database user with read/write access. Keep the connection string in `.env`; URL-encode special characters in its username or password.

Open http://localhost:5173 — API docs at http://localhost:4000/api/docs (Swagger UI).

Seed account credentials are read from `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_SUPER_ADMIN_EMAIL` and `SEED_SUPER_ADMIN_PASSWORD` in `.env`.

Admin console: http://localhost:5173/admin (dashboard, products, categories, customers, inquiries, advertisements, settings, audit logs).

## Scripts

```bash
npm run typecheck   # all workspaces
npm run build       # web (vite) + backend (esbuild bundle)
npm test            # vitest per workspace (backend health, web contact helpers + ProductCard)
npm run dev:web / dev:backend
npm run db:push / db:seed / db:studio
```

## Features

**Storefront:** home hero + search, featured-ad rails, category tiles, recently-added grid, “Continue browsing” (recently viewed), browse with URL-synced + locally-persisted filters (search, category, province/district, price range, featured-only, 5 sorts), product detail with gallery + specs + similar listings, contact page, EN/RW toggle, light/dark/system theme.

**Conversion innovations:** WhatsApp click-to-chat (`wa.me`) and `tel:` deep links with Rwandan number normalisation (`0788…` / `788…` / `+250…`), pre-filled “I'm interested in …” messages carrying the listing URL, native share sheet with clipboard fallback, view counting, favorites (server-synced for signed-in users).

**Admin:** dashboard stats + inquiries-per-day and products-by-category charts + recent activity, full listing CRUD (dynamic attributes, image URLs or upload), publish/feature lifecycle, category management with attribute definitions, inquiry triage (reply by email, mark contacted/closed, retry failed mail), paid advertisement slots (approve/pause/reject), customer role/status management, Super Admin role-permission controls, site settings (company/contact/social/homepage), audit log.

**API highlights:** `GET /products/:slug/related` ranks similar ACTIVE listings (same category, same district, nearest price band, views, featured boost). Auth uses short-lived access JWTs (15m) + rotating http-only refresh cookies (30d) with reuse revocation. Rate limits on auth/inquiry/upload/API. Helmet + strict CORS. Images via local `/uploads` or Cloudinary; public inquiry notifications use Formspree, while admin replies and password-reset mail use Resend/SMTP.

## Configuration

See `.env.example`. Company name, contact details, socials and homepage copy are **settings-driven** (Admin → Settings) and rendered live in the header/footer — edit them there rather than in code.

## Mobile & desktop

- Mobile: `npm run start -w @qmr/mobile` (Expo). Set the API base URL in `apps/mobile/App.tsx` to your LAN IP for a physical device (`10.0.2.2` is the Android emulator host for `localhost:4000`).
- Desktop: requires the Rust toolchain. `npm run dev -w @qmr/desktop` runs Tauri against the Vite dev server; `npm run build -w @qmr/desktop` bundles the production web build. Add app icons under `apps/desktop/src-tauri/icons/` before release builds.

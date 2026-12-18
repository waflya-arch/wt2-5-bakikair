# WT2 Assignment 2 — StagePass Event Ticketing (Express 5 MVC · Variant 5)

- **Student:** Arguan Bakikair
- **Student ID:** 250648
- **Course:** Web Technologies 2 (Back End) — WT (B) 1208
- **Variant:** 5 — Event Ticketing

## Overview

StagePass is a server-rendered **Express 5 + EJS** web application organized with a strict layered **MVC + Service + Repository** architecture. It manages the Variant 5 main resource (**Event**: `title`, `category`, `startsAt`, `city`, `venue`, `price`, `capacity`) with full CRUD, search, category filtering, multi-field sorting, pagination, read-only JSON endpoints, custom middleware, and domain business rules. The pure Assignment 1 ticket price calculator (`lib/calculator.js`) and its tests remain intact as an integrated feature.

## Prerequisites & Installation

- **Node.js:** v24.x LTS
- **Runtime dependencies:** `express` (5.x), `ejs`
- **Dev dependencies:** `supertest` (used for automated HTTP endpoint tests with `node:test`)

```bash
git clone https://github.com/waflya-arch/wt2-5-bakikair.git
cd wt2-5-bakikair
npm install
npm test
npm start
```

For development with automatic reload on file save:

```bash
npm run dev
```

Open `http://localhost:3000` in your browser.

## Environment Variables

Copy `.env.example` to `.env` if you want to override the default port:

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3000` | TCP port on which the Express HTTP server listens |

## Architecture & Layers

- **`app.js` / `server.js`:** `app.js` configures Express, view engine, middleware chain (`parsers & static -> logger -> routes -> notFound -> errorHandler`), and exports the app; `server.js` only imports `app` and calls `app.listen()`.
- **`routes/`:** `pages.routes.js`, `events.routes.js`, `calculator.routes.js`, `api.routes.js` — route definitions and middleware composition only.
- **`middlewares/`:** custom `logger.js`, reusable `validate.js` (`validate(schema)`), `load-event.js` (`loadEvent`), `not-found.js`, and 4-parameter `error-handler.js`.
- **`controllers/`:** `pages.controller.js`, `events.controller.js`, `calculator.controller.js` — handle `req`/`res` and delegate to services; shared between HTML views and JSON endpoints.
- **`services/`:** `events.service.js`, `calculator.service.js` — domain rules, filtering, sorting, and pagination without HTTP `req`/`res` or status codes.
- **`models/`:** `events.repository.js` — non-blocking `fs/promises` JSON persistence (`data/events.json`) with an in-memory write queue.
- **`lib/`:** unchanged `calculator.js` from A1, `validate.js`, `storage.js`, and domain error classes (`errors.js`).
- **`views/`:** EJS templates with shared `partials/header.ejs` and `partials/footer.ejs` (escaping all user data with `<%= %>`).

## Pages (Server-Rendered EJS)

| Method | Path | Purpose | Success | Errors |
| --- | --- | --- | --- | --- |
| `GET` | `/` | Home page with domain summary and upcoming events | `200` | — |
| `GET` | `/events` | Paginated events list with `?q=`, `?category=`, `?sort=`, `?order=`, `?page=`, `?limit=` | `200` | `400` on invalid query values |
| `GET` | `/events/new` | Empty event creation form | `200` | — |
| `POST` | `/events` | Validate and create event (PRG) | `303` -> `/events/:id?msg=created` | `400` validation errors, `409` venue slot conflict (re-renders form with kept values) |
| `GET` | `/events/:id` | Event details page | `200` | `404` error page |
| `GET` | `/events/:id/edit` | Prefilled edit form | `200` | `404` error page |
| `POST` | `/events/:id` | Validate and update event (PRG) | `303` -> `/events/:id?msg=updated` | `400` / `409` re-renders form, `404` error page |
| `POST` | `/events/:id/delete` | Delete event after browser `confirm()` | `303` -> `/events?msg=deleted` | `404` error page |
| `GET` / `POST` | `/calculator` | A1 ticket price calculator + recent history | `200` | `400` form with validation errors |
| `GET` | `/about` | Student, variant, domain, and architecture info | `200` | — |

## JSON & Export Endpoints

| Method | Path | Input | Success | Error Responses |
| --- | --- | --- | --- | --- |
| `GET` | `/api/events` | Optional `?q=`, `?category=`, `?sort=`, `?order=`, `?page=`, `?limit=` | `200` JSON array (`X-Total-Count` header) | `400` JSON `ValidationError` |
| `GET` | `/api/events/:id` | `:id` UUID | `200` JSON event object | `404` JSON `{ "error": "NotFound", "message": "..." }` |
| `GET` | `/api/calculate` | `?basePrice=&quantity=&buyerType=&daysBefore=` | `200` JSON calculation object | `400` JSON `ValidationError` |
| `GET` | `/api/history` | Optional `?limit=` (`1–100`, default `20`) | `200` JSON array | `400` JSON `ValidationError` |
| `DELETE` | `/api/history` | — | `204` empty body | — |
| `GET` | `/api/history.csv` | — | `200` `text/csv` download | — |

## Business Rule (Service Layer)

Implemented in `services/events.service.js`:

1. **Venue Double-Booking Prevention (`409 Conflict`):** Before creating or updating an event, `ensureVenueSlotAvailable()` checks whether another event already exists with the same normalized `city`, `venue`, and `startsAt` timestamp. If a conflict is detected, the service throws a `ConflictError`, which `error-handler.js` translates to HTTP `409 Conflict` and renders clearly on the form while keeping the user's input.
2. **Future Schedule Enforcement (`400 Bad Request`):** Every event's `startsAt` timestamp must be strictly in the future, verified both in the reusable `validate(EVENT_SCHEMA)` middleware and in `events.service.js`.

## Decisions

1. **Clean separation via domain error classes:** Services throw semantic errors (`ValidationError`, `NotFoundError`, `ConflictError`) instead of referencing HTTP status codes or `req`/`res`, while `middlewares/error-handler.js` maps them to HTTP `400`/`404`/`409`/`500` and picks HTML or JSON automatically.
2. **Single reusable schema for create and update:** `EVENT_SCHEMA` in `services/events.service.js` is passed into `validate(EVENT_SCHEMA)` on both `POST /events` and `POST /events/:id`, avoiding duplicated validation logic and keeping client HTML attributes aligned with server constraints.
3. **Express 5 native async error forwarding:** Async controllers and `loadEvent` do not wrap logic in boilerplate `try/catch` blocks; rejected promises propagate directly to the 4-parameter `errorHandler`.
4. **Post/Redirect/Get (PRG) with HTTP 303:** Every mutating form submission (`create`, `update`, `delete`) responds with `303 See Other` and a whitelisted `?msg=` query flag, preventing accidental duplicate submissions on browser refresh.
5. **Strict EJS output escaping:** All user-controlled fields use `<%= %>` so injected HTML/scripts render as literal text; `<%- %>` is restricted exclusively to `header` and `footer` partial includes.

## Screenshots

### 1. Events List with Search, Sort & Pagination (`GET /events?q=astana&sort=price&order=desc`)
![Events List with Filters](screenshots/a2-list-filters.png)

### 2. Create Form with Server-Side 400 Validation Errors & Kept Values (`POST /events`)
![Form with Validation Errors](screenshots/a2-form-errors.png)

### 3. Event Details Page (`GET /events/:id`)
![Event Details](screenshots/a2-details.png)

### 4. 404 Not Found Page (`GET /events/non-existent-id`)
![404 Not Found](screenshots/a2-404.png)

### 5. XSS Escaping Verification (`<script>alert(1)</script>` rendered safely as text)
![XSS Escaping Test](screenshots/a2-xss-test.png)

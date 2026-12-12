# WT2 Assignment 1 — Event Ticketing Price Calculator (Variant 5)

- **Student:** Arguan Bakikair
- **Student ID:** 250648
- **Course:** Web Technologies 2 (Back End) — WT (B) 1208
- **Variant:** 5 — Event Ticketing

## Overview

A plain Node.js (`node:http`) web service with zero runtime dependencies that validates event ticket reservations, calculates sequential discounts (`student`, `senior`, `early bird`, `group 10+`) and a `5%` box-office service fee, persists history asynchronously in `data/history.json`, and serves both a responsive HTML UI and JSON/CSV API endpoints.

## Prerequisites & Installation

- **Node.js:** v24.x LTS
- **Install & verify:**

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
| `PORT` | `3000` | TCP port on which the HTTP server listens |

## Endpoints

| Method | Path | Input | Success | Error Responses |
| --- | --- | --- | --- | --- |
| `GET` | `/` | — | `200` `text/html` calculator form | `405` if wrong method |
| `GET` | `/style.css` | — | `200` `text/css` stylesheet | `405` if wrong method |
| `POST` | `/calculate` | Form body (`basePrice`, `quantity`, `buyerType`, `daysBefore`) | `200` `text/html` result + last 10 records | `400` HTML with errors & kept values; `413` if body > 10 KB |
| `GET` | `/api/calculate` | Query string (`?basePrice=...&quantity=...&buyerType=...&daysBefore=...`) | `200` `application/json` calculation object | `400` JSON `ValidationError` with field details |
| `GET` | `/api/history` | Optional `?limit=` (`1–100`, default `20`) | `200` `application/json` array (newest first) | `400` JSON `ValidationError` for invalid `limit` |
| `DELETE` | `/api/history` | — | `204` empty body | `405` if wrong method |
| `GET` | `/api/history.csv` | — | `200` `text/csv` downloadable file *(Bonus)* | `405` if wrong method |
| `GET` | `/about` | — | `200` `text/html` student & variant details | `405` if wrong method |

## Decisions

1. **Sequential discount stacking and final-only rounding:** Discounts (`student -20%`, `senior -30%`, `early bird -15%`, `group 10+ -10%`) are multiplied sequentially before adding the `5%` service fee so combined promotions behave realistically and can never exceed `100%`; intermediate values remain unrounded and are rounded to two decimals only in the returned output.
2. **Pure calculator module:** `lib/calculator.js` performs zero file, console, or HTTP I/O, enabling fast unit testing of typical and boundary cases with `node:test`.
3. **Centralized `Map` routing table:** `server.js` maps `"METHOD /path"` keys to async handlers so `404 Not Found` and `405 Method Not Allowed` (with the `Allow` header) are resolved cleanly in one place.
4. **Non-blocking persistence with a write queue:** `lib/storage.js` uses `node:fs/promises` and chains mutations through an in-memory Promise queue so concurrent requests neither block the Node.js event loop nor overwrite each other's history entries.

## Screenshots

### 1. Calculator Form (`GET /`)
![Calculator Form](screenshots/form.png)

### 2. Calculation Result & Recent History (`POST /calculate`)
![Calculation Result](screenshots/result.png)

### 3. Server-Side 400 Validation Error (`POST /calculate`)
![400 Validation Error](screenshots/error-400.png)

### 4. JSON API Test in Postman (`GET /api/calculate`)
![Postman API](screenshots/postman-api.png)
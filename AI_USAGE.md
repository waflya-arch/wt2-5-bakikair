# AI Usage Disclosure

## Assignment 1

### Tools Used
- **Google Gemini (Antigravity IDE Assistant)**

### How AI Was Used
1. **Conceptual Tutoring:** Used as an interactive tutor to learn Node.js `http.createServer`, streamed request body parsing, `fs/promises` non-blocking I/O, Promise write queues, and unit testing with `node:test`.
2. **Frontend Layout & Styling:** Assisted in structuring the responsive minimalist HTML/CSS stylesheet (`public/index.html`, `public/style.css`) matching the Variant 5 Event Ticketing inputs.
3. **Documentation Structure:** Assisted with formatting the endpoint table in `README.md`.

### What I Verified and Changed Myself
- Typed, tested, and debugged the modules in VS Code, including diagnosing and fixing variable naming errors caught by `npm test` (`tests/calculator.test.js`).
- Manually tested all HTTP routes, status codes (`200`, `204`, `400`, `404`, `405`, `413`), JSON/CSV responses, and personal footer/seed elements locally in the browser and Postman.

---

## Assignment 2

### Tools Used
- **Google Gemini (Antigravity IDE Assistant)**

### How AI Was Used
1. **Express 5 MVC Scaffolding:** Assisted with migrating the A1 Node.js server into Express 5 + EJS with separated `routes/`, `middlewares/`, `controllers/`, `services/`, `models/`, and `views/` layers.
2. **Reusable Middleware & Error Flow:** Assisted in designing the `validate(schema)` factory, `loadEvent` middleware, domain error classes (`lib/errors.js`), central 4-parameter `error-handler.js`, and pagination helpers.
3. **Tests & Documentation:** Assisted in writing Supertest integration tests (`tests/api.test.js`), validator unit tests (`tests/validate.test.js`), and updating `README.md`.

### What I Verified and Changed Myself
- Verified that `lib/calculator.js` and `tests/calculator.test.js` from A1 remain unchanged and continue to pass.
- Checked all layer boundaries (no `fs` in controllers, no `req`/`res` or status codes in services, `/events/new` mounted before `/events/:id`, middleware order in `app.js`).
- Verified CRUD flows (`303` PRG redirects), venue double-booking `409 Conflict` business rule, search/filter/sort/pagination (`400` on invalid query params), and EJS XSS escaping (`<script>alert(1)</script>`) via automated tests and browser screenshots.

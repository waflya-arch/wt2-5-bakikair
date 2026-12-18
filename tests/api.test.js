const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const request = require('supertest');

const app = require('../app');
const { EVENTS_PATH } = require('../models/events.repository');
const { HISTORY_PATH } = require('../lib/storage');

let originalEventsRaw = null;
let originalHistoryRaw = null;

test.before(async () => {
  originalEventsRaw = await fs.readFile(EVENTS_PATH, 'utf8');
  try {
    originalHistoryRaw = await fs.readFile(HISTORY_PATH, 'utf8');
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }
});

test.after(async () => {
  if (originalEventsRaw !== null) {
    await fs.writeFile(EVENTS_PATH, originalEventsRaw, 'utf8');
  }
  if (originalHistoryRaw !== null) {
    await fs.writeFile(HISTORY_PATH, originalHistoryRaw, 'utf8');
  }
});

test('GET /api/events returns a JSON array of seed events', async () => {
  const res = await request(app).get('/api/events');
  assert.strictEqual(res.status, 200);
  assert.match(res.headers['content-type'], /application\/json/);
  assert.ok(Array.isArray(res.body));
  assert.ok(res.body.length >= 8);
});

test('GET /api/events supports search (q), category filter, and sorting', async () => {
  const res = await request(app).get(
    '/api/events?q=astana&category=concert&sort=price&order=desc'
  );
  assert.strictEqual(res.status, 200);
  assert.ok(Array.isArray(res.body));
  assert.ok(res.body.length >= 1);
  for (const ev of res.body) {
    assert.strictEqual(ev.category, 'concert');
    assert.match(
      `${ev.title} ${ev.city} ${ev.venue}`.toLowerCase(),
      /astana/
    );
  }
});

test('GET /api/events returns 400 JSON for invalid sort or order', async () => {
  const res = await request(app).get('/api/events?sort=invalidField&order=sideways');
  assert.strictEqual(res.status, 400);
  assert.strictEqual(res.body.error, 'ValidationError');
  assert.ok(res.body.details.sort);
  assert.ok(res.body.details.order);
});

test('GET /api/events/:id returns 200 JSON for existing event and 404 JSON for missing id', async () => {
  const listRes = await request(app).get('/api/events');
  const firstId = listRes.body[0].id;

  const okRes = await request(app).get(`/api/events/${firstId}`);
  assert.strictEqual(okRes.status, 200);
  assert.strictEqual(okRes.body.id, firstId);

  const missingRes = await request(app).get('/api/events/does-not-exist-123');
  assert.strictEqual(missingRes.status, 404);
  assert.strictEqual(missingRes.body.error, 'NotFound');
  assert.ok(missingRes.body.message);
});

test('GET /api/calculate returns 200 with calculation result and 400 on invalid input', async () => {
  const okRes = await request(app).get(
    '/api/calculate?basePrice=10000&quantity=2&buyerType=student&daysBefore=30'
  );
  assert.strictEqual(okRes.status, 200);
  assert.strictEqual(okRes.body.input.buyerType, 'student');
  assert.strictEqual(okRes.body.result.category, 'super-saver');

  const badRes = await request(app).get(
    '/api/calculate?basePrice=-10&quantity=0&buyerType=vip&daysBefore=400'
  );
  assert.strictEqual(badRes.status, 400);
  assert.strictEqual(badRes.body.error, 'ValidationError');
  assert.ok(badRes.body.details.basePrice);
  assert.ok(badRes.body.details.quantity);
  assert.ok(badRes.body.details.buyerType);
  assert.ok(badRes.body.details.daysBefore);
});

test('GET /api/unknown-route returns 404 JSON and GET /unknown-page returns 404 HTML', async () => {
  const apiRes = await request(app).get('/api/does-not-exist');
  assert.strictEqual(apiRes.status, 404);
  assert.strictEqual(apiRes.body.error, 'NotFound');

  const htmlRes = await request(app).get('/does-not-exist');
  assert.strictEqual(htmlRes.status, 404);
  assert.match(htmlRes.headers['content-type'], /text\/html/);
  assert.match(htmlRes.text, /Page Not Found/);
});

test('POST /events validates input (400), enforces venue conflict rule (409), creates with 303, escapes XSS, updates and deletes', async () => {
  // 1. Invalid submission returns 400 with kept values
  const invalidRes = await request(app)
    .post('/events')
    .type('form')
    .send({
      title: 'X',
      category: 'concert',
      startsAt: '2020-01-01T12:00',
      city: 'Astana',
      venue: 'Test Venue',
      price: '-5',
      capacity: '0',
    });
  assert.strictEqual(invalidRes.status, 400);
  assert.match(invalidRes.text, /Validation/i);
  assert.match(invalidRes.text, /Test Venue/);

  // 2. Create with XSS payload in title -> 303 redirect
  const xssTitle = '<script>alert(1)</script> Live';
  const createRes = await request(app)
    .post('/events')
    .type('form')
    .send({
      title: xssTitle,
      category: 'comedy',
      startsAt: '2028-10-10T18:00:00.000Z',
      city: 'Astana',
      venue: 'XSS Safe Theater',
      price: '5000',
      capacity: '150',
    });
  assert.strictEqual(createRes.status, 303);
  assert.match(createRes.headers.location, /^\/events\/.+\?msg=created$/);

  const createdPath = createRes.headers.location.split('?')[0];
  const createdId = createdPath.replace('/events/', '');

  // 3. Details page escapes <script>
  const showRes = await request(app).get(createRes.headers.location);
  assert.strictEqual(showRes.status, 200);
  assert.ok(showRes.text.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(!showRes.text.includes('<script>alert(1)</script>'));
  assert.match(showRes.text, /Event created successfully/);

  // 4. Duplicate venue + city + startsAt triggers 409 Conflict business rule
  const conflictRes = await request(app)
    .post('/events')
    .type('form')
    .send({
      title: 'Conflicting Event',
      category: 'concert',
      startsAt: '2028-10-10T18:00:00.000Z',
      city: 'astana',
      venue: 'xss safe theater',
      price: '9000',
      capacity: '200',
    });
  assert.strictEqual(conflictRes.status, 409);
  assert.match(conflictRes.text, /already booked/i);

  // 5. Update event -> 303 redirect
  const updateRes = await request(app)
    .post(`/events/${createdId}`)
    .type('form')
    .send({
      title: 'Updated Comedy Night',
      category: 'comedy',
      startsAt: '2028-10-11T19:00:00.000Z',
      city: 'Astana',
      venue: 'XSS Safe Theater',
      price: '6000',
      capacity: '180',
    });
  assert.strictEqual(updateRes.status, 303);
  assert.strictEqual(updateRes.headers.location, `/events/${createdId}?msg=updated`);

  // 6. Delete event -> 303 redirect to /events?msg=deleted
  const deleteRes = await request(app).post(`/events/${createdId}/delete`);
  assert.strictEqual(deleteRes.status, 303);
  assert.strictEqual(deleteRes.headers.location, '/events?msg=deleted');

  // 7. Deleted event now returns 404
  const afterDeleteRes = await request(app).get(`/events/${createdId}`);
  assert.strictEqual(afterDeleteRes.status, 404);
});

test('HTML pages render cleanly with footer, pagination, calculator, and edit form', async () => {
  const homeRes = await request(app).get('/');
  assert.strictEqual(homeRes.status, 200);
  assert.match(homeRes.text, /Arguan Bakikair/);
  assert.match(homeRes.text, /250648/);

  const aboutRes = await request(app).get('/about');
  assert.strictEqual(aboutRes.status, 200);
  assert.match(aboutRes.text, /Variant 5/);

  const page1Res = await request(app).get('/events?sort=price&order=asc&limit=4&page=1');
  assert.strictEqual(page1Res.status, 200);
  assert.match(page1Res.text, /Page 1 of/);
  assert.match(page1Res.text, /sort=price/);

  const badPageRes = await request(app).get('/events?page=0');
  assert.strictEqual(badPageRes.status, 400);

  const calcOkRes = await request(app).get(
    '/calculator?basePrice=10000&quantity=2&buyerType=student&daysBefore=30'
  );
  assert.strictEqual(calcOkRes.status, 200);
  assert.match(calcOkRes.text, /Calculated Quote/);

  const calcBadRes = await request(app).get(
    '/calculator?basePrice=-5&quantity=0&buyerType=bad&daysBefore=-1'
  );
  assert.strictEqual(calcBadRes.status, 400);
  assert.match(calcBadRes.text, /Validation failed/);

  const listRes = await request(app).get('/api/events');
  const editRes = await request(app).get(`/events/${listRes.body[0].id}/edit`);
  assert.strictEqual(editRes.status, 200);
  assert.match(editRes.text, /Edit Event/);
});

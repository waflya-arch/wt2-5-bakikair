const test = require('node:test');
const assert = require('node:assert/strict');
const { validate, validateData } = require('../middlewares/validate');
const { EVENT_SCHEMA } = require('../services/events.service');
const { ValidationError } = require('../lib/errors');

test('validateData accepts a valid event payload and coerces types', () => {
  const result = validateData(
    {
      title: '  Astana Jazz Night  ',
      category: 'concert',
      startsAt: '2028-06-15T19:30',
      city: 'Astana',
      venue: 'Qazaqconcert Hall',
      price: '12500.5',
      capacity: '800',
    },
    EVENT_SCHEMA
  );

  assert.strictEqual(result.ok, true);
  assert.deepStrictEqual(result.errors, {});
  assert.strictEqual(result.values.title, 'Astana Jazz Night');
  assert.strictEqual(result.values.price, 12500.5);
  assert.strictEqual(result.values.capacity, 800);
  assert.ok(result.values.startsAt.endsWith('Z'));
});

test('validateData rejects empty strings before Number() coercion and collects all errors', () => {
  const result = validateData(
    {
      title: 'A',
      category: 'unknown-type',
      startsAt: '2020-01-01T10:00',
      city: '',
      venue: '',
      price: '',
      capacity: '12.5',
    },
    EVENT_SCHEMA
  );

  assert.strictEqual(result.ok, false);
  assert.ok(result.errors.title);
  assert.ok(result.errors.category);
  assert.ok(result.errors.startsAt);
  assert.ok(result.errors.city);
  assert.ok(result.errors.venue);
  assert.ok(result.errors.price);
  assert.ok(result.errors.capacity);
});

test('validateData rejects negative price and zero capacity', () => {
  const result = validateData(
    {
      title: 'Valid Event Title',
      category: 'sports',
      startsAt: '2028-09-01T18:00',
      city: 'Almaty',
      venue: 'Almaty Arena',
      price: '-100',
      capacity: '0',
    },
    EVENT_SCHEMA
  );

  assert.strictEqual(result.ok, false);
  assert.ok(result.errors.price);
  assert.ok(result.errors.capacity);
  assert.strictEqual(result.errors.title, undefined);
});

test('validate(schema) middleware calls next(ValidationError) on invalid req.body', () => {
  const middleware = validate(EVENT_SCHEMA);
  let capturedErr = null;

  middleware({ body: { title: '' } }, {}, (err) => {
    capturedErr = err;
  });

  assert.ok(capturedErr instanceof ValidationError);
  assert.ok(capturedErr.details.title);
  assert.ok(capturedErr.details.category);
});

test('validate(schema) middleware attaches req.validatedBody on valid req.body', () => {
  const middleware = validate(EVENT_SCHEMA);
  const req = {
    body: {
      title: 'Free Open Lecture',
      category: 'conference',
      startsAt: '2028-11-20T14:00',
      city: 'Astana',
      venue: 'AITU Auditorium',
      price: '0',
      capacity: '250',
    },
  };
  let capturedErr = 'not-called';

  middleware(req, {}, (err) => {
    capturedErr = err;
  });

  assert.strictEqual(capturedErr, undefined);
  assert.strictEqual(req.validatedBody.price, 0);
  assert.strictEqual(req.validatedBody.capacity, 250);
});

const crypto = require('node:crypto');
const eventsRepository = require('../models/events.repository');
const { ConflictError, NotFoundError, ValidationError } = require('../lib/errors');

const EVENT_CATEGORIES = [
  'concert',
  'theater',
  'sports',
  'conference',
  'festival',
  'comedy',
];

const ALLOWED_SORT_FIELDS = ['startsAt', 'price', 'capacity', 'title', 'createdAt'];
const ALLOWED_SORT_ORDERS = ['asc', 'desc'];

const EVENT_SCHEMA = {
  title: { type: 'string', required: true, min: 2, max: 120 },
  category: { type: 'enum', required: true, values: EVENT_CATEGORIES },
  startsAt: { type: 'date', required: true, future: true },
  city: { type: 'string', required: true, min: 2, max: 80 },
  venue: { type: 'string', required: true, min: 2, max: 120 },
  price: { type: 'number', required: true, min: 0, max: 1000000 },
  capacity: { type: 'integer', required: true, min: 1, max: 200000 },
};

function normalizeSlotKey(city, venue, startsAt) {
  const timestamp = new Date(startsAt).getTime();
  return `${city.trim().toLowerCase()}|${venue.trim().toLowerCase()}|${timestamp}`;
}

function parseListQuery(rawQuery = {}, { defaultLimit = null } = {}) {
  const errors = {};

  const q = typeof rawQuery.q === 'string' ? rawQuery.q.trim() : '';

  const category =
    typeof rawQuery.category === 'string' ? rawQuery.category.trim() : '';
  if (category !== '' && !EVENT_CATEGORIES.includes(category)) {
    errors.category = `Category must be one of: ${EVENT_CATEGORIES.join(', ')}`;
  }

  const rawSort =
    typeof rawQuery.sort === 'string' ? rawQuery.sort.trim() : '';
  const sort = rawSort || 'startsAt';
  if (!ALLOWED_SORT_FIELDS.includes(sort)) {
    errors.sort = `Sort field must be one of: ${ALLOWED_SORT_FIELDS.join(', ')}`;
  }

  const rawOrder =
    typeof rawQuery.order === 'string' ? rawQuery.order.trim().toLowerCase() : '';
  const order = rawOrder || 'asc';
  if (!ALLOWED_SORT_ORDERS.includes(order)) {
    errors.order = 'Order must be asc or desc';
  }

  let page = 1;
  if (rawQuery.page !== undefined && String(rawQuery.page).trim() !== '') {
    const parsedPage = Number(String(rawQuery.page).trim());
    if (!Number.isInteger(parsedPage) || parsedPage < 1) {
      errors.page = 'Page must be an integer greater than or equal to 1';
    } else {
      page = parsedPage;
    }
  }

  let limit = defaultLimit;
  if (rawQuery.limit !== undefined && String(rawQuery.limit).trim() !== '') {
    const parsedLimit = Number(String(rawQuery.limit).trim());
    if (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > 50) {
      errors.limit = 'Limit must be an integer between 1 and 50';
    } else {
      limit = parsedLimit;
    }
  }

  if (Object.keys(errors).length > 0) {
    throw new ValidationError('Invalid query parameters', errors);
  }

  return { q, category, sort, order, page, limit };
}

function compareEvents(a, b, sort, order) {
  const direction = order === 'desc' ? -1 : 1;
  let comparison = 0;

  if (sort === 'price' || sort === 'capacity') {
    comparison = a[sort] - b[sort];
  } else if (sort === 'startsAt' || sort === 'createdAt') {
    comparison = new Date(a[sort]).getTime() - new Date(b[sort]).getTime();
  } else {
    comparison = String(a[sort]).localeCompare(String(b[sort]), undefined, {
      sensitivity: 'base',
    });
  }

  return comparison * direction;
}

async function listEvents(rawQuery = {}, options = {}) {
  const filters = parseListQuery(rawQuery, options);
  let events = await eventsRepository.findAll();

  if (filters.q) {
    const needle = filters.q.toLowerCase();
    events = events.filter((ev) => {
      return (
        ev.title.toLowerCase().includes(needle) ||
        ev.city.toLowerCase().includes(needle) ||
        ev.venue.toLowerCase().includes(needle) ||
        ev.category.toLowerCase().includes(needle)
      );
    });
  }

  if (filters.category) {
    events = events.filter((ev) => ev.category === filters.category);
  }

  events.sort((a, b) => compareEvents(a, b, filters.sort, filters.order));

  const total = events.length;
  let items = events;
  let totalPages = 1;
  let page = filters.page;

  if (filters.limit !== null) {
    totalPages = Math.max(1, Math.ceil(total / filters.limit));
    const startIndex = (page - 1) * filters.limit;
    items = events.slice(startIndex, startIndex + filters.limit);
  } else {
    page = 1;
  }

  return {
    items,
    total,
    page,
    limit: filters.limit,
    totalPages,
    filters,
  };
}

async function getEventById(id) {
  const event = await eventsRepository.findById(id);
  if (!event) {
    throw new NotFoundError(`Event with id "${id}" was not found`);
  }
  return event;
}

async function ensureVenueSlotAvailable(data, excludeId = null) {
  const existing = await eventsRepository.findAll();
  const targetSlot = normalizeSlotKey(data.city, data.venue, data.startsAt);

  const duplicate = existing.find((ev) => {
    if (excludeId && ev.id === excludeId) {
      return false;
    }
    return normalizeSlotKey(ev.city, ev.venue, ev.startsAt) === targetSlot;
  });

  if (duplicate) {
    throw new ConflictError(
      `Venue "${data.venue}" in ${data.city} is already booked at this date and time by "${duplicate.title}".`,
      { venue: 'This venue already has an event scheduled at the selected date and time' }
    );
  }
}

function ensureFutureStart(startsAt) {
  const parsed = new Date(startsAt);
  if (Number.isNaN(parsed.getTime()) || parsed.getTime() <= Date.now()) {
    throw new ValidationError('Event start date must be in the future', {
      startsAt: 'Start date and time must be in the future',
    });
  }
}

async function createEvent(data) {
  ensureFutureStart(data.startsAt);
  await ensureVenueSlotAvailable(data);

  const now = new Date().toISOString();
  const record = {
    id: crypto.randomUUID(),
    title: data.title,
    category: data.category,
    startsAt: new Date(data.startsAt).toISOString(),
    city: data.city,
    venue: data.venue,
    price: data.price,
    capacity: data.capacity,
    createdAt: now,
    updatedAt: now,
  };

  return eventsRepository.create(record);
}

async function updateEvent(id, data) {
  const existing = await getEventById(id);
  ensureFutureStart(data.startsAt);
  await ensureVenueSlotAvailable(data, id);

  const updated = {
    ...existing,
    title: data.title,
    category: data.category,
    startsAt: new Date(data.startsAt).toISOString(),
    city: data.city,
    venue: data.venue,
    price: data.price,
    capacity: data.capacity,
    updatedAt: new Date().toISOString(),
  };

  return eventsRepository.update(id, updated);
}

async function deleteEvent(id) {
  const deleted = await eventsRepository.remove(id);
  if (!deleted) {
    throw new NotFoundError(`Event with id "${id}" was not found`);
  }
  return true;
}

module.exports = {
  EVENT_CATEGORIES,
  ALLOWED_SORT_FIELDS,
  ALLOWED_SORT_ORDERS,
  EVENT_SCHEMA,
  listEvents,
  getEventById,
  createEvent,
  updateEvent,
  deleteEvent,
};

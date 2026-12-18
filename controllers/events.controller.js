const eventsService = require('../services/events.service');

const FLASH_MESSAGES = {
  created: 'Event created successfully.',
  updated: 'Event updated successfully.',
  deleted: 'Event deleted successfully.',
};

function buildPageUrl(filters, targetPage) {
  const params = new URLSearchParams();
  if (filters.q) params.set('q', filters.q);
  if (filters.category) params.set('category', filters.category);
  if (filters.sort && filters.sort !== 'startsAt') params.set('sort', filters.sort);
  if (filters.order && filters.order !== 'asc') params.set('order', filters.order);
  if (filters.limit && filters.limit !== 6) params.set('limit', String(filters.limit));
  params.set('page', String(targetPage));
  return `/events?${params.toString()}`;
}

async function list(req, res) {
  const result = await eventsService.listEvents(req.query, { defaultLimit: 6 });
  const flash = FLASH_MESSAGES[req.query.msg] || null;

  res.render('events/list', {
    title: 'Events',
    activeNav: 'events',
    events: result.items,
    total: result.total,
    page: result.page,
    limit: result.limit,
    totalPages: result.totalPages,
    filters: result.filters,
    categories: eventsService.EVENT_CATEGORIES,
    sortFields: eventsService.ALLOWED_SORT_FIELDS,
    flash,
    prevUrl: result.page > 1 ? buildPageUrl(result.filters, result.page - 1) : null,
    nextUrl:
      result.page < result.totalPages
        ? buildPageUrl(result.filters, result.page + 1)
        : null,
  });
}

async function listApi(req, res) {
  const result = await eventsService.listEvents(req.query, { defaultLimit: null });
  res.set('X-Total-Count', String(result.total));
  res.json(result.items);
}

function showCreateForm(req, res) {
  res.render('events/form', {
    title: 'Create Event',
    activeNav: 'events',
    mode: 'create',
    action: '/events',
    cancelHref: '/events',
    categories: eventsService.EVENT_CATEGORIES,
    values: {},
    errors: {},
    formError: null,
    statusCode: 200,
  });
}

async function create(req, res) {
  const created = await eventsService.createEvent(req.validatedBody);
  res.redirect(303, `/events/${created.id}?msg=created`);
}

function show(req, res) {
  const flash = FLASH_MESSAGES[req.query.msg] || null;

  res.render('events/show', {
    title: req.event.title,
    activeNav: 'events',
    event: req.event,
    flash,
  });
}

function showApi(req, res) {
  res.json(req.event);
}

function showEditForm(req, res) {
  res.render('events/form', {
    title: `Edit ${req.event.title}`,
    activeNav: 'events',
    mode: 'edit',
    action: `/events/${req.event.id}`,
    cancelHref: `/events/${req.event.id}`,
    categories: eventsService.EVENT_CATEGORIES,
    values: req.event,
    errors: {},
    formError: null,
    statusCode: 200,
  });
}

async function update(req, res) {
  const updated = await eventsService.updateEvent(req.event.id, req.validatedBody);
  res.redirect(303, `/events/${updated.id}?msg=updated`);
}

async function remove(req, res) {
  await eventsService.deleteEvent(req.event.id);
  res.redirect(303, '/events?msg=deleted');
}

module.exports = {
  list,
  listApi,
  showCreateForm,
  create,
  show,
  showApi,
  showEditForm,
  update,
  remove,
};

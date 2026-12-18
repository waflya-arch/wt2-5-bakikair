const {
  ValidationError,
  NotFoundError,
  ConflictError,
} = require('../lib/errors');
const { EVENT_CATEGORIES } = require('../services/events.service');

function resolveStatusCode(err) {
  if (err instanceof ValidationError) return 400;
  if (err instanceof NotFoundError) return 404;
  if (err instanceof ConflictError) return 409;
  if (err && err.type === 'entity.parse.failed') return 400;
  if (err && typeof err.status === 'number' && err.status >= 400 && err.status < 600) {
    return err.status;
  }
  return 500;
}

function errorHandler(err, req, res, _next) {
  const status = resolveStatusCode(err);
  const isApi = req.originalUrl.startsWith('/api/');

  if (status >= 500) {
    console.error(err.stack || err);
  }

  const safeMessage =
    status >= 500
      ? 'An unexpected server error occurred. Please try again later.'
      : err.message || 'Request failed';

  if (isApi) {
    const payload = {
      error: status >= 500 ? 'InternalServerError' : err.code || 'Error',
      message: safeMessage,
    };
    if (err.details && status < 500) {
      payload.details = err.details;
    }
    return res.status(status).json(payload);
  }

  if (res.locals.formContext && (status === 400 || status === 409)) {
    const ctx = res.locals.formContext;
    return res.status(status).render('events/form', {
      title: ctx.mode === 'edit' ? 'Edit Event' : 'Create Event',
      activeNav: 'events',
      mode: ctx.mode,
      action: ctx.action,
      cancelHref: ctx.cancelHref,
      categories: EVENT_CATEGORIES,
      values: req.body || {},
      errors: err.details || {},
      formError: safeMessage,
      statusCode: status,
    });
  }

  if (res.locals.calculatorContext && status === 400) {
    const ctx = res.locals.calculatorContext;
    return res.status(400).render('calculator', {
      title: 'Ticket Calculator',
      activeNav: 'calculator',
      values: ctx.values || {},
      errors: err.details || {},
      result: null,
      calculatedAt: null,
      recentHistory: ctx.recentHistory || [],
    });
  }

  const headings = {
    400: 'Invalid Request',
    404: 'Not Found',
    409: 'Conflict',
    500: 'Server Error',
  };

  return res.status(status).render('error', {
    title: `${status} ${headings[status] || 'Error'}`,
    activeNav: '',
    status,
    heading: headings[status] || 'Error',
    message: safeMessage,
    details: status < 500 ? err.details || null : null,
  });
}

module.exports = errorHandler;

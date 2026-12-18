const eventsService = require('../services/events.service');

async function loadEvent(req, res, next) {
  const event = await eventsService.getEventById(req.params.id);
  req.event = event;
  res.locals.event = event;
  next();
}

module.exports = loadEvent;

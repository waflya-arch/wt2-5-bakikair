const express = require('express');
const eventsController = require('../controllers/events.controller');
const { EVENT_SCHEMA } = require('../services/events.service');
const { validate } = require('../middlewares/validate');
const loadEvent = require('../middlewares/load-event');

const router = express.Router();

function setCreateFormContext(req, res, next) {
  res.locals.formContext = {
    mode: 'create',
    action: '/events',
    cancelHref: '/events',
  };
  next();
}

function setEditFormContext(req, res, next) {
  res.locals.formContext = {
    mode: 'edit',
    action: `/events/${req.event.id}`,
    cancelHref: `/events/${req.event.id}`,
  };
  next();
}

router.get('/', eventsController.list);
router.get('/new', eventsController.showCreateForm);
router.post('/', setCreateFormContext, validate(EVENT_SCHEMA), eventsController.create);
router.get('/:id', loadEvent, eventsController.show);
router.get('/:id/edit', loadEvent, eventsController.showEditForm);
router.post(
  '/:id',
  loadEvent,
  setEditFormContext,
  validate(EVENT_SCHEMA),
  eventsController.update
);
router.post('/:id/delete', loadEvent, eventsController.remove);

module.exports = router;

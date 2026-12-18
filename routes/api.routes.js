const express = require('express');
const eventsController = require('../controllers/events.controller');
const calculatorController = require('../controllers/calculator.controller');
const loadEvent = require('../middlewares/load-event');

const router = express.Router();

router.get('/events', eventsController.listApi);
router.get('/events/:id', loadEvent, eventsController.showApi);

router.get('/calculate', calculatorController.calculateApi);
router.get('/history', calculatorController.historyApi);
router.delete('/history', calculatorController.clearHistoryApi);
router.get('/history.csv', calculatorController.exportHistoryCsvApi);

module.exports = router;

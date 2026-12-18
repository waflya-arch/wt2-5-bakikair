const express = require('express');
const pagesController = require('../controllers/pages.controller');

const router = express.Router();

router.get('/', pagesController.showHome);
router.get('/about', pagesController.showAbout);

module.exports = router;

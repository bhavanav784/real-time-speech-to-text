const express = require('express');
const controller = require('../controllers/speech.controller');

const router = express.Router();

// Mounted at /api/speech (see routes/index.js).
router.get('/status', controller.getStatus);
router.post(
  '/transcribe',
  express.raw({ type: ['application/octet-stream', 'audio/*'], limit: '2mb' }),
  controller.transcribe
);

module.exports = router;

const router = require('express').Router();

// Everything here is mounted under /api (see app.js)
router.use('/health', require('./health.routes'));
router.use('/transcriptions', require('./transcription.routes'));
router.use('/settings', require('./settings.routes'));

module.exports = router;

const HttpError = require('../utils/httpError');

// Storage arrives with the PostgreSQL PR. Until then these routes exist so the
// URL structure is settled, but they honestly answer "501 Not Implemented".
const notImplemented = (action) => (req, res, next) =>
  next(new HttpError(501, `${action} is not implemented yet (database setup is a later PR)`));

exports.list = notImplemented('Listing transcriptions');
exports.getById = notImplemented('Fetching a transcription');
exports.create = notImplemented('Saving a transcription');
exports.update = notImplemented('Updating a transcription');
exports.remove = notImplemented('Deleting a transcription');

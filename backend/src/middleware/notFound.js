const HttpError = require('../utils/httpError');

// Runs when no route matched the request.
module.exports = function notFound(req, res, next) {
  next(new HttpError(404, `Route not found: ${req.method} ${req.originalUrl}`));
};

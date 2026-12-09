const { isProduction } = require('../config/env');
const HttpError = require('../utils/httpError');

// Express recognises error handlers by their 4 arguments. Keep `next`.
// eslint-disable-next-line no-unused-vars
module.exports = function errorHandler(err, req, res, next) {
  let status = err.status || 500;
  let message = err.message || 'Internal Server Error';

  // Invalid JSON sent by the client
  if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'Request body contains invalid JSON';
  }

  // "Unexpected" = a bug or crash, not an error we threw on purpose (HttpError).
  const unexpected = status >= 500 && !(err instanceof HttpError);
  if (unexpected) {
    console.error(err);
    if (isProduction) message = 'Internal Server Error'; // don't leak internals
  }

  const body = { error: { status, message } };
  if (unexpected && !isProduction) body.error.stack = err.stack;

  res.status(status).json(body);
};

const HttpError = require('../utils/httpError');
const { isProduction } = require('../config/env');

// Express recognises error handlers by their 4 arguments. Keep `next`.
// eslint-disable-next-line no-unused-vars
module.exports = function errorHandler(err, req, res, next) {
  const unexpected = !(err instanceof HttpError);
  const status = unexpected ? 500 : err.status;
  let message = err.message;

  if (unexpected) {
    console.error(err);
    if (isProduction) message = 'Internal Server Error'; // don't leak internals
  }

  const body = { error: { status, message } };

  if (err instanceof HttpError && err.code) {
    body.error.code = err.code;
  }

  if (unexpected && !isProduction) {
    body.error.stack = err.stack;
  }

  res.status(status).json(body);
};

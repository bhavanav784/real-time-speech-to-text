// Throw this from any controller: throw new HttpError(404, 'Not found')
// The error handler turns it into a JSON response.
class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

module.exports = HttpError;

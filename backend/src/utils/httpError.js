// Throw this from any controller: throw new HttpError(404, 'Not found')
// The error handler turns it into a JSON response.
class HttpError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    if (code) this.code = code; // optional, e.g. 'SPEECH_SERVICE_UNAVAILABLE'
  }
}

module.exports = HttpError;
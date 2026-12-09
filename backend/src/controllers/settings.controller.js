const HttpError = require('../utils/httpError');

// Languages the app plans to support. Matches the frontend language selector.
const DEFAULT_SETTINGS = {
  defaultLanguage: 'auto',
  supportedLanguages: [
    { code: 'auto', label: 'Auto Detect' },
    { code: 'en', label: 'English' },
    { code: 'hi', label: 'Hindi' },
    { code: 'kn', label: 'Kannada' },
  ],
};

exports.get = (req, res) => {
  res.json({ data: DEFAULT_SETTINGS });
};

exports.update = (req, res, next) => {
  next(new HttpError(501, 'Saving settings is not implemented yet (database setup is a later PR)'));
};

const express = require('express');
const cors = require('cors');
const corsOptions = require('./config/cors');
const routes = require('./routes');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');

const app = express();

app.use(cors(corsOptions));
app.use(express.json({ limit: '1mb' })); // parse JSON request bodies

app.use('/api', routes);

app.use(notFound);     // must come after all routes
app.use(errorHandler); // must be last

module.exports = app;

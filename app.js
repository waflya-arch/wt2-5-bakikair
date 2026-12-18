const path = require('node:path');
const express = require('express');

const logger = require('./middlewares/logger');
const notFound = require('./middlewares/not-found');
const errorHandler = require('./middlewares/error-handler');

const pagesRoutes = require('./routes/pages.routes');
const eventsRoutes = require('./routes/events.routes');
const calculatorRoutes = require('./routes/calculator.routes');
const apiRoutes = require('./routes/api.routes');

const app = express();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Formatting helpers shared across EJS templates
app.locals.formatCurrency = (amount) => {
  const num = Number(amount);
  if (!Number.isFinite(num)) return String(amount ?? '');
  if (num === 0) return 'Free';
  return `${num.toLocaleString('en-US', { maximumFractionDigits: 2 })} KZT`;
};

app.locals.formatDate = (isoString) => {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return String(isoString ?? '');
  return date.toLocaleString('en-GB', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
};

app.locals.formatDateTimeLocal = (value) => {
  if (!value) return '';
  const str = String(value);
  // If already in datetime-local format (e.g. from invalid form re-render), keep it
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(str)) {
    return str;
  }
  const date = new Date(str);
  if (Number.isNaN(date.getTime())) {
    return str;
  }
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
};

// 1. Parsers and static assets
app.use(express.urlencoded({ extended: false }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public'), { index: false }));

// 2. Request logger
app.use(logger);

// 3. Route modules mounted with prefixes
app.use('/', pagesRoutes);
app.use('/events', eventsRoutes);
app.use('/calculator', calculatorRoutes);
app.use('/api', apiRoutes);

// 4. 404 Not Found handler
app.use(notFound);

// 5. Central error handler (4 parameters)
app.use(errorHandler);

module.exports = app;

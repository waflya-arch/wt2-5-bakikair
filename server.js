const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');

const { calculateTicketPrice } = require('./lib/calculator');
const { validateTicketInput } = require('./lib/validate');
const storage = require('./lib/storage');
const {
  sendHtml,
  sendJson,
  parseQuery,
  readBody,
  escapeHtml,
} = require('./lib/http-utils');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');

const CATEGORY_LABELS = {
  standard: 'Standard Fare (0% off)',
  saver: 'Saver Tier (1-29% off)',
  'super-saver': 'Super Saver (30%+ off)',
};

// Wrap inner HTML in the shared StagePass layout with required student footer (R9.4)
function renderLayout(title, bodyHtml, activeNav = '') {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)} · StagePass</title>
  <link rel="stylesheet" href="/style.css">
</head>
<body>
  <div class="page-wrap">
    <header class="top-bar">
      <div class="brand">
        <span class="serial-tag">PASS #V05-250648</span>
        <h1>StagePass Box Office</h1>
      </div>
      <nav class="top-nav">
        <a href="/" class="${activeNav === 'home' ? 'active' : ''}">Calculator</a>
        <a href="/about" class="${activeNav === 'about' ? 'active' : ''}">About</a>
        <a href="/api/history">History JSON</a>
        <a href="/api/history.csv">Export CSV</a>
      </nav>
    </header>
    ${bodyHtml}
    <footer class="site-footer">
      <span>Arguan Bakikair · Student ID: 250648</span>
      <span>WT2 Back End · Variant 5: Event Ticketing</span>
    </footer>
  </div>
</body>
</html>`;
}

// Re-render form on 400 error keeping entered values and showing all errors (R3, R5)
function renderFormWithErrors(raw, errors) {
  const errorItems = Object.values(errors)
    .map((msg) => `<li>${escapeHtml(msg)}</li>`)
    .join('');

  const buyer = raw.buyerType || 'regular';

  const body = `
    <main class="ticket-card">
      <div class="ticket-header">
        <h2>Check Ticket Details</h2>
        <p>Please fix the highlighted fields below and submit again.</p>
      </div>
      <div class="error-banner" role="alert">
        <strong>Validation failed (${Object.keys(errors).length} error(s)):</strong>
        <ul>${errorItems}</ul>
      </div>
      <form action="/calculate" method="POST" class="ticket-form">
        <div class="form-grid">
          <div class="field">
            <label for="basePrice">Base Ticket Price (KZT)</label>
            <input id="basePrice" name="basePrice" type="number" min="1" max="1000000" step="0.01"
              value="${escapeHtml(raw.basePrice)}" required>
            ${errors.basePrice ? `<span class="field-error">${escapeHtml(errors.basePrice)}</span>` : '<span class="hint">1 – 1,000,000 KZT</span>'}
          </div>
          <div class="field">
            <label for="quantity">Ticket Quantity</label>
            <input id="quantity" name="quantity" type="number" min="1" max="500" step="1"
              value="${escapeHtml(raw.quantity)}" required>
            ${errors.quantity ? `<span class="field-error">${escapeHtml(errors.quantity)}</span>` : '<span class="hint">1 – 500 tickets</span>'}
          </div>
          <div class="field">
            <label for="buyerType">Buyer Category</label>
            <select id="buyerType" name="buyerType" required>
              <option value="regular" ${buyer === 'regular' ? 'selected' : ''}>Regular (0% discount)</option>
              <option value="student" ${buyer === 'student' ? 'selected' : ''}>Student (-20% discount)</option>
              <option value="senior" ${buyer === 'senior' ? 'selected' : ''}>Senior (-30% discount)</option>
            </select>
            ${errors.buyerType ? `<span class="field-error">${escapeHtml(errors.buyerType)}</span>` : '<span class="hint">Select tariff tier</span>'}
          </div>
          <div class="field">
            <label for="daysBefore">Days Before Event</label>
            <input id="daysBefore" name="daysBefore" type="number" min="0" max="365" step="1"
              value="${escapeHtml(raw.daysBefore)}" required>
            ${errors.daysBefore ? `<span class="field-error">${escapeHtml(errors.daysBefore)}</span>` : '<span class="hint">0 – 365 days</span>'}
          </div>
        </div>
        <div class="ticket-divider"></div>
        <div class="ticket-stub">
          <a href="/" class="btn-secondary">Reset Form</a>
          <button type="submit" class="btn-primary">Issue Quote →</button>
        </div>
      </form>
    </main>`;

  return renderLayout('400 Validation Error', body, 'home');
}

// Render 200 result ticket + last 10 calculations from history.json (R9.2, R9.3)
function renderResultPage(input, result, recentHistory) {
  const categoryLabel = CATEGORY_LABELS[result.category] || result.category;
  const discountsText =
    result.discountsApplied.length > 0
      ? result.discountsApplied.map(escapeHtml).join(', ')
      : 'None (standard price)';

  const historyRows = recentHistory
    .map((item) => {
      const label = CATEGORY_LABELS[item.result.category] || item.result.category;
      return `<tr>
        <td>${escapeHtml(item.createdAt.slice(0, 19).replace('T', ' '))}</td>
        <td>${escapeHtml(item.input.basePrice)} KZT × ${escapeHtml(item.input.quantity)}</td>
        <td>${escapeHtml(item.input.buyerType)} (${escapeHtml(item.input.daysBefore)}d)</td>
        <td><strong>${escapeHtml(item.result.total)} KZT</strong></td>
        <td><span class="badge badge-${escapeHtml(item.result.category)}">${escapeHtml(label)}</span></td>
      </tr>`;
    })
    .join('');

  const body = `
    <main class="ticket-card">
      <div class="ticket-header">
        <span class="badge badge-${escapeHtml(result.category)}">${escapeHtml(categoryLabel)}</span>
        <h2 style="margin-top: 10px;">Ticket Quote Issued</h2>
        <p>Input: ${escapeHtml(input.quantity)} × ${escapeHtml(input.buyerType)} ticket(s) at ${escapeHtml(input.basePrice)} KZT base price, booked ${escapeHtml(input.daysBefore)} day(s) before event.</p>
      </div>
      <div class="ticket-body">
        <div class="result-grid">
          <div class="stat-box">
            <span class="stat-label">Final Price / Ticket (incl. 5% fee)</span>
            <span class="stat-value">${escapeHtml(result.pricePerTicket)} KZT</span>
          </div>
          <div class="stat-box highlight">
            <span class="stat-label">Total Payable</span>
            <span class="stat-value">${escapeHtml(result.total)} KZT</span>
          </div>
          <div class="stat-box">
            <span class="stat-label">Discounts Applied (${escapeHtml(result.discountPercent)}%)</span>
            <span class="stat-value" style="font-size: 0.95rem;">${discountsText}</span>
          </div>
          <div class="stat-box">
            <span class="stat-label">5% Service Fee Total</span>
            <span class="stat-value">${escapeHtml(result.serviceFee)} KZT</span>
          </div>
        </div>
        <div class="ticket-divider"></div>
        <div class="ticket-stub">
          <a href="/" class="btn-primary">← Calculate again</a>
          <a href="#recent-history" class="btn-secondary">Last 10 calculations ↓</a>
        </div>
      </div>
    </main>

    <section id="recent-history" class="ticket-card">
      <div class="ticket-header">
        <h2>Last 10 Calculations</h2>
        <p>Stored asynchronously in <code>data/history.json</code> (newest first).</p>
      </div>
      <div class="ticket-body">
        <div class="table-wrap">
          <table class="history-table">
            <thead>
              <tr>
                <th>Timestamp (UTC)</th>
                <th>Base × Qty</th>
                <th>Buyer (Days)</th>
                <th>Total</th>
                <th>Category</th>
              </tr>
            </thead>
            <tbody>
              ${historyRows || '<tr><td colspan="5">No calculations saved yet.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    </section>`;

  return renderLayout('Ticket Quote Result', body, 'home');
}

// Route handlers
async function handleHome(_req, res) {
  const html = await fs.readFile(path.join(PUBLIC_DIR, 'index.html'), 'utf8');
  sendHtml(res, 200, html);
}

async function handleStyles(_req, res) {
  const css = await fs.readFile(path.join(PUBLIC_DIR, 'style.css'), 'utf8');
  if (res.headersSent) return;
  res.writeHead(200, { 'Content-Type': 'text/css; charset=utf-8' });
  res.end(css);
}

async function handleCalculateForm(req, res) {
  const raw = await readBody(req);
  const { ok, values, errors } = validateTicketInput(raw);
  if (!ok) {
    return sendHtml(res, 400, renderFormWithErrors(raw, errors));
  }

  const result = calculateTicketPrice(values);
  await storage.addEntry(values, result);
  const recent = await storage.getHistory(10);
  sendHtml(res, 200, renderResultPage(values, result, recent));
}

async function handleCalculateApi(_req, res, url) {
  const raw = parseQuery(url.searchParams);
  const { ok, values, errors } = validateTicketInput(raw);
  if (!ok) {
    return sendJson(res, 400, { error: 'ValidationError', details: errors });
  }

  const result = calculateTicketPrice(values);
  const entry = await storage.addEntry(values, result);
  sendJson(res, 200, {
    input: values,
    result,
    calculatedAt: entry.createdAt,
  });
}

async function handleGetHistory(_req, res, url) {
  let limit = 20;
  if (url.searchParams.has('limit')) {
    const rawLimit = url.searchParams.get('limit').trim();
    const parsed = Number(rawLimit);
    if (rawLimit === '' || !Number.isInteger(parsed) || parsed < 1 || parsed > 100) {
      return sendJson(res, 400, {
        error: 'ValidationError',
        details: { limit: 'Limit must be a whole number between 1 and 100' },
      });
    }
    limit = parsed;
  }

  const records = await storage.getHistory(limit);
  sendJson(res, 200, records);
}

async function handleDeleteHistory(_req, res) {
  await storage.clearHistory();
  if (res.headersSent) return;
  res.writeHead(204);
  res.end();
}

// Bonus (+0.5): Export calculation history as CSV
async function handleGetHistoryCsv(_req, res) {
  const records = await storage.getHistory();
  const header =
    'id,createdAt,basePrice,quantity,buyerType,daysBefore,pricePerTicket,discountPercent,serviceFee,total,category';
  const rows = records.map((r) =>
    [
      r.id,
      r.createdAt,
      r.input.basePrice,
      r.input.quantity,
      r.input.buyerType,
      r.input.daysBefore,
      r.result.pricePerTicket,
      r.result.discountPercent,
      r.result.serviceFee,
      r.result.total,
      r.result.category,
    ].join(',')
  );

  if (res.headersSent) return;
  res.writeHead(200, {
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': 'attachment; filename="history.csv"',
  });
  res.end([header, ...rows].join('\n') + '\n');
}

async function handleAbout(_req, res) {
  const body = `
    <main class="ticket-card">
      <div class="ticket-header">
        <h2>About This Project</h2>
        <p>Web Technologies 2 (Back End) — Assignment 1</p>
      </div>
      <div class="ticket-body">
        <div class="result-grid">
          <div class="stat-box">
            <span class="stat-label">Student Full Name</span>
            <span class="stat-value" style="font-size: 1.1rem;">Arguan Bakikair</span>
          </div>
          <div class="stat-box">
            <span class="stat-label">Student ID</span>
            <span class="stat-value" style="font-size: 1.1rem;">250648</span>
          </div>
          <div class="stat-box">
            <span class="stat-label">Variant</span>
            <span class="stat-value" style="font-size: 1.1rem;">Variant 5</span>
          </div>
          <div class="stat-box highlight">
            <span class="stat-label">Domain</span>
            <span class="stat-value" style="font-size: 1.1rem;">Event Ticketing</span>
          </div>
        </div>
        <div class="ticket-divider"></div>
        <div class="ticket-stub">
          <a href="/" class="btn-primary">← Open Calculator</a>
        </div>
      </div>
    </main>`;

  sendHtml(res, 200, renderLayout('About', body, 'about'));
}

// Bonus (+0.5): Map route table handling 404 and 405 in one place
const routes = new Map([
  ['GET /', handleHome],
  ['GET /style.css', handleStyles],
  ['POST /calculate', handleCalculateForm],
  ['GET /api/calculate', handleCalculateApi],
  ['GET /api/history', handleGetHistory],
  ['DELETE /api/history', handleDeleteHistory],
  ['GET /api/history.csv', handleGetHistoryCsv],
  ['GET /about', handleAbout],
]);

const server = http.createServer(async (req, res) => {
  const startNs = process.hrtime.bigint();

  // Log every finished response (Requirement R8)
  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - startNs) / 1e6;
    console.log(
      `${new Date().toISOString()} ${req.method} ${req.url} ${res.statusCode} ${durationMs.toFixed(1)}ms`
    );
  });

  const url = new URL(req.url, 'http://localhost');
  const pathname = url.pathname;
  const isApi = pathname.startsWith('/api/');

  try {
    const routeKey = `${req.method} ${pathname}`;
    const handler = routes.get(routeKey);

    if (handler) {
      await handler(req, res, url);
      return;
    }

    // Check if path exists with other HTTP methods -> 405 Method Not Allowed
    const allowedMethods = [];
    for (const key of routes.keys()) {
      const [method, routePath] = key.split(' ');
      if (routePath === pathname) {
        allowedMethods.push(method);
      }
    }

    if (allowedMethods.length > 0) {
      const allowHeader = { Allow: allowedMethods.join(', ') };
      if (isApi) {
        return sendJson(
          res,
          405,
          { error: 'MethodNotAllowed', message: `Allowed: ${allowHeader.Allow}` },
          allowHeader
        );
      }
      const html405 = renderLayout(
        '405 Method Not Allowed',
        `<main class="ticket-card"><div class="ticket-header"><h2>405 Method Not Allowed</h2><p>Allowed method(s) for <code>${escapeHtml(pathname)}</code>: <strong>${escapeHtml(allowHeader.Allow)}</strong></p></div></main>`
      );
      return sendHtml(res, 405, html405, allowHeader);
    }

    // Otherwise unknown path -> 404 Not Found
    if (isApi) {
      return sendJson(res, 404, { error: 'NotFound', message: 'API route not found' });
    }
    const html404 = renderLayout(
      '404 Not Found',
      `<main class="ticket-card"><div class="ticket-header"><h2>404 Page Not Found</h2><p>No ticket booth at <code>${escapeHtml(pathname)}</code>.</p><p style="margin-top:14px;"><a href="/" class="btn-primary">Back to Box Office</a></p></div></main>`
    );
    sendHtml(res, 404, html404);
  } catch (err) {
    if (err.statusCode === 413) {
      if (isApi) {
        return sendJson(res, 413, { error: 'PayloadTooLarge', message: err.message }, { Connection: 'close' });
      }
      const html413 = renderLayout(
        '413 Payload Too Large',
        `<main class="ticket-card"><div class="ticket-header"><h2>413 Payload Too Large</h2><p>Request body exceeds the 10 KB limit.</p></div></main>`
      );
      return sendHtml(res, 413, html413, { Connection: 'close' });
    }

    // Generic 500 message without exposing stack trace (Requirement R7.3)
    console.error('Unhandled server error:', err);
    if (isApi) {
      return sendJson(res, 500, {
        error: 'InternalServerError',
        message: 'An internal server error occurred',
      });
    }
    const html500 = renderLayout(
      '500 Server Error',
      `<main class="ticket-card"><div class="ticket-header"><h2>500 Internal Server Error</h2><p>Something went wrong while processing your request.</p></div></main>`
    );
    sendHtml(res, 500, html500);
  }
});

server.listen(PORT, () => {
  console.log(`StagePass server listening on http://localhost:${PORT}`);
});
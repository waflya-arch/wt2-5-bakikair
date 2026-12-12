const MAX_BODY_BYTES = 10 * 1024; // 10 KB limit (R4.2)

function sendHtml(res, statusCode, html, extraHeaders = {}) {
  if (res.headersSent) return;
  res.writeHead(statusCode, {
    'Content-Type': 'text/html; charset=utf-8',
    ...extraHeaders,
  });
  res.end(html);
}

function sendJson(res, statusCode, data, extraHeaders = {}) {
  if (res.headersSent) return;
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    ...extraHeaders,
  });
  res.end(JSON.stringify(data, null, 2));
}

function parseQuery(searchParams) {
  return Object.fromEntries(searchParams.entries());
}

// Read streamed form body and enforce 10 KB limit (R4)
async function readBody(req, maxBytes = MAX_BODY_BYTES) {
  const chunks = [];
  let totalBytes = 0;

  for await (const chunk of req) {
    totalBytes += chunk.length;
    if (totalBytes > maxBytes) {
      const err = new Error('Payload Too Large: body exceeds 10 KB');
      err.statusCode = 413;
      throw err;
    }
    chunks.push(chunk);
  }

  const rawBody = Buffer.concat(chunks).toString('utf8');
  const params = new URLSearchParams(rawBody);
  return Object.fromEntries(params.entries());
}

// Escape special characters before inserting user input into HTML
function escapeHtml(value) {
  if (value === undefined || value === null) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

module.exports = {
  MAX_BODY_BYTES,
  sendHtml,
  sendJson,
  parseQuery,
  readBody,
  escapeHtml,
};
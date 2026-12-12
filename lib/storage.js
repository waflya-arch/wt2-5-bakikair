const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');

const DATA_DIR = path.join(__dirname, '..', 'data');
const HISTORY_PATH = path.join(DATA_DIR, 'history.json');

// Promise queue to prevent lost writes on concurrent requests (R7.4)
let writeQueue = Promise.resolve();

function enqueueWrite(task) {
  const next = writeQueue.then(task, task);
  writeQueue = next.catch(() => {});
  return next;
}

// Read all records from history.json; return [] if file does not exist yet (R7.3)
async function readAll() {
  try {
    const content = await fs.readFile(HISTORY_PATH, 'utf8');
    const parsed = JSON.parse(content);
    if (!Array.isArray(parsed)) {
      throw new Error('Corrupted history file: expected a JSON array');
    }
    return parsed;
  } catch (err) {
    if (err.code === 'ENOENT') {
      return [];
    }
    throw err;
  }
}

async function writeAll(records) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(HISTORY_PATH, JSON.stringify(records, null, 2) + '\n', 'utf8');
}

// Append a calculation with a random UUID (R7.1)
async function addEntry(input, result) {
  return enqueueWrite(async () => {
    const history = await readAll();
    const entry = {
      id: crypto.randomUUID(),
      input,
      result,
      createdAt: new Date().toISOString(),
    };
    history.push(entry);
    await writeAll(history);
    return entry;
  });
}

// Return records newest-first, optionally sliced by limit (R3)
async function getHistory(limit) {
  const history = await readAll();
  const newestFirst = [...history].reverse();
  if (typeof limit === 'number') {
    return newestFirst.slice(0, limit);
  }
  return newestFirst;
}

// Clear all records for DELETE /api/history
async function clearHistory() {
  return enqueueWrite(async () => {
    await writeAll([]);
  });
}

module.exports = {
  addEntry,
  getHistory,
  clearHistory,
  HISTORY_PATH,
};
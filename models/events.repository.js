const fs = require('node:fs/promises');
const path = require('node:path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const EVENTS_PATH = path.join(DATA_DIR, 'events.json');

let writeQueue = Promise.resolve();

function enqueueWrite(task) {
  const next = writeQueue.then(task, task);
  writeQueue = next.catch(() => {});
  return next;
}

async function readAll() {
  try {
    const raw = await fs.readFile(EVENTS_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      throw new Error('Corrupted events data file: expected a JSON array');
    }
    return parsed;
  } catch (err) {
    if (err.code === 'ENOENT') {
      return [];
    }
    throw err;
  }
}

async function writeAll(events) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(EVENTS_PATH, JSON.stringify(events, null, 2) + '\n', 'utf8');
}

async function findAll() {
  return readAll();
}

async function findById(id) {
  const events = await readAll();
  return events.find((ev) => ev.id === id) || null;
}

async function create(eventRecord) {
  return enqueueWrite(async () => {
    const events = await readAll();
    events.push(eventRecord);
    await writeAll(events);
    return eventRecord;
  });
}

async function update(id, updatedRecord) {
  return enqueueWrite(async () => {
    const events = await readAll();
    const index = events.findIndex((ev) => ev.id === id);
    if (index === -1) {
      return null;
    }
    events[index] = updatedRecord;
    await writeAll(events);
    return updatedRecord;
  });
}

async function remove(id) {
  return enqueueWrite(async () => {
    const events = await readAll();
    const index = events.findIndex((ev) => ev.id === id);
    if (index === -1) {
      return false;
    }
    events.splice(index, 1);
    await writeAll(events);
    return true;
  });
}

module.exports = {
  findAll,
  findById,
  create,
  update,
  remove,
  EVENTS_PATH,
};

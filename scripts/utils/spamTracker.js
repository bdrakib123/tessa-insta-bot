// JSON-backed spam statistics for the fresh Instagram DM database.
// Stores aggregate counts and a bounded event history; no PostgreSQL is required.

const fs = require("fs-extra");
const path = require("path");

const DATA_FILE = path.join(__dirname, "../../database/spam-stats.json");
const MAX_EVENTS = 10000;
const RETENTION_MS = 365 * 24 * 60 * 60 * 1000;

let state = null;
let writeQueue = Promise.resolve();

function emptyState() {
  return { total: 0, users: {}, threads: {}, commands: {}, events: [] };
}

async function readState() {
  if (state) return state;
  try {
    const parsed = await fs.readJson(DATA_FILE);
    state = {
      total: Number(parsed.total) || 0,
      users: parsed.users && typeof parsed.users === "object" ? parsed.users : {},
      threads: parsed.threads && typeof parsed.threads === "object" ? parsed.threads : {},
      commands: parsed.commands && typeof parsed.commands === "object" ? parsed.commands : {},
      events: Array.isArray(parsed.events) ? parsed.events : []
    };
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.error("[SPAM TRACKER] Could not read JSON stats:", error.message);
    }
    state = emptyState();
  }
  return state;
}

function persist() {
  writeQueue = writeQueue.then(async () => {
    await fs.ensureDir(path.dirname(DATA_FILE));
    const tempFile = DATA_FILE + ".tmp";
    await fs.writeJson(tempFile, state, { spaces: 2 });
    await fs.move(tempFile, DATA_FILE, { overwrite: true });
  }).catch((error) => {
    console.error("[SPAM TRACKER] Could not save JSON stats:", error.message);
  });
  return writeQueue;
}

function incrementMap(map, key) {
  if (!key) return;
  const normalized = String(key);
  map[normalized] = (Number(map[normalized]) || 0) + 1;
}

async function init() {
  await readState();
  return state;
}

// Kept as no-op compatibility exports for older database bootstrap code.
function setModel() { return null; }
function setEventModel() { return null; }
function getEventModel() { return null; }
async function getModel() { return null; }

async function increment(type, key) {
  if (!key) return null;
  const data = await readState();
  const target = type === "user" ? data.users :
    type === "thread" ? data.threads :
    type === "command" ? data.commands : null;
  if (!target) return null;
  incrementMap(target, key);
  if (type !== "command") data.total++;
  await persist();
  return { type, key: String(key), count: target[String(key)] };
}

async function record({ threadID, senderID, commandName } = {}) {
  const data = await readState();
  if (senderID) incrementMap(data.users, senderID);
  if (threadID) incrementMap(data.threads, threadID);
  if (commandName) incrementMap(data.commands, commandName);
  data.total++;

  const now = Date.now();
  data.events.push({
    type: commandName ? "command" : "message",
    key: commandName ? String(commandName) : "message",
    threadID: threadID ? String(threadID) : null,
    senderID: senderID ? String(senderID) : null,
    createdAt: now
  });
  const cutoff = now - RETENTION_MS;
  data.events = data.events.filter(item => Number(item.createdAt) >= cutoff).slice(-MAX_EVENTS);
  await persist();
}

async function getTop(type, limit = 10) {
  const data = await readState();
  const source = type === "user" ? data.users :
    type === "thread" ? data.threads :
    type === "command" ? data.commands : {};
  return Object.entries(source)
    .map(([key, count]) => ({ type, key, count: Number(count) || 0 }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

async function getThreadActivity(days = 30) {
  const data = await readState();
  const windowMs = Math.max(1, Number(days) || 30) * 24 * 60 * 60 * 1000;
  const cutoff = Date.now() - windowMs;
  const latest = new Map();

  for (const item of data.events) {
    if (!item?.threadID) continue;
    const createdAt = Number(item.createdAt) || 0;
    if (createdAt < cutoff) continue;
    const id = String(item.threadID);
    const previous = latest.get(id) || 0;
    if (createdAt > previous) latest.set(id, createdAt);
  }

  return [...latest.entries()]
    .map(([threadID, lastActivity]) => ({ threadID, lastActivity }))
    .sort((a, b) => b.lastActivity - a.lastActivity);
}

async function getCount(type, key) {
  const data = await readState();
  const source = type === "user" ? data.users :
    type === "thread" ? data.threads :
    type === "command" ? data.commands : {};
  return Number(source[String(key)]) || 0;
}

async function getPeriodCounts() {
  const data = await readState();
  const now = Date.now();
  const periods = {
    hour1: 60 * 60 * 1000,
    hours24: 24 * 60 * 60 * 1000,
    days7: 7 * 24 * 60 * 60 * 1000,
    days15: 15 * 24 * 60 * 60 * 1000,
    days30: 30 * 24 * 60 * 60 * 1000,
    months6: 180 * 24 * 60 * 60 * 1000,
    year1: 365 * 24 * 60 * 60 * 1000
  };
  const result = {};
  for (const [name, duration] of Object.entries(periods)) {
    result[name] = data.events.filter(item => now - Number(item.createdAt) <= duration).length;
  }
  return result;
}

async function getStats() {
  const data = await readState();
  return {
    total: data.total,
    users: { ...data.users },
    threads: { ...data.threads },
    commands: { ...data.commands }
  };
}

async function getData() {
  return getStats();
}

module.exports = {
  init,
  setModel,
  setEventModel,
  getEventModel,
  getModel,
  increment,
  record,
  getTop,
  getThreadActivity,
  getCount,
  getPeriodCounts,
  getStats,
  getData
};

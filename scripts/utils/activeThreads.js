const active = new Set();
const listeners = new Set();

function notify(change) {
  for (const listener of listeners) {
    listener(change);
  }
}

function subscribe(listener) {
  if (typeof listener !== "function") {
    return () => {};
  }

  listeners.add(listener);
  return () => listeners.delete(listener);
}

function add(threadID, source) {
  const tid = String(threadID);

  if (active.has(tid)) {
    return false;
  }

  active.add(tid);
  notify({ threadID: tid, active: true, source });
  console.log("[ActiveThreads] Activated");

  return true;
}

function remove(threadID, source) {
  const tid = String(threadID);
  const existed = active.has(tid);
  active.delete(tid);
  notify({ threadID: tid, active: false, source });
  if (existed) {
    console.log("[ActiveThreads] Deactivated");
  }
  return existed;
}

function has(threadID) {
  return active.has(String(threadID));
}

function clear() {
  if (active.size) {
    active.clear();
  }
  notify({ type: "reset" });
}

function load() {
  return [...active];
}

function save(ids) {
  active.clear();

  if (Array.isArray(ids)) {
    for (const id of ids) {
      active.add(String(id));
    }
  }
  notify({ type: "reset" });
}

module.exports = {
  add,
  remove,
  has,
  clear,
  load,
  save,
  subscribe
};

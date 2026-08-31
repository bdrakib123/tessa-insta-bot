const active = new Set();

function add(threadID) {
  const tid = String(threadID);

  if (active.has(tid)) {
    return false;
  }

  active.add(tid);

  console.log(`[ActiveThreads] Activated ${tid}`);

  return true;
}

function remove(threadID) {
  const tid = String(threadID);

  if (!active.has(tid)) {
    return false;
  }

  active.delete(tid);

  console.log(`[ActiveThreads] Deactivated ${tid}`);

  return true;
}

function has(threadID) {
  return active.has(String(threadID));
}

function clear() {
  active.clear();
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
}

module.exports = {
  add,
  remove,
  has,
  clear,
  load,
  save
};

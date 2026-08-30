const active = new Set();

function add(threadID) {
  const tid = String(threadID);

  if (active.has(tid)) {
    return false;
  }

  active.add(tid);

  console.log(
    `[ActiveThreads] Added ${tid}`
  );

  return true;
}

function remove(threadID) {
  const tid = String(threadID);

  if (!active.has(tid)) {
    return false;
  }

  active.delete(tid);

  console.log(
    `[ActiveThreads] Removed ${tid}`
  );

  return true;
}

function has(threadID) {
  return active.has(String(threadID));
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
  load,
  save
};

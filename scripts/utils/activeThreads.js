const fs = require("fs-extra");
const path = require("path");

const file = path.join(
  __dirname,
  "..",
  "data",
  "activeThreads.json"
);

function load() {
  try {
    if (!fs.existsSync(file)) {
      fs.ensureFileSync(file);
      fs.writeJsonSync(file, []);
      return [];
    }

    const data = fs.readJsonSync(file);

    return Array.isArray(data)
      ? [...new Set(data.map(String))]
      : [];
  } catch (error) {
    console.log(
      "[ActiveThreads Load Error]:",
      error?.message || error
    );

    return [];
  }
}

function save(ids) {
  fs.writeJsonSync(
    file,
    [...new Set(ids.map(String))],
    {
      spaces: 2,
      EOL: "\n"
    }
  );
}

function add(threadID) {
  const tid = String(threadID);
  const active = load();

  if (!active.includes(tid)) {
    active.push(tid);
    save(active);

    console.log(
      `[ActiveThreads] Added ${tid}`
    );

    return true;
  }

  return false;
}

function remove(threadID) {
  const tid = String(threadID);
  const active = load();

  const next = active.filter(
    id => String(id) !== tid
  );

  if (next.length !== active.length) {
    save(next);

    console.log(
      `[ActiveThreads] Removed ${tid}`
    );

    return true;
  }

  return false;
}

function has(threadID) {
  return load().includes(String(threadID));
}

module.exports = {
  file,
  load,
  save,
  add,
  remove,
  has
};

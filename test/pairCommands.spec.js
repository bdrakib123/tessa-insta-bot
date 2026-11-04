const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const { Readable } = require("node:stream");
const test = require("node:test");

const botRoot = path.resolve(__dirname, "..");

function createCanvasModule() {
  const gradient = { addColorStop() {} };
  const context = new Proxy({}, {
    get(target, property) {
      if (property === "createLinearGradient" || property === "createRadialGradient") {
        return () => gradient;
      }
      if (!(property in target) && typeof property === "string") {
        target[property] = () => {};
      }
      return target[property];
    },
    set(target, property, value) {
      target[property] = value;
      return true;
    }
  });

  return {
    createCanvas: (width, height) => ({
      width,
      height,
      getContext: () => context,
      toBuffer: () => Buffer.from("mock-png")
    }),
    loadImage: async () => ({ width: 1400, height: 800 })
  };
}

function createJimpModule() {
  class MockImage {
    resize() { return this; }
    circle() { return this; }
    composite() { return this; }
    print() { return this; }
    async getBufferAsync() { return Buffer.from("mock-png"); }
  }

  class MockJimp extends MockImage {}
  MockJimp.read = async () => new MockImage();
  MockJimp.loadFont = async () => ({});
  MockJimp.FONT_SANS_32_BLACK = "font";
  MockJimp.HORIZONTAL_ALIGN_CENTER = 0;
  MockJimp.VERTICAL_ALIGN_MIDDLE = 0;
  MockJimp.MIME_PNG = "image/png";
  return MockJimp;
}

async function withCommand(commandName, mocks, run) {
  const commandPath = path.join(botRoot, "scripts/cmds", `${commandName}.js`);
  const originalLoad = Module._load;
  const originalUtils = global.utils;
  const originalConsole = {
    log: console.log,
    warn: console.warn,
    error: console.error
  };
  global.utils = {
    getStreamFromURL: mocks.getStreamFromURL ||
      (async () => Readable.from([Buffer.from("mock-background")]))
  };
  console.log = console.warn = console.error = () => {};
  Module._load = function (request, parent, isMain) {
    if (parent?.filename === commandPath) {
      if (request === "canvas" && mocks.canvas) return mocks.canvas;
      if (request === "jimp" && mocks.jimp) return mocks.jimp;
      if (request === "axios" && mocks.axios) return mocks.axios;
      if (request.includes("getAvatarUrl") && mocks.getAvatarUrl) {
        return { getAvatarUrl: mocks.getAvatarUrl };
      }
    }
    return originalLoad.call(this, request, parent, isMain);
  };

  delete require.cache[commandPath];
  try {
    return await run(require(commandPath));
  } finally {
    Module._load = originalLoad;
    global.utils = originalUtils;
    console.log = originalConsole.log;
    console.warn = originalConsole.warn;
    console.error = originalConsole.error;
    delete require.cache[commandPath];
  }
}

function createApi({ threadInfo, userInfo, callbackEnabled = true, messages = [] }) {
  return {
    messages,
    async getThreadInfo() { return threadInfo; },
    async getUserInfo(id) {
      if (userInfo) return userInfo(id);
      return { [id]: { name: `User ${id}` } };
    },
    getCurrentUserID: () => "bot",
    sendMessage(payload, threadID, callback) {
      const result = { threadID, messageID: `sent-${messages.length + 1}` };
      const sentMessage = { payload, threadID };
      messages.push(sentMessage);
      if (payload && typeof payload === "object" && payload.attachment) {
        const stream = payload.attachment;
        const outputPath = stream.path;
        const chunks = [];
        return new Promise((resolve, reject) => {
          stream.on("data", chunk => chunks.push(chunk));
          stream.once("error", error => {
            if (callbackEnabled) callback?.(error);
            reject(error);
          });
          stream.once("end", () => {
            sentMessage.attachmentBytes = Buffer.concat(chunks);
            sentMessage.outputPath = outputPath;
            if (callbackEnabled) callback?.(null, result);
            if (callbackEnabled) {
              resolve(result);
            } else {
              stream.once("close", () => resolve(result));
            }
          });
        });
      }
      if (callbackEnabled && typeof callback === "function") callback(null, result);
      return Promise.resolve(result);
    }
  };
}

function createPsMessage(messages = []) {
  return {
    messages,
    reply(payload) {
      messages.push(payload);
      if (payload && typeof payload === "object" && payload.attachment) {
        const chunks = [];
        return new Promise((resolve, reject) => {
          payload.attachment.on("data", chunk => chunks.push(chunk));
          payload.attachment.once("error", reject);
          payload.attachment.once("end", () => {
              const index = messages.indexOf(payload);
              if (index !== -1) {
                messages[index] = {
                  payload,
                  attachmentBytes: Buffer.concat(chunks)
                };
              }
              resolve({ messageID: "reply" });
            });
          });
      }
      return Promise.resolve({ messageID: "reply" });
    }
  };
}

function usersData() {
  return {
    get: async id => ({ userID: String(id), name: `User ${id}` }),
    getName: async id => `User ${id}`
  };
}

function assertAttachmentSent(messages) {
  assert.equal(messages.length, 1);
  const sent = messages[0];
  assert.ok(sent.attachmentBytes?.length);
  assert.ok(sent.payload.body);
  if (sent.outputPath) {
    assert.equal(fs.existsSync(sent.outputPath), false);
  }
}

const pairThreadInfo = {
  userInfo: [
    { id: "1", name: "One", gender: "FEMALE" },
    { id: "2", name: "Two", gender: "MALE" }
  ]
};

test("pair renders and replies with an attachment", async () => {
  const canvas = createCanvasModule();
  const api = createApi({ threadInfo: pairThreadInfo });
  await withCommand("pair", {
    canvas,
    axios: { get: async () => ({ data: Buffer.from("background") }) },
    getAvatarUrl: async id => `/avatar-${id}.jpg`
  }, async command => {
    await command.onStart({
      api,
      usersData: usersData(),
      event: { senderID: "1", threadID: "thread", body: "/pair 1" }
    });
  });
  assertAttachmentSent(api.messages);
});

test("pair reports a missing sender profile without generating a success reply", async () => {
  const api = createApi({
    threadInfo: { userInfo: [{ id: "2", name: "Two", gender: "MALE" }] }
  });
  await withCommand("pair", {
    canvas: createCanvasModule(),
    getAvatarUrl: async () => "/avatar.jpg"
  }, async command => {
    await command.onStart({
      api,
      usersData: usersData(),
      event: { senderID: "1", threadID: "thread", body: "/pair 9" }
    });
  });
  assert.equal(api.messages.length, 1);
  assert.match(api.messages[0].payload, /user information was not found/i);
});

test("pair completes with generated placeholders when avatar lookup fails", async () => {
  const api = createApi({ threadInfo: pairThreadInfo });
  await withCommand("pair", {
    canvas: createCanvasModule(),
    getAvatarUrl: async () => { throw new Error("avatar unavailable"); }
  }, async command => {
    await command.onStart({
      api,
      usersData: usersData(),
      event: { senderID: "1", threadID: "thread", body: "/pair 9" }
    });
  });
  assertAttachmentSent(api.messages);
});

test("pair handles callback and returned-promise send failures once", async () => {
  const api = createApi({ threadInfo: pairThreadInfo });
  const sendError = new Error("send failed");
  const originalSendMessage = api.sendMessage;
  api.sendMessage = function (payload, threadID, callback) {
    if (payload && typeof payload === "object" && payload.attachment) {
      payload.attachment.destroy(sendError);
      callback(sendError);
      return Promise.reject(sendError);
    }
    return originalSendMessage.call(this, payload, threadID, callback);
  };
  await withCommand("pair", {
    canvas: createCanvasModule(),
    getAvatarUrl: async id => `/avatar-${id}.jpg`
  }, async command => {
    await command.onStart({
      api,
      usersData: usersData(),
      event: { senderID: "1", threadID: "thread", body: "/pair 9" }
    });
  });
  assert.equal(api.messages.filter(message => typeof message.payload === "string").length, 1);
  assert.match(api.messages.at(-1).payload, /Error:/);
});

test("concurrent pair invocations use independent output files", async () => {
  const api = createApi({ threadInfo: pairThreadInfo });
  await withCommand("pair", {
    canvas: createCanvasModule(),
    getAvatarUrl: async id => `/avatar-${id}.jpg`
  }, async command => {
    await Promise.all(["1", "1"].map(senderID => command.onStart({
      api,
      usersData: usersData(),
      event: { senderID, threadID: "thread", body: "/pair 9" }
    })));
  });
  assert.equal(api.messages.length, 2);
  assert.ok(api.messages.every(message => message.attachmentBytes?.length));
  assert.notEqual(api.messages[0].outputPath, api.messages[1].outputPath);
  assert.ok(api.messages.every(message => !fs.existsSync(message.outputPath)));
});

const psThreadData = {
  members: [
    { userID: "1", name: "One", gender: "MALE" },
    { userID: "2", name: "Two", gender: "FEMALE" }
  ]
};

test("ps renders and replies with an attachment", async () => {
  const message = createPsMessage();
  await withCommand("ps", {
    jimp: createJimpModule(),
    axios: { get: async () => { throw new Error("unexpected network request"); } },
    getAvatarUrl: async () => Buffer.from("avatar")
  }, async command => {
    await command.onStart({
      event: {
        senderID: "1",
        threadID: "thread",
        type: "message",
        mentions: { "2": "Two" }
      },
      threadsData: { get: async () => psThreadData },
      message,
      usersData: usersData()
    });
  });
  assertAttachmentSent(message.messages);
});

test("ps reports missing thread profile data without generating an image", async () => {
  const message = createPsMessage();
  await withCommand("ps", {
    jimp: createJimpModule(),
    getAvatarUrl: async () => Buffer.from("avatar")
  }, async command => {
    await command.onStart({
      event: { senderID: "1", threadID: "thread", type: "message" },
      threadsData: { get: async () => ({ members: [] }) },
      message,
      usersData: usersData()
    });
  });
  assert.equal(message.messages.length, 1);
  assert.match(message.messages[0], /No group members found/i);
});

test("concurrent ps invocations each send a complete attachment", async () => {
  const message = createPsMessage();
  await withCommand("ps", {
    jimp: createJimpModule(),
    getAvatarUrl: async () => Buffer.from("avatar")
  }, async command => {
    await Promise.all([1, 2].map(() => command.onStart({
      event: {
        senderID: "1",
        threadID: "thread",
        type: "message",
        mentions: { "2": "Two" }
      },
      threadsData: { get: async () => psThreadData },
      message,
      usersData: usersData()
    })));
  });
  assert.equal(message.messages.length, 2);
  assert.ok(message.messages.every(reply => reply.attachmentBytes?.length));
});

const prsThreadInfo = {
  userInfo: [
    { id: "1", name: "One", gender: "FEMALE" },
    { id: "2", name: "Two", gender: "MALE" }
  ]
};

test("prs renders and replies with an attachment", async () => {
  const api = createApi({ threadInfo: prsThreadInfo });
  await withCommand("prs", {
    canvas: createCanvasModule(),
    getAvatarUrl: async id => `/missing-avatar-${id}.jpg`
  }, async command => {
    await command.onStart({
      api,
      event: { senderID: "1", threadID: "thread", messageID: "source" },
      usersData: { getName: async () => { throw new Error("profile cache unavailable"); } }
    });
  });
  assertAttachmentSent(api.messages);
});

test("prs reports missing partner profile data without generating a success reply", async () => {
  const api = createApi({
    threadInfo: { userInfo: [{ id: "1", name: "One", gender: "FEMALE" }] }
  });
  await withCommand("prs", {
    canvas: createCanvasModule(),
    getAvatarUrl: async () => null
  }, async command => {
    await command.onStart({
      api,
      event: { senderID: "1", threadID: "thread", messageID: "source" },
      usersData: usersData()
    });
  });
  assert.equal(api.messages.length, 1);
  assert.match(api.messages[0].payload, /No suitable partner/i);
});

test("concurrent prs invocations use unique output files", async () => {
  const api = createApi({ threadInfo: prsThreadInfo, callbackEnabled: false });
  await withCommand("prs", {
    canvas: createCanvasModule(),
    getAvatarUrl: async id => `/missing-avatar-${id}.jpg`
  }, async command => {
    await Promise.all([1, 2].map(() => command.onStart({
      api,
      event: { senderID: "1", threadID: "thread", messageID: "source" },
      usersData: usersData()
    })));
  });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(api.messages.length, 2);
  assert.ok(api.messages.every(message => message.attachmentBytes?.length));
  assert.notEqual(api.messages[0].outputPath, api.messages[1].outputPath);
  assert.ok(api.messages.every(message => !fs.existsSync(message.outputPath)));
});

test("avatar cache writes are unique and atomically published under concurrency", async () => {
  const helperPath = path.join(botRoot, "hoon/customApi/getAvatarUrl.js");
  const originalLoad = Module._load;
  const stored = new Map();
  const temporaryWrites = [];
  let responseNumber = 0;
  const actualFs = require("node:fs");
  const fsMock = {
    ...actualFs,
    promises: {
      ...actualFs.promises,
      mkdir: async () => {},
      writeFile: async (filename, data) => {
        temporaryWrites.push(filename);
        stored.set(filename, Buffer.from(data));
      },
      rename: async (from, to) => {
        stored.set(to, stored.get(from));
        stored.delete(from);
      },
      unlink: async filename => { stored.delete(filename); }
    }
  };
  Module._load = function (request, parent, isMain) {
    if (parent?.filename === helperPath && request === "fs") return fsMock;
    if (parent?.filename === helperPath && request === "axios") {
      return {
        get: async () => ({ data: Buffer.from(`avatar-${++responseNumber}`) })
      };
    }
    return originalLoad.call(this, request, parent, isMain);
  };
  delete require.cache[helperPath];
  const originalConsoleError = console.error;
  console.error = () => {};
  try {
    const { getAvatarUrl } = require(helperPath);
    const results = await Promise.all([
      getAvatarUrl("123"),
      getAvatarUrl("123")
    ]);
    assert.equal(results[0], results[1]);
    assert.equal(new Set(temporaryWrites).size, 2);
    assert.ok(temporaryWrites.every(filename => filename.endsWith(".tmp")));
    assert.equal(stored.size, 1);
    assert.ok(stored.has(results[0]));
    assert.equal(await getAvatarUrl("../unsafe"), null);
    assert.equal(responseNumber, 2);
  } finally {
    console.error = originalConsoleError;
    Module._load = originalLoad;
    delete require.cache[helperPath];
  }
});

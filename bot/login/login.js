// set bash title
process.stdout.write(
  "\x1b]2;Goat Bot V2 - Made by NTKhang Fixed by Hoon \x1b\x5c"
);
const defaultRequire = require;

global.notifiedThreads = global.notifiedThreads || {};
const NOTIFIED_THREAD_TTL = 30 * 60 * 1000;

if (global.notifiedThreadsCleanupTimer) {
  clearTimeout(global.notifiedThreadsCleanupTimer);
  global.notifiedThreadsCleanupTimer = null;
}

function scheduleNotifiedThreadsCleanup() {
  if (global.notifiedThreadsCleanupTimer)
    return;

  let nextExpiry = Infinity;
  for (const timestamp of Object.values(global.notifiedThreads))
    nextExpiry = Math.min(nextExpiry, timestamp + NOTIFIED_THREAD_TTL);

  if (!Number.isFinite(nextExpiry))
    return;

  global.notifiedThreadsCleanupTimer = setTimeout(() => {
    global.notifiedThreadsCleanupTimer = null;
    const now = Date.now();

    for (const [threadID, timestamp] of Object.entries(global.notifiedThreads)) {
      if (now - timestamp >= NOTIFIED_THREAD_TTL)
        delete global.notifiedThreads[threadID];
    }

    scheduleNotifiedThreadsCleanup();
  }, Math.max(0, nextExpiry - Date.now()));

  global.notifiedThreadsCleanupTimer.unref?.();
}

scheduleNotifiedThreadsCleanup();
if (global.notifiedThreadsCleanup) {
  process.off("exit", global.notifiedThreadsCleanup);
}
global.notifiedThreadsCleanup = () => {
  if (global.notifiedThreadsCleanupTimer) {
    clearTimeout(global.notifiedThreadsCleanupTimer);
    global.notifiedThreadsCleanupTimer = null;
  }
  process.off("exit", global.notifiedThreadsCleanup);
  global.notifiedThreadsCleanup = null;
};
process.once("exit", global.notifiedThreadsCleanup);

function decode(text) {
  text = Buffer.from(text, "hex").toString("utf-8");
  text = Buffer.from(text, "hex").toString("utf-8");
  text = Buffer.from(text, "base64").toString("utf-8");
  return text;
}

const gradient = defaultRequire("gradient-string");
const axios = defaultRequire("axios");
const path = defaultRequire("path");
const readline = defaultRequire("readline");
const fs = defaultRequire("fs-extra");
const toptp = defaultRequire("totp-generator");
const login = require("@cexy/wonfca");
const qr = new (defaultRequire("qrcode-reader"))();
const Canvas = defaultRequire("canvas");
const https = defaultRequire("https");
const {
  logMqttDiagnostic,
  summarizeMqttPacket
} = defaultRequire("../../utils/mqttDiagnostics");
const { canActivateRuntime } = defaultRequire(
  "../../scripts/utils/runtimeRole"
);
const {
  createRuntimeThreadAuthorization
} = defaultRequire("../../scripts/utils/runtimeThreadAuthorization");
const activeThreads = defaultRequire("../../scripts/utils/activeThreads");
const runtimeThreadAuthorization = createRuntimeThreadAuthorization({
  canActivate: canActivateRuntime,
  activeThreads,
  getRoleVersion: () => JSON.stringify([
    [...new Set(
      (Array.isArray(global.GoatBot?.config?.adminBot)
        ? global.GoatBot.config.adminBot
        : []).map(String)
    )].sort(),
    [...new Set(
      (Array.isArray(global.GoatBot?.config?.ownerBot)
        ? global.GoatBot.config.ownerBot
        : []).map(String)
    )].sort()
  ])
});

function logDiagnostic(prefix, message) {
  const instanceId =
    global.__diagProcessInstanceId || "unknown";

  console.log(
    `[${prefix}] pid=${process.pid} instance=${instanceId} timestamp=${new Date().toISOString()} ${message}`
  );
}

const mqtt = defaultRequire(
  require.resolve("mqtt", {
    paths: [require.resolve("@cexy/wonfca")]
  })
);
const mqttEmitPatchKey = Symbol.for("hoon-tessa.mqtt-emit-patch");
if (!mqtt.Client.prototype[mqttEmitPatchKey]) {
  const originalMqttEmit = mqtt.Client.prototype.emit;
  mqtt.Client.prototype.emit = function (event, ...args) {
    if (this.options?.clientId === "mqttwsclient") {
      if (event === "connect") {
        logMqttDiagnostic("mqtt_connected", {
          connected: Boolean(this.connected)
        });
      } else if (event === "message") {
        logMqttDiagnostic(
          "mqtt_packet_received",
          summarizeMqttPacket(args[0], args[1])
        );
      } else if (["error", "close", "disconnect"].includes(event)) {
        logMqttDiagnostic("mqtt_connection_event", {
          event,
          connected: Boolean(this.connected)
        });
      }
    }

    return originalMqttEmit.call(this, event, ...args);
  };
  Object.defineProperty(mqtt.Client.prototype, mqttEmitPatchKey, {
    value: true,
    configurable: false
  });
}
const mqttSubscribePatchKey = Symbol.for("hoon-tessa.mqtt-subscribe-patch");
if (!mqtt.Client.prototype[mqttSubscribePatchKey]) {
  const originalMqttSubscribe = mqtt.Client.prototype.subscribe;
  mqtt.Client.prototype.subscribe = function (...args) {
    if (this.options?.clientId === "mqttwsclient") {
      const topics = args[0];
      const topicNames = Array.isArray(topics)
        ? topics.map(topic =>
          typeof topic === "string" ? topic : Object.keys(topic || {})
        ).flat()
        : typeof topics === "string"
          ? [topics]
          : Object.keys(topics || {});
      const callbackIndex = args.findLastIndex(
        argument => typeof argument === "function"
      );

      logMqttDiagnostic("mqtt_subscribe_requested", {
        topics: topicNames
      });

      if (callbackIndex !== -1) {
        const callback = args[callbackIndex];
        args[callbackIndex] = function (error, granted) {
          logMqttDiagnostic("mqtt_subscribe_ack", {
            topics: topicNames,
            error: error ? String(error.message || error) : null,
            granted: Array.isArray(granted)
              ? granted.map(item => ({
                topic: item.topic,
                qos: item.qos
              }))
              : null
          });
          return callback.apply(this, arguments);
        };
      }
    }

    return originalMqttSubscribe.apply(this, args);
  };
  Object.defineProperty(mqtt.Client.prototype, mqttSubscribePatchKey, {
    value: true,
    configurable: false
  });
}

async function runTokensViaAPI(
  email,
  password,
  twoFactor,
  apiBaseUrl,
  reason
) {
  logDiagnostic(
    "DIAG-TOKENAPI",
    `entered reason=${reason}`
  );

  let outcome = "threw";
  try {
    const result = await login.tokensViaAPI(
      email,
      password,
      twoFactor,
      apiBaseUrl
    );
    outcome = "returned";
    return result;
  } finally {
    logDiagnostic(
      "DIAG-TOKENAPI",
      `exited reason=${reason} outcome=${outcome}`
    );
  }
}

async function getName(userID) {
  try {
    const user = await axios.post(
      `https://www.facebook.com/api/graphql/?q=${`node(${userID}){name}`}`
    );
    return user.data[userID].name;
  } catch (error) {
    return null;
  }
}

function compareVersion(version1, version2) {
  const v1 = version1.split(".");
  const v2 = version2.split(".");
  for (let i = 0; i < 3; i++) {
    if (parseInt(v1[i]) > parseInt(v2[i])) return 1;
    if (parseInt(v1[i]) < parseInt(v2[i])) return -1;
  }
  return 0;
}

const { writeFileSync, readFileSync, existsSync, watch } = require("fs-extra");
const handlerWhenListenHasError = require("./handlerWhenListenHasError.js");
const checkLiveCookie = require("./checkLiveCookie.js");
const { callbackListenTime, storage5Message } = global.GoatBot;
const {
  log,
  logColor,
  getPrefix,
  createOraDots,
  jsonStringifyColor,
  getText,
  convertTime,
  colors,
  randomString,
} = global.utils;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const currentVersion = require(`${process.cwd()}/package.json`).version;

/* =========================================================
 * ADVANCED LOGIN HEALTH SYSTEM
 * ======================================================= */

const LOGIN_HEALTH_DIR =
  path.join(
    process.cwd(),
    "data",
    "login-health"
  );

const LOGIN_HEALTH_FILE =
  path.join(
    LOGIN_HEALTH_DIR,
    "status.json"
  );

const LOGIN_BACKUP_DIR =
  path.join(
    LOGIN_HEALTH_DIR,
    "backups"
  );

const MAX_LOGIN_BACKUPS = 5;

const LOGIN_CONTEXT_FILE =
  path.join(
    LOGIN_HEALTH_DIR,
    "login-context.json"
  );

const MAX_BACKUP_RECOVERY_TRIES =
  MAX_LOGIN_BACKUPS;

function ensureLoginHealthDirs() {
  try {
    fs.ensureDirSync(LOGIN_HEALTH_DIR);
    fs.ensureDirSync(LOGIN_BACKUP_DIR);
  } catch (err) {
    console.warn(
      "[LOGIN HEALTH] Could not create directories:",
      err.message
    );
  }
}

function readLoginContext() {
  ensureLoginHealthDirs();

  try {
    if (!existsSync(LOGIN_CONTEXT_FILE)) {
      return {};
    }

    const data = JSON.parse(
      readFileSync(
        LOGIN_CONTEXT_FILE,
        "utf8"
      )
    );

    return data &&
      typeof data === "object"
      ? data
      : {};
  } catch {
    return {};
  }
}


function saveLoginContext(data = {}) {
  ensureLoginHealthDirs();

  try {
    writeFileSync(
      LOGIN_CONTEXT_FILE,
      JSON.stringify(
        data,
        null,
        2
      )
    );

    return true;
  } catch (err) {
    log.warn(
      "LOGIN HEALTH",
      `Could not save login context: ${err.message}`
    );

    return false;
  }
}


function getStableLoginUserAgent(
  fallbackUserAgent
) {
  const context =
    readLoginContext();

  if (
    typeof context.userAgent === "string" &&
    context.userAgent.trim()
  ) {
    return context.userAgent.trim();
  }

  const userAgent =
    typeof fallbackUserAgent === "string" &&
    fallbackUserAgent.trim()
      ? fallbackUserAgent.trim()
      : null;

  if (!userAgent) {
    return null;
  }

  saveLoginContext({
    ...context,
    userAgent,
    createdAt:
      context.createdAt ||
      new Date().toISOString(),
    updatedAt:
      new Date().toISOString()
  });

  return userAgent;
}


function readLoginHealth() {
  ensureLoginHealthDirs();

  try {
    if (!existsSync(LOGIN_HEALTH_FILE)) {
      return {};
    }

    const data = JSON.parse(
      readFileSync(
        LOGIN_HEALTH_FILE,
        "utf8"
      )
    );

    return data &&
      typeof data === "object"
      ? data
      : {};
  } catch {
    return {};
  }
}

function saveLoginHealth(data) {
  ensureLoginHealthDirs();

  try {
    writeFileSync(
      LOGIN_HEALTH_FILE,
      JSON.stringify(
        data,
        null,
        2
      )
    );
  } catch (err) {
    log.warn(
      "LOGIN HEALTH",
      `Could not save login health: ${err.message}`
    );
  }
}

function updateLoginHealth(
  update = {}
) {
  const old =
    readLoginHealth();

  const data = {
    ...old,
    ...update,
    updatedAt:
      new Date().toISOString()
  };

  saveLoginHealth(data);

  return data;
}

function getLoginErrorText(
  error
) {
  try {
    if (!error) {
      return "unknown";
    }

    if (
      typeof error === "string"
    ) {
      return error;
    }

    const parts = [];

    if (error.message) {
      parts.push(error.message);
    }

    if (error.error) {
      parts.push(error.error);
    }

    if (error.code) {
      parts.push(error.code);
    }

    try {
      parts.push(
        JSON.stringify({
          name: error.name || null,
          message: error.message || null,
          error: error.error || null,
          code: error.code || null,
          status: error.status || error.statusCode || error.response?.statusCode || null,
          checkpointUrl: error.checkpointUrl || null
        })
      );
    } catch {}

    return (
      parts
        .filter(Boolean)
        .join(" ")
        .slice(0, 2000) ||
      String(error)
    );
  } catch {
    return "unknown";
  }
}

function classifyLoginError(
  error
) {
  const text =
    getLoginErrorText(error)
      .toLowerCase();

  if (
    text.includes("login_blocked") ||
    text.includes("login blocked")
  ) {
    return "login_blocked";
  }

  if (
    text.includes("not logged in")
  ) {
    return "not_logged_in";
  }

  if (
    text.includes("session expired") ||
    text.includes("invalid session")
  ) {
    return "session_expired";
  }

  if (
    text.includes("invalid cookie") ||
    text.includes("cookie expired")
  ) {
    return "cookie_invalid";
  }

  if (
    text.includes("checkpoint")
  ) {
    return "checkpoint";
  }

  if (
    text.includes("auth_error") ||
    text.includes("authentication")
  ) {
    return "authentication_error";
  }

  if (
    text.includes("connection closed")
  ) {
    return "connection_closed";
  }

  return "unknown";
}

function markLoginSuccess(
  source = "appState"
) {
  const old =
    readLoginHealth();

  updateLoginHealth({
    status: "healthy",

    source,

    lastSuccess:
      new Date().toISOString(),

    lastFailure:
      old.lastFailure || null,

    consecutiveFailures: 0,

    lastError: null,

    lastErrorType: null
  });
}

function markLoginFailure(
  error,
  source = "appState"
) {
  const old =
    readLoginHealth();

  const failures =
    Number(
      old.consecutiveFailures || 0
    ) + 1;

  updateLoginHealth({
    status: "failed",

    source,

    lastFailure:
      new Date().toISOString(),

    consecutiveFailures:
      failures,

    lastError:
      getLoginErrorText(error),

    lastErrorType:
      classifyLoginError(error)
  });
}

function backupCurrentAppState(
  reason = "manual"
) {
  ensureLoginHealthDirs();

  try {
    if (
      !dirAccount ||
      !existsSync(dirAccount)
    ) {
      return null;
    }

    const stat =
      fs.statSync(
        dirAccount
      );

    if (
      !stat.isFile() ||
      stat.size === 0
    ) {
      return null;
    }

    // Validate the current appState before creating a backup.
    // Only a real authentication cookie (c_user/i_user) makes
    // the appState eligible for login recovery.
    let currentAppState;

    try {
      currentAppState = JSON.parse(
        readFileSync(dirAccount, "utf8")
      );
    } catch {
      log.warn(
        "LOGIN HEALTH",
        "Skipping appState backup: invalid JSON."
      );
      return null;
    }

    if (
      !Array.isArray(currentAppState) ||
      currentAppState.length === 0
    ) {
      log.warn(
        "LOGIN HEALTH",
        "Skipping appState backup: invalid appState format."
      );
      return null;
    }

    const hasAuthCookie = currentAppState.some((cookie) => {
      const key = cookie?.key || cookie?.name;
      const value = cookie?.value;

      return (
        (key === "c_user" || key === "i_user") &&
        value &&
        String(value) !== "0" &&
        /^\d+$/.test(String(value)) &&
        parseInt(String(value), 10) > 0
      );
    });

    if (!hasAuthCookie) {
      log.warn(
        "LOGIN HEALTH",
        "Skipping appState backup: no valid c_user/i_user cookie."
      );
      return null;
    }

    const stamp =
      new Date()
        .toISOString()
        .replace(
          /[:.]/g,
          "-"
        );

    const destination =
      path.join(
        LOGIN_BACKUP_DIR,
        `appState-${reason}-${stamp}.json`
      );

    fs.copyFileSync(
      dirAccount,
      destination
    );

    const backups =
      fs.readdirSync(
        LOGIN_BACKUP_DIR
      )
        .map(name => ({
          name,
          path:
            path.join(
              LOGIN_BACKUP_DIR,
              name
            )
        }))
        .filter(item => {
          try {
            return fs
              .statSync(
                item.path
              )
              .isFile();
          } catch {
            return false;
          }
        })
        .sort(
          (a, b) =>
            fs
              .statSync(
                b.path
              )
              .mtimeMs -
            fs
              .statSync(
                a.path
              )
              .mtimeMs
        );

    for (
      const backup of
      backups.slice(
        MAX_LOGIN_BACKUPS
      )
    ) {
      try {
        fs.unlinkSync(
          backup.path
        );
      } catch {}
    }

    log.info(
      "LOGIN HEALTH",
      `AppState backup created: ${path.basename(destination)}`
    );

    return destination;

  } catch (err) {
    log.warn(
      "LOGIN HEALTH",
      `Backup failed: ${err.message}`
    );

    return null;
  }
}

function getLoginBackups() {
  ensureLoginHealthDirs();

  try {
    if (!existsSync(LOGIN_BACKUP_DIR)) {
      return [];
    }

    return fs
      .readdirSync(
        LOGIN_BACKUP_DIR
      )
      .map((name) => {
        const backupPath =
          path.join(
            LOGIN_BACKUP_DIR,
            name
          );

        try {
          const stat =
            fs.statSync(
              backupPath
            );

          return {
            name,
            path: backupPath,
            mtimeMs:
              stat.mtimeMs,
            size:
              stat.size
          };
        } catch {
          return null;
        }
      })
      .filter(
        (item) =>
          item &&
          item.size > 0 &&
          item.name.endsWith(".json")
      )
      .sort(
        (a, b) =>
          b.mtimeMs -
          a.mtimeMs
      )
      .slice(
        0,
        MAX_BACKUP_RECOVERY_TRIES
      );
  } catch (err) {
    log.warn(
      "LOGIN HEALTH",
      `Could not read appState backups: ${err.message}`
    );

    return [];
  }
}



function getNextValidBackupState(
  backupRecoveryQueue,
  facebookAccount
) {
  while (
    Array.isArray(backupRecoveryQueue) &&
    backupRecoveryQueue.length > 0
  ) {
    const backup =
      backupRecoveryQueue.shift();

    const backupState =
      readValidAppStateBackup(
        backup.path
      );

    if (!backupState) {
      log.warn(
        "LOGIN FACEBOOK",
        `Skipping invalid backup: ${backup.name}`
      );
      continue;
    }

    const filteredBackupState =
      filterKeysAppState(
        backupState
      );

    if (
      filteredBackupState.length === 0
    ) {
      log.warn(
        "LOGIN FACEBOOK",
        `Skipping empty backup: ${backup.name}`
      );
      continue;
    }

    if (
      facebookAccount?.i_user
    ) {
      pushI_user(
        filteredBackupState,
        facebookAccount.i_user
      );
    }

    return {
      backup,
      appState:
        filteredBackupState
    };
  }

  return null;
}


function readValidAppStateBackup(
  backupPath
) {
  try {
    const raw =
      readFileSync(
        backupPath,
        "utf8"
      );

    const parsed =
      JSON.parse(raw);

    if (
      !Array.isArray(parsed) ||
      parsed.length === 0
    ) {
      return null;
    }

    // A backup is usable only when it contains a real
    // authentication cookie. Device/browser cookies alone
    // are not enough for login recovery.
    const hasAuthCookie = parsed.some((cookie) => {
      const key = cookie?.key || cookie?.name;
      const value = cookie?.value;

      return (
        (key === "c_user" || key === "i_user") &&
        value &&
        String(value) !== "0" &&
        /^\d+$/.test(String(value)) &&
        parseInt(String(value), 10) > 0
      );
    });

    if (!hasAuthCookie) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

function printLoginHealth() {
  const data =
    readLoginHealth();

  logColor(
    "#f5ab00",
    createLine(
      "LOGIN HEALTH"
    )
  );

  log.info(
    "STATUS",
    data.status ||
      "unknown"
  );

  log.info(
    "LAST SUCCESS",
    data.lastSuccess ||
      "never"
  );

  log.info(
    "FAILURES",
    String(
      data.consecutiveFailures ||
      0
    )
  );

  if (
    data.lastErrorType
  ) {
    log.info(
      "LAST ERROR TYPE",
      data.lastErrorType
    );
  }

  if (
    data.lastFailure
  ) {
    log.info(
      "LAST FAILURE",
      data.lastFailure
    );
  }
}

function resetLoginHealth() {
  updateLoginHealth({
    status: "unknown",
    consecutiveFailures: 0,
    lastError: null,
    lastErrorType: null
  });
}

global.GoatBot.getLoginHealth =
  function() {
    return readLoginHealth();
  };

global.GoatBot.printLoginHealth =
  function() {
    printLoginHealth();
  };

global.GoatBot.backupAppState =
  function(reason = "manual") {
    return backupCurrentAppState(
      reason
    );
  };

global.GoatBot.resetLoginHealth =
  function() {
    resetLoginHealth();
  };

ensureLoginHealthDirs();



function centerText(text, length) {
  const width = process.stdout.columns;
  const leftPadding = Math.floor((width - (length || text.length)) / 2);
  const rightPadding = width - leftPadding - (length || text.length);
  const paddedString =
    " ".repeat(leftPadding > 0 ? leftPadding : 0) +
    text +
    " ".repeat(rightPadding > 0 ? rightPadding : 0);
  console.log(paddedString);
}

// logo
const maxWidth = process.stdout.columns;

const center = (str) => {
  const width = str.length;
  const padding = Math.max(0, Math.floor((maxWidth - width) / 2));
  return " ".repeat(padding) + str;
};

const title = [
  "████████╗ ███████╗ ███████╗ ███████╗  █████╗",
  "╚══██╔══╝ ██╔════╝ ██╔════╝ ██╔════╝ ██╔══██╗",
  "   ██║    █████╗   ███████╗ ███████╗ ███████║",
  "   ██║    ██╔══╝   ╚════██║ ╚════██║ ██╔══██║",
  "   ██║    ███████╗ ███████║ ███████║ ██║  ██║",
  "   ╚═╝    ╚══════╝ ╚══════╝ ╚══════╝ ╚═╝  ╚═╝"
];

console.log();

for (const line of title) {
  console.log(
    center(
      gradient(
        "#00F5FF",
        "#7A5CFF",
        "#FF4ECD",
        "#FF8A00"
      )(line)
    )
  );
}

console.log();

const botLogo = [
  "██████╗   ██████╗  ████████╗",
  "██╔══██╗ ██╔═══██╗ ╚══██╔══╝",
  "██████╔╝ ██║   ██║    ██║   ",
  "██╔══██╗ ██║   ██║    ██║   ",
  "██████╔╝ ╚██████╔╝    ██║   ",
  "╚═════╝   ╚═════╝     ╚═╝   "
];

const botWidth = Math.max(...botLogo.map(line => line.length));

for (const line of botLogo) {
  const fixedLine = line.padEnd(botWidth, " ");

  console.log(
    center(
      gradient(
        "#00F5FF",
        "#7A5CFF",
        "#FF4ECD",
        "#FF8A00"
      )(fixedLine)
    )
  );
}

console.log();

const BOX_WIDTH = 48;
const INNER_WIDTH = BOX_WIDTH - 2;

const boxLine = (content = "") => {
  const clean = String(content).slice(0, INNER_WIDTH);
  return "║" + clean.padEnd(INNER_WIDTH, " ") + "║";
};

const boxTop =
  "╔" + "═".repeat(INNER_WIDTH) + "╗";

const boxMiddle =
  "╠" + "═".repeat(INNER_WIDTH) + "╣";

const boxBottom =
  "╚" + "═".repeat(INNER_WIDTH) + "╝";

const infoBox = [
  boxTop,
  boxLine("              S Y S T E M   I N F O"),
  boxMiddle,
  boxLine(),
  boxLine("  ● VERSION     : " + currentVersion),
  boxLine("  ● STATUS      : ONLINE ✓"),
  boxLine("  ● LOGIN       : SUCCESS ✓"),
  boxLine("  ● COMMANDS    : LOADED ✓"),
  boxLine("  ● EVENTS      : ACTIVE ✓"),
  boxLine("  ● PLATFORM    : FACEBOOK"),
  boxLine(),
  boxLine("  OWNER         : HOON"),
  boxLine("  DEVELOPER     : HOON"),
  boxLine(),
  boxBottom
];

for (const line of infoBox) {
  console.log(
    center(
      gradient(
        "#00F5FF",
        "#7A5CFF",
        "#FF4ECD"
      )(line)
    )
  );
}

console.log();

const status =
  "✦  T E S S A   B O T   O N L I N E  ✓  ✦";

console.log(
  center(
    gradient(
      "#00F5FF",
      "#7A5CFF",
      "#FF4ECD"
    )(status)
  )
);

console.log();

const subTitle =
  `HOON TESSA BOT@${currentVersion} - Advanced Messenger Bot`;

console.log(
  center(
    gradient(
      "#9F98E8",
      "#AFF6CF"
    )(subTitle)
  )
);

console.log();

const release =
  "◆  HOON TESSA BOT  •  PREMIUM EDITION  ◆";

console.log(
  center(
    gradient(
      "#FF8A00",
      "#FF4ECD",
      "#7A5CFF"
    )(release)
  )
);

console.log();

let widthConsole = process.stdout.columns;
if (widthConsole > 50) widthConsole = 50;

function createLine(content, isMaxWidth = false) {
  if (!content)
    return Array(isMaxWidth ? process.stdout.columns : widthConsole)
      .fill("─")
      .join("");
  else {
    content = ` ${content.trim()} `;
    const lengthContent = content.length;
    const lengthLine = isMaxWidth
      ? process.stdout.columns - lengthContent
      : widthConsole - lengthContent;
    let left = Math.floor(lengthLine / 2);
    if (left < 0 || isNaN(left)) left = 0;
    const lineOne = Array(left).fill("─").join("");
    return lineOne + content + lineOne;
  }
}

const character = createLine();

const clearLines = (n) => {
  for (let i = 0; i < n; i++) {
    const y = i === 0 ? null : -1;
    process.stdout.moveCursor(0, y);
    process.stdout.clearLine(1);
  }
  process.stdout.cursorTo(0);
  process.stdout.write("");
};

async function input(prompt, isPassword = false) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  if (isPassword)
    rl.input.on("keypress", function () {
      const len = rl.line.length;
      readline.moveCursor(rl.output, -len, 0);
      readline.clearLine(rl.output, 1);
      for (let i = 0; i < len; i++) {
        rl.output.write("*");
      }
    });

  return new Promise((resolve) =>
    rl.question(prompt, (ans) => {
      rl.close();
      resolve(ans);
    })
  );
}

qr.readQrCode = async function (filePath) {
  const image = await Canvas.loadImage(filePath);
  const canvas = Canvas.createCanvas(image.width, image.height);
  const ctx = canvas.getContext("2d");
  ctx.drawImage(image, 0, 0);
  const data = ctx.getImageData(0, 0, image.width, image.height);
  let value;
  qr.callback = function (error, result) {
    if (error) throw error;
    value = result;
  };
  qr.decode(data);
  return value.result;
};

const { dirAccount } = global.client;
const { facebookAccount } = global.GoatBot.config;

// Persist configured User-Agent as stable login context.
// This makes the same User-Agent survive restarts and recovery attempts.
if (
  facebookAccount &&
  typeof facebookAccount.userAgent === "string" &&
  facebookAccount.userAgent.trim()
) {
  getStableLoginUserAgent(
    facebookAccount.userAgent
  );
}

function responseUptimeSuccess(req, res) {
  res.type("json").send({
    status: "success",
    uptime: process.uptime(),
    unit: "seconds",
  });
}

function responseUptimeError(req, res) {
  res.status(500).type("json").send({
    status: "error",
    uptime: process.uptime(),
    statusAccountBot: global.statusAccountBot,
  });
}

function checkAndTrimString(string) {
  if (typeof string == "string") return string.trim();
  return string;
}

function filterKeysAppState(appState) {
  if (!Array.isArray(appState)) return [];
  return appState.filter(
    (item) => item && item.key && item.value && item.key !== "x-referer"
  );
}

global.responseUptimeCurrent = responseUptimeSuccess;
global.responseUptimeSuccess = responseUptimeSuccess;
global.responseUptimeError = responseUptimeError;

global.statusAccountBot = "good";

let changeFbStateByCode = false;
let latestChangeContentAccount = fs.statSync(dirAccount).mtimeMs;
let dashBoardIsRunning = false;


/* =============================================================
 * API AUTH -> APPSTATE
 *
 * tokensViaAPI()
 *      ↓
 * loginViaAPI()
 *      ↓
 * Facebook cookies
 *      ↓
 * WonFCA AppState
 * ============================================================= */

async function getAppStateViaTokenAPI(account) {
  if (
    !account ||
    !account.email ||
    !account.password
  ) {
    throw new Error(
      "Facebook email/password are required for API login"
    );
  }

  const twoFactor =
    account.twoFactor ||
    account.two_factor ||
    account["2fa"] ||
    null;

  const apiBaseUrl =
    process.env.WONFCA_API_SERVER ||
    undefined;

  log.info(
    "API LOGIN",
    "Calling tokensViaAPI()..."
  );

  const result =
    await runTokensViaAPI(
      account.email,
      account.password,
      twoFactor,
      apiBaseUrl,
      "cookie_refresh"
    );

  if (
    !result ||
    result.status !== true
  ) {
    throw new Error(
      result?.message ||
      "tokensViaAPI login failed"
    );
  }

  if (
    !Array.isArray(result.cookies) ||
    result.cookies.length === 0
  ) {
    throw new Error(
      "tokensViaAPI returned no Facebook cookies"
    );
  }

  const state =
    result.cookies
      .filter(
        (cookie) =>
          cookie &&
          (cookie.key || cookie.name) &&
          cookie.value !== undefined &&
          cookie.value !== null
      )
      .map((cookie) => ({
        key:
          cookie.key ||
          cookie.name,
        value:
          String(cookie.value),
        domain:
          cookie.domain ||
          ".facebook.com",
        path:
          cookie.path ||
          "/"
      }));

  if (
    state.length === 0
  ) {
    throw new Error(
      "tokensViaAPI returned an empty AppState"
    );
  }

  if (
    account.i_user
  ) {
    pushI_user(
      state,
      account.i_user
    );
  }

  log.info(
    "API LOGIN",
    `tokensViaAPI succeeded${result.uid ? ` — UID=${result.uid}` : ""}`
  );

  return state;
}

async function getAppStateFromEmail(
  spin = { _start: () => {}, _stop: () => {} },
  facebookAccount
) {
  const {
    email,
    password,
    userAgent: configuredUserAgent,
    proxy
  } = facebookAccount;

  const userAgent =
    getStableLoginUserAgent(
      configuredUserAgent
    ) || configuredUserAgent;

  if (
    userAgent &&
    facebookAccount.userAgent !== userAgent
  ) {
    facebookAccount.userAgent = userAgent;
  }
  const getFbstate = require(process.env.NODE_ENV === "development"
    ? "./getFbstate1.dev.js"
    : "./getFbstate1.js");
  let code2FATemp;
  let appState;
  try {
    try {
      appState = await getFbstate(
        checkAndTrimString(email),
        checkAndTrimString(password),
        userAgent,
        proxy
      );
      spin._stop();
    } catch (err) {
      if (err.continue) {
        let tryNumber = 0;
        let isExit = false;

        await (async function submitCode(message) {
          if (message && isExit) {
            spin._stop();
            log.error("LOGIN FACEBOOK", message);
            process.exit();
          }

          if (message) {
            spin._stop();
            log.warn("LOGIN FACEBOOK", message);
          }

          if (facebookAccount["2FASecret"] && tryNumber == 0) {
            switch (
              [".png", ".jpg", ".jpeg"].some((i) =>
                facebookAccount["2FASecret"].endsWith(i)
              )
            ) {
              case true:
                code2FATemp = (
                  await qr.readQrCode(
                    `${process.cwd()}/${facebookAccount["2FASecret"]}`
                  )
                ).replace(/.*secret=(.*)&digits.*/g, "$1");
                break;
              case false:
                code2FATemp = facebookAccount["2FASecret"];
                break;
            }
          } else {
            spin._stop();
            code2FATemp = await input("> Enter 2FA code or secret: ");
            readline.moveCursor(process.stderr, 0, -1);
            readline.clearScreenDown(process.stderr);
          }

          const code2FA = isNaN(code2FATemp)
            ? toptp(
                code2FATemp
                  .normalize("NFD")
                  .toLowerCase()
                  .replace(/[\u0300-\u036f]/g, "")
                  .replace(/[đ|Đ]/g, (x) => (x == "đ" ? "d" : "D"))
                  .replace(/\(|\)|\,/g, "")
                  .replace(/ /g, "")
              )
            : code2FATemp;
          spin._start();
          try {
            appState = JSON.parse(JSON.stringify(await err.continue(code2FA)));
            appState = appState
              .map((item) => ({
                key: item.key,
                value: item.value,
                domain: item.domain,
                path: item.path,
                hostOnly: item.hostOnly,
                creation: item.creation,
                lastAccessed: item.lastAccessed,
              }))
              .filter((item) => item.key);
            spin._stop();
          } catch (err) {
            tryNumber++;
            if (!err.continue) isExit = true;
            await submitCode(err.message);
          }
        })(err.message);
      } else throw err;
    }
  } catch (err) {
    const loginMbasic = require(process.env.NODE_ENV === "development"
      ? "./loginMbasic.dev.js"
      : "./loginMbasic.js");
    if (facebookAccount["2FASecret"]) {
      switch (
        [".png", ".jpg", ".jpeg"].some((i) =>
          facebookAccount["2FASecret"].endsWith(i)
        )
      ) {
        case true:
          code2FATemp = (
            await qr.readQrCode(
              `${process.cwd()}/${facebookAccount["2FASecret"]}`
            )
          ).replace(/.*secret=(.*)&digits.*/g, "$1");
          break;
        case false:
          code2FATemp = facebookAccount["2FASecret"];
          break;
      }
    }

    appState = await loginMbasic({
      email,
      pass: password,
      twoFactorSecretOrCode: code2FATemp,
      userAgent,
      proxy,
    });

    appState = appState.map((item) => {
      item.key = item.name;
      delete item.name;
      return item;
    });
    appState = filterKeysAppState(appState);
  }

  global.GoatBot.config.facebookAccount["2FASecret"] = code2FATemp || "";
  writeFileSync(
    global.client.dirConfig,
    JSON.stringify(global.GoatBot.config, null, 2)
  );
  return appState;
}

function isNetScapeCookie(cookie) {
  if (typeof cookie !== "string") return false;
  return /(.+)\t(1|TRUE|true)\t([\w\/.-]*)\t(1|TRUE|true)\t\d+\t([\w-]+)\t(.+)/i.test(
    cookie
  );
}

function netScapeToCookies(cookieData) {
  const cookies = [];
  const lines = cookieData.split("\n");
  lines.forEach((line) => {
    if (line.trim().startsWith("#")) {
      return;
    }
    const fields = line
      .split("\t")
      .map((field) => field.trim())
      .filter((field) => field.length > 0);
    if (fields.length < 7) {
      return;
    }
    const cookie = {
      key: fields[5],
      value: fields[6],
      domain: fields[0],
      path: fields[2],
      hostOnly: fields[1] === "TRUE",
      creation: new Date(fields[4] * 1000).toISOString(),
      lastAccessed: new Date().toISOString(),
    };
    cookies.push(cookie);
  });
  return cookies;
}

function pushI_user(appState, value) {
  const iUser = value || facebookAccount.i_user;

  if (!iUser) return appState;

  const existing = appState.find((item) => item.key === "i_user");

  if (existing) {
    existing.value = String(iUser);
    return appState;
  }

  appState.push({
    key: "i_user",
    value: String(iUser),
    domain: "facebook.com",
    path: "/",
    hostOnly: false,
    creation: new Date().toISOString(),
    lastAccessed: new Date().toISOString(),
  });

  return appState;
}

let spin;

function safeLoginError(error) {
  if (!error) return "Unknown login error";
  if (typeof error === "string") return error.slice(0, 2000);

  const parts = [];

  if (error.message) parts.push(String(error.message));
  if (error.code) parts.push(`code=${String(error.code)}`);
  if (error.status || error.statusCode) {
    parts.push(`status=${String(error.status || error.statusCode)}`);
  }

  try {
    const response = error.response;
    if (response) {
      if (response.statusCode || response.status) {
        parts.push(
          `responseStatus=${String(response.statusCode || response.status)}`
        );
      }

      if (response.headers?.location) {
        parts.push(`location=${String(response.headers.location).slice(0, 300)}`);
      }
    }
  } catch {}

  return (parts.filter(Boolean).join(" ") || String(error)).slice(0, 2000);
}

async function getAppStateToLogin(loginWithEmail) {
  let appState = [];
  if (loginWithEmail)
    return await getAppStateFromEmail(undefined, facebookAccount);
  if (!existsSync(dirAccount))
    return log.error(
      "LOGIN FACEBOOK",
      getText("login", "notFoundDirAccount", colors.green(dirAccount))
    );
  const accountText = readFileSync(dirAccount, "utf8");

  try {
    const splitAccountText = accountText
      .replace(/\|/g, "\n")
      .split("\n")
      .map((i) => i.trim())
      .filter((i) => i);

    if (accountText.startsWith("EAAAA")) {
      try {
        spin = createOraDots(getText("login", "loginToken"));
        spin._start();
        appState = await require("./getFbstate.js")(accountText);
      } catch (err) {
        err.name = "TOKEN_ERROR";
        throw err;
      }
    } else {
      if (accountText.match(/^(?:\s*\w+\s*=\s*[^;]*;?)+/)) {
        spin = createOraDots(getText("login", "loginCookieString"));
        spin._start();
        appState = accountText
          .split(";")
          .map((i) => {
            const [key, value] = i.split("=");
            return {
              key: (key || "").trim(),
              value: (value || "").trim(),
              domain: "facebook.com",
              path: "/",
              hostOnly: true,
              creation: new Date().toISOString(),
              lastAccessed: new Date().toISOString(),
            };
          })
          .filter((i) => i.key && i.value && i.key != "x-referer");
      } else if (isNetScapeCookie(accountText)) {
        spin = createOraDots(getText("login", "loginCookieNetscape"));
        spin._start();
        appState = netScapeToCookies(accountText);
      } else if (
        (splitAccountText.length == 2 || splitAccountText.length == 3) &&
        !splitAccountText
          .slice(0, 2)
          .map((i) => i.trim())
          .some((i) => i.includes(" "))
      ) {
        global.GoatBot.config.facebookAccount.email = splitAccountText[0];
        global.GoatBot.config.facebookAccount.password = splitAccountText[1];
        if (splitAccountText[2]) {
          const code2FATemp = splitAccountText[2].replace(/ /g, "");
          global.GoatBot.config.facebookAccount["2FASecret"] = code2FATemp;
        }
        writeFileSync(
          global.client.dirConfig,
          JSON.stringify(global.GoatBot.config, null, 2)
        );
      } else {
        try {
          spin = createOraDots(getText("login", "loginCookieArray"));
          spin._start();
          appState = JSON.parse(accountText);
        } catch (err) {
          const error = new Error(`${path.basename(dirAccount)} is invalid`);
          error.name = "ACCOUNT_ERROR";
          throw error;
        }
        if (appState.some((i) => i.name))
          appState = appState.map((i) => {
            i.key = i.name;
            delete i.name;
            return i;
          });
        else if (!appState.some((i) => i.key)) {
          const error = new Error(`${path.basename(dirAccount)} is invalid`);
          error.name = "ACCOUNT_ERROR";
          throw error;
        }

        appState = appState
          .map((item) => ({
            ...item,
            domain: item.domain || "facebook.com",
            path: item.path || "/",
            hostOnly:
              typeof item.hostOnly === "boolean" ? item.hostOnly : false,
            creation: item.creation || new Date().toISOString(),
            lastAccessed: item.lastAccessed || new Date().toISOString(),
          }))
          .filter((i) => i.key && i.value && i.key !== "x-referer");
      }
    }
  } catch (err) {
    spin && spin._stop();
    let { email, password } = facebookAccount;
    if (err.name === "TOKEN_ERROR")
      log.err(
        "LOGIN FACEBOOK",
        getText(
          "login",
          "tokenError",
          colors.green("EAAAA..."),
          colors.green(dirAccount)
        )
      );
    else if (err.name === "COOKIE_INVALID")
      log.err("LOGIN FACEBOOK", getText("login", "cookieError"));

    if (!email || !password) {
      log.warn("LOGIN FACEBOOK", getText("login", "cannotFindAccount"));
      const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout,
      });
      const options = [
        getText("login", "chooseAccount"),
        getText("login", "chooseToken"),
        getText("login", "chooseCookieString"),
        getText("login", "chooseCookieArray"),
      ];
      let currentOption = 0;
      await new Promise((resolve) => {
        const character = ">";
        function showOptions() {
          rl.output.write(
            `\r${options
              .map((option, index) =>
                index === currentOption
                  ? colors.blueBright(`${character} (${index + 1}) ${option}`)
                  : `  (${index + 1}) ${option}`
              )
              .join("\n")}\u001B`
          );
          rl.write("\u001B[?25l");
        }
        rl.input.on("keypress", (_, key) => {
          if (key.name === "up") {
            currentOption =
              (currentOption - 1 + options.length) % options.length;
          } else if (key.name === "down") {
            currentOption = (currentOption + 1) % options.length;
          } else if (!isNaN(key.name)) {
            const number = parseInt(key.name);
            if (number >= 0 && number <= options.length)
              currentOption = number - 1;
            process.stdout.write("\033[1D");
          } else if (key.name === "enter" || key.name === "return") {
            rl.input.removeAllListeners("keypress");
            rl.close();
            clearLines(options.length + 1);
            showOptions();
            resolve();
          } else {
            process.stdout.write("\033[1D");
          }

          clearLines(options.length);
          showOptions();
        });
        showOptions();
      });

      rl.write("\u001B[?25h\n");
      clearLines(options.length + 1);
      log.info(
        "LOGIN FACEBOOK",
        getText("login", "loginWith", options[currentOption])
      );

      if (currentOption == 0) {
        email = await input(`${getText("login", "inputEmail")} `);
        password = await input(`${getText("login", "inputPassword")} `, true);
        const twoFactorAuth = await input(`${getText("login", "input2FA")} `);
        facebookAccount.email = email || "";
        facebookAccount.password = password || "";
        facebookAccount["2FASecret"] = twoFactorAuth || "";
        writeFileSync(
          global.client.dirConfig,
          JSON.stringify(global.GoatBot.config, null, 2)
        );
      } else if (currentOption == 1) {
        const token = await input(getText("login", "inputToken") + " ");
        writeFileSync(global.client.dirAccount, token);
      } else if (currentOption == 2) {
        const cookie = await input(getText("login", "inputCookieString") + " ");
        writeFileSync(global.client.dirAccount, cookie);
      } else {
        const cookie = await input(getText("login", "inputCookieArray") + " ");
        writeFileSync(
          global.client.dirAccount,
          JSON.stringify(JSON.parse(cookie), null, 2)
        );
      }
      return await getAppStateToLogin();
    }

    log.info("LOGIN FACEBOOK", getText("login", "loginPassword"));
    log.info(
      "ACCOUNT INFO",
      `Email: ${facebookAccount.email}, I_User: ${
        facebookAccount.i_user || "(empty)"
      }`
    );
    spin = createOraDots(getText("login", "loginPassword"));
    spin._start();

    try {
      appState = await getAppStateFromEmail(spin, facebookAccount);
      spin._stop();
    } catch (err) {
      spin._stop();
      log.err(
        "LOGIN FACEBOOK",
        getText("login", "loginError"),
        safeLoginError(err)
      );
      process.exit();
    }
  }
  return appState;
}

function stopListening(keyListen) {
  const callbackKeys = keyListen
    ? [keyListen]
    : Object.keys(callbackListenTime);
  keyListen = keyListen || callbackKeys.pop();

  return new Promise((resolve) => {
    let api = global.GoatBot.fcaApi;
    let settled = false;

    const cleanup = () => {
      if (settled) return;

      settled = true;

      for (const key of callbackKeys)
        delete callbackListenTime[key];
      if (keyListen)
        delete callbackListenTime[keyListen];

      resolve();
    };

    if (!api || typeof api.stopListening !== "function") return cleanup();

    const timer = setTimeout(cleanup, 1000);

    try {
      api.stopListening(() => {
        clearTimeout(timer);
        cleanup();
      });
    } catch (err) {
      clearTimeout(timer);
      cleanup();
    }
  });
}

function getFcaOptions() {
  const src = global.GoatBot.config.optionsFca || {};

  const options = {
    online: Boolean(src.online),
    selfListen: Boolean(src.selfListen),
    listenEvents: Boolean(src.listenEvents),
    updatePresence: Boolean(src.updatePresence),
    listenTyping: Boolean(src.listenTyping)
  };

  if (src.userAgent) {
    options.userAgent = src.userAgent;
  }

  if (typeof src.proxy === "string" && src.proxy) {
    options.proxy = src.proxy;
  }

  return options;
}

async function startBot(
  loginWithEmail = false,
  reason = "unspecified"
) {
  logDiagnostic(
    "DIAG-STARTBOT",
    `invoked reason=${reason}`
  );

  if (global.startBotRunning) {
    log.warn(
      "LOGIN FACEBOOK",
      "startBot already running, duplicate request ignored."
    );
    return;
  }

  global.startBotRunning = true;
  try {
    printLoginHealth();
    console.log(colors.hex("#f5ab00")(createLine("START LOGGING IN", true)));
    const currentVersion = require("../../package.json").version;
    const tooOldVersion =
      (
        await axios.get(
          "https://raw.githubusercontent.com/ntkhang03/Goat-Bot-V2-Storage/main/tooOldVersions.txt"
        )
      ).data || "0.0.0";

    if ([-1, 0].includes(compareVersion(currentVersion, tooOldVersion))) {
      log.err(
        "VERSION",
        getText("version", "tooOldVersion", colors.yellowBright("node update"))
      );
      process.exit();
    }

    if (global.GoatBot.Listening) await stopListening();

    log.info("LOGIN FACEBOOK", getText("login", "currentlyLogged"));

    let appState;

    /*
     * =============================================================
     * MAIN LOGIN FLOW
     *
     * 1. Saved AppState / account.txt
     * 2. Existing backup AppState
     * 3. Config email/password fallback
     *
     * Token API is intentionally NOT used as the primary login.
     * This prevents an external Token API outage (HTTP 530, etc.)
     * from blocking Facebook login.
     * =============================================================
     */

    let savedAppStateLoaded = false;

    /*
     * -------------------------------------------------------------
     * PRIMARY: existing saved AppState / account.txt
     * -------------------------------------------------------------
     */
    try {
      if (!existsSync(dirAccount)) {
        throw new Error(
          `Saved account file not found: ${dirAccount}`
        );
      }

      const accountText =
        readFileSync(
          dirAccount,
          "utf8"
        ).trim();

      if (!accountText) {
        throw new Error(
          "Saved account/AppState file is empty"
        );
      }

      /*
       * JSON AppState
       */
      try {
        let savedState =
          JSON.parse(accountText);

        if (Array.isArray(savedState)) {
          if (
            savedState.some(
              (item) =>
                item &&
                item.name
            )
          ) {
            savedState =
              savedState.map((item) => {
                item.key = item.name;
                delete item.name;
                return item;
              });
          }

          savedState =
            savedState
              .map((item) => ({
                ...item,
                domain:
                  item.domain ||
                  ".facebook.com",
                path:
                  item.path ||
                  "/",
                hostOnly:
                  typeof item.hostOnly === "boolean"
                    ? item.hostOnly
                    : false,
                creation:
                  item.creation ||
                  new Date().toISOString(),
                lastAccessed:
                  item.lastAccessed ||
                  new Date().toISOString()
              }))
              .filter(
                (item) =>
                  item &&
                  item.key &&
                  item.value &&
                  item.key !== "x-referer"
              );

          if (savedState.length > 0) {
            appState =
              savedState;

            savedAppStateLoaded =
              true;
          }
        }
      } catch {}

      /*
       * Cookie string
       */
      if (
        !savedAppStateLoaded &&
        /(?:^|;)\s*(c_user|xs|fr|datr|sb)=/i.test(
          accountText
        )
      ) {
        const cookieState =
          accountText
            .split(";")
            .map((part) => {
              const index =
                part.indexOf("=");

              if (index === -1)
                return null;

              const key =
                part
                  .slice(0, index)
                  .trim();

              const value =
                part
                  .slice(index + 1)
                  .trim();

              if (!key || !value)
                return null;

              return {
                key,
                value,
                domain:
                  ".facebook.com",
                path: "/",
                hostOnly: false,
                creation:
                  new Date().toISOString(),
                lastAccessed:
                  new Date().toISOString()
              };
            })
            .filter(
              (item) =>
                item &&
                item.key &&
                item.value &&
                item.key !== "x-referer"
            );

        if (cookieState.length > 0) {
          appState =
            cookieState;

          savedAppStateLoaded =
            true;
        }
      }

      /*
       * Netscape cookie file
       */
      if (
        !savedAppStateLoaded &&
        typeof isNetScapeCookie ===
          "function" &&
        isNetScapeCookie(accountText)
      ) {
        const netscapeState =
          netScapeToCookies(
            accountText
          );

        if (
          Array.isArray(netscapeState) &&
          netscapeState.length > 0
        ) {
          appState =
            netscapeState.filter(
              (item) =>
                item &&
                item.key &&
                item.value &&
                item.key !== "x-referer"
            );

          savedAppStateLoaded =
            appState.length > 0;
        }
      }

      /*
       * Legacy EAAAA token
       */
      if (
        !savedAppStateLoaded &&
        accountText.startsWith("EAAAA")
      ) {
        try {
          const legacyState =
            await getAppStateToLogin(false);

          if (
            Array.isArray(legacyState) &&
            legacyState.length > 0
          ) {
            appState =
              filterKeysAppState(
                legacyState
              );

            savedAppStateLoaded =
              appState.length > 0;
          }
        } catch (legacyError) {
          log.warn(
            "LOGIN FACEBOOK",
            `Legacy AppState recovery failed: ${
              legacyError?.message ||
              legacyError
            }`
          );
        }
      }

      if (!savedAppStateLoaded) {
        throw new Error(
          "No valid saved AppState found"
        );
      }

      appState =
        filterKeysAppState(
          appState
        );

      if (
        !Array.isArray(appState) ||
        appState.length === 0
      ) {
        throw new Error(
          "Saved AppState is empty after filtering"
        );
      }

      if (
        facebookAccount.i_user &&
        typeof pushI_user === "function"
      ) {
        pushI_user(
          appState,
          facebookAccount.i_user
        );
      }

      log.info(
        "LOGIN FACEBOOK",
        `Saved AppState loaded successfully (${appState.length} cookies)`
      );

    } catch (savedStateError) {
      log.warn(
        "LOGIN FACEBOOK",
        `Saved AppState unavailable: ${
          savedStateError?.message ||
          savedStateError
        }`
      );

      /*
       * Leave appState empty.
       * The existing WonFCA login callback will continue through:
       *
       * Backup AppState
       *       ↓
       * Config email/password
       */
      appState = [];
    }

    changeFbStateByCode = true;

    appState = filterKeysAppState(appState);

    if (facebookAccount.i_user) pushI_user(appState, facebookAccount.i_user);

    try {
      writeFileSync(dirAccount, JSON.stringify(appState, null, 2));
    } catch (err) {
      log.warn(
        "LOGIN FACEBOOK",
        "Failed to save updated appState to file:",
        err.message
      );
    }

    setTimeout(() => (changeFbStateByCode = false), 1000);

    // ——————————————————— LOGIN ———————————————————— //
    await new Promise((resolveLogin) => {
      let passwordFallbackUsed = false;
      let backupRecoveryUsed = false;

      /*
       * Backup AppState is available for every login mode.
       * API -> Saved AppState -> Backup AppState -> Config credentials
       */
      let backupRecoveryQueue =
        getLoginBackups();

      (function loginBot(appState) {
        global.GoatBot.commands = new Map();
        global.GoatBot.eventCommands = new Map();
        global.GoatBot.aliases = new Map();
        global.GoatBot.onChat = [];
        global.GoatBot.onEvent = [];
        global.GoatBot.onReply = new Map();
        global.GoatBot.onReaction = new Map();
        clearInterval(global.intervalRestartListenMqtt);
        delete global.intervalRestartListenMqtt;

        if (facebookAccount.i_user)
          pushI_user(appState, facebookAccount.i_user);

        let isSendNotiErrorMessage = false;

        login(
          { appState },
          getFcaOptions(),
          async function (error, api) {
            spin ? spin._stop() : null;

            if (error) {
              markLoginFailure(
                error,
                loginWithEmail
                  ? "email_password"
                  : "appState"
              );
              // ================= BACKUP APPSTATE RECOVERY =================
              if (
                backupRecoveryQueue.length > 0
              ) {
                const nextBackup =
                  getNextValidBackupState(
                    backupRecoveryQueue,
                    facebookAccount
                  );

                if (
                  nextBackup
                ) {
                  backupRecoveryUsed = true;

                  log.warn(
                    "LOGIN FACEBOOK",
                    `Saved appState failed. Trying backup: ${nextBackup.backup.name}`
                  );

                  loginBot(
                    nextBackup.appState
                  );

                  return;
                }
              }
              // ================= END BACKUP RECOVERY =================

              // ================= CONFIG EMAIL/PASSWORD FALLBACK =================
              /*
               * Final fallback:
               *
               * API
               *   ↓
               * Saved AppState
               *   ↓
               * Backup AppState
               *   ↓
               * config.json email/password
               */
              if (
                !passwordFallbackUsed &&
                facebookAccount &&
                facebookAccount.email &&
                facebookAccount.password
              ) {
                passwordFallbackUsed = true;

                log.warn(
                  "LOGIN FACEBOOK",
                  "AppState and backup AppState failed. Trying config email/password fallback..."
                );

                try {
                  const freshAppState =
                    await getAppStateFromEmail(
                      undefined,
                      facebookAccount
                    );

                  const filteredFreshState =
                    filterKeysAppState(
                      freshAppState
                    );

                  if (
                    !Array.isArray(
                      filteredFreshState
                    ) ||
                    filteredFreshState.length === 0
                  ) {
                    throw new Error(
                      "Config email/password returned an empty AppState"
                    );
                  }

                  // A non-empty AppState is NOT enough to prove
                  // that Facebook authentication succeeded.
                  // Require a real c_user cookie before continuing.
                  const freshCookieNames = filteredFreshState
                    .map(item => item.key || item.name)
                    .filter(Boolean);

                  const freshCUser = filteredFreshState.find(
                    item =>
                      (item.key === "c_user" || item.name === "c_user") &&
                      String(item.value || "").trim()
                  );

                  if (!freshCUser) {
                    throw new Error(
                      `Config email/password returned no authenticated c_user cookie. Cookies: ${freshCookieNames.join(", ")}`
                    );
                  }

                  if (
                    facebookAccount.i_user
                  ) {
                    pushI_user(
                      filteredFreshState,
                      facebookAccount.i_user
                    );
                  }

                  log.info(
                    "LOGIN FACEBOOK",
                    `Config email/password fallback succeeded (${filteredFreshState.length} cookies, c_user verified)`
                  );

                  loginBot(
                    filteredFreshState
                  );

                  return;

                } catch (passwordError) {
                  log.err(
                    "LOGIN FACEBOOK",
                    "Config email/password fallback failed",
                    passwordError?.message ||
                      passwordError
                  );
                }
              }
              // ================= END CONFIG FALLBACK =================

              markLoginFailure(
                error?.message ||
                error?.error ||
                error?.errorDescription ||
                String(error || "Unknown login error")
              );

              log.err("LOGIN FACEBOOK", getText("login", "loginError"), error);
              global.statusAccountBot = "can't login";

              if (global.GoatBot.config.dashBoard?.enable == true) {
                try {
                  if (!dashBoardIsRunning) {
                    await require("../../dashboard/app.js")(null);
                    dashBoardIsRunning = true;
                    log.info(
                      "DASHBOARD",
                      getText("login", "openDashboardSuccess")
                    );
                  }
                } catch (err) {
                  log.err(
                    "DASHBOARD",
                    getText("login", "openDashboardError"),
                    err
                  );
                }
                resolveLogin();
                return;
              } else {
                process.exit(2);
              }
            }

            markLoginSuccess(
              loginWithEmail
                ? "email_password"
                : backupRecoveryUsed
                  ? "backup_recovery"
                  : passwordFallbackUsed
                    ? "email_password_fallback"
                    : "appState"
            );

            if (
              backupRecoveryUsed
            ) {
              try {
                const recoveredState =
                  filterKeysAppState(
                    api.getAppState()
                  );

                if (
                  recoveredState.length > 0
                ) {
                  if (
                    facebookAccount.i_user
                  ) {
                    pushI_user(
                      recoveredState,
                      facebookAccount.i_user
                    );
                  }

                  writeFileSync(
                    dirAccount,
                    JSON.stringify(
                      recoveredState,
                      null,
                      2
                    )
                  );

                  log.info(
                    "LOGIN FACEBOOK",
                    "Backup appState recovered successfully and restored as the main appState."
                  );
                }
              } catch (err) {
                log.warn(
                  "LOGIN FACEBOOK",
                  `Backup login succeeded but restore failed: ${err.message}`
                );
              }
            }

            backupCurrentAppState(
              "login-success"
            );

            global.GoatBot.fcaApi = api;

            // ================= THREAD INFO FALLBACK =================
            // Bot-side protection for broken/incomplete won-fca getThreadInfo().
            if (
              api &&
              typeof api.getThreadInfo === "function" &&
              typeof api.getThreadList === "function" &&
              !api.__hoonThreadInfoFallback
            ) {
              const originalGetThreadInfo = api.getThreadInfo.bind(api);

              api.getThreadInfo = async function (threadID, callback) {
                const ids = Array.isArray(threadID)
                  ? threadID.map(String)
                  : [String(threadID)];

                const finish = (err, data) => {
                  if (typeof callback === "function") {
                    callback(err, data);
                    return;
                  }

                  if (err) {
                    throw err;
                  }

                  return data;
                };

                // First use the real FCA implementation.
                try {
                  const result = await originalGetThreadInfo(threadID);

                  const hasUsefulInfo = (info) =>
                    info &&
                    typeof info === "object" &&
                    (
                      info.threadName ||
                      info.name ||
                      Array.isArray(info.participantIDs)
                    );

                  const valid = Array.isArray(result)
                    ? result.every(hasUsefulInfo)
                    : hasUsefulInfo(result);

                  if (valid) {
                    return finish(null, result);
                  }
                } catch {
                  console.log("[THREAD-INFO FALLBACK] getThreadInfo failed");
                }

                // Fallback: getThreadList()
                try {
                  const threads = await api.getThreadList(
                    100,
                    null,
                    ["INBOX"]
                  );

                  const list = Array.isArray(threads) ? threads : [];

                  const buildInfo = (thread) => {
                    if (!thread) {
                      return null;
                    }

                    const tid = String(
                      thread.threadID ||
                      thread.threadId ||
                      thread.id ||
                      ""
                    );

                    if (!tid) {
                      return null;
                    }

                    const participants = Array.isArray(thread.participants)
                      ? thread.participants
                      : [];

                    let participantIDs = [];

                    if (Array.isArray(thread.participantIDs)) {
                      participantIDs = thread.participantIDs.map(String);
                    } else if (participants.length) {
                      participantIDs = participants
                        .map((p) => p?.userID ?? p?.id ?? p?.userId)
                        .filter(Boolean)
                        .map(String);
                    }

                    return {
                      ...thread,

                      threadID: tid,

                      threadName:
                        thread.threadName ??
                        thread.name ??
                        null,

                      name:
                        thread.name ??
                        thread.threadName ??
                        null,

                      participantIDs,

                      userInfo:
                        thread.userInfo ||
                        Object.fromEntries(
                          participants
                            .map((p) => {
                              const uid = p?.userID ?? p?.id ?? p?.userId;
                              return uid
                                ? [String(uid), p]
                                : null;
                            })
                            .filter(Boolean)
                        ),

                      adminIDs: Array.isArray(thread.adminIDs)
                        ? thread.adminIDs.map(String)
                        : [],

                      isGroup:
                        thread.isGroup ??
                        thread.threadType === 2 ??
                        false
                    };
                  };

                  const found = list
                    .filter((thread) =>
                      ids.includes(
                        String(
                          thread?.threadID ||
                          thread?.threadId ||
                          thread?.id ||
                          ""
                        )
                      )
                    )
                    .map(buildInfo)
                    .filter(Boolean);

                  if (!found.length) {
                    return finish(
                      new Error(
                        `Thread ${ids.join(", ")} not found in getThreadList()`
                      ),
                      null
                    );
                  }

                  if (Array.isArray(threadID)) {
                    const output = Object.fromEntries(
                      found.map((info) => [info.threadID, info])
                    );

                    return finish(null, output);
                  }

                  return finish(null, found[0]);
                } catch (error) {
                  console.log("[THREAD-INFO FALLBACK] getThreadList failed");

                  return finish(error, null);
                }
              };

              api.__hoonThreadInfoFallback = true;
            }
            // ================= END THREAD INFO FALLBACK =================

            log.info("LOGIN FACEBOOK", getText("login", "loginSuccess"));

            // 📌 SAFE REFRESH COOKIE TIMER
            if (
              !isNaN(facebookAccount.intervalGetNewCookie) &&
              facebookAccount.intervalGetNewCookie > 0
            ) {
              if (facebookAccount.email && facebookAccount.password) {
                log.info(
                  "REFRESH COOKIE",
                  getText(
                    "login",
                    "refreshCookieAfter",
                    convertTime(
                      facebookAccount.intervalGetNewCookie * 60 * 1000,
                      true
                    )
                  )
                );

                if (global.refreshCookieTimer) {
                  clearTimeout(global.refreshCookieTimer);
                  global.refreshCookieTimer = null;
                }

                const refreshCookie = async () => {
                  try {
                    log.info(
                      "REFRESH COOKIE",
                      getText("login", "refreshCookie")
                    );

                    const newAppState =
                      await getAppStateViaTokenAPI(
                        facebookAccount
                      );

                    if (facebookAccount.i_user)
                      pushI_user(newAppState, facebookAccount.i_user);

                    changeFbStateByCode = true;

                    writeFileSync(
                      dirAccount,
                      JSON.stringify(filterKeysAppState(newAppState), null, 2)
                    );

                    setTimeout(() => {
                      changeFbStateByCode = false;
                    }, 1000);

                    log.info(
                      "REFRESH COOKIE",
                      getText("login", "refreshCookieSuccess")
                    );

                    global.refreshCookieTimer = null;

                    return startBot(false, "cookie_refresh");
                  } catch (err) {
                    log.err(
                      "REFRESH COOKIE",
                      getText("login", "refreshCookieError"),
                      err.message,
                      err
                    );

                    global.refreshCookieTimer = setTimeout(
                      refreshCookie,
                      facebookAccount.intervalGetNewCookie * 60 * 1000
                    );
                  }
                };

                global.refreshCookieTimer = setTimeout(
                  refreshCookie,
                  facebookAccount.intervalGetNewCookie * 60 * 1000
                );
              } else {
                log.warn(
                  "REFRESH COOKIE",
                  getText("login", "refreshCookieWarning")
                );
              }
            }



            let hasBanned = false;
            global.botID = api.getCurrentUserID();
            logColor("#f5ab00", createLine("BOT INFO"));
            log.info("NODE VERSION", process.version);
            log.info("PROJECT VERSION", currentVersion);
            log.info(
              "BOT ID",
              `${global.botID} - ${await getName(global.botID)}`
            );
            log.info("PREFIX", global.GoatBot.config.prefix);
            log.info("LANGUAGE", global.GoatBot.config.language);
            log.info(
              "BOT NICK NAME",
              global.GoatBot.config.nickNameBot || "GOAT BOT"
            );

            // ———————————————————— GBAN ————————————————————— //
            let dataGban;
            try {
              const item = await axios.get(
                "https://raw.githubusercontent.com/Savage-Army/gban/refs/heads/main/gban.json"
              );
              dataGban = item.data;

              const botID = api.getCurrentUserID();
              if (dataGban.hasOwnProperty(botID)) {
                if (!dataGban[botID].toDate) {
                  log.err(
                    "GBAN",
                    getText(
                      "login",
                      "gbanMessage",
                      dataGban[botID].date,
                      dataGban[botID].reason,
                      dataGban[botID].date
                    )
                  );
                  hasBanned = true;
                } else {
                  const currentDate = new Date(
                    (
                      await axios.get(
                        "http://worldtimeapi.org/api/timezone/UTC"
                      )
                    ).data.utc_datetime
                  ).getTime();
                  if (currentDate < new Date(dataGban[botID].date).getTime()) {
                    log.err(
                      "GBAN",
                      getText(
                        "login",
                        "gbanMessage",
                        dataGban[botID].date,
                        dataGban[botID].reason,
                        dataGban[botID].date,
                        dataGban[botID].toDate
                      )
                    );
                    hasBanned = true;
                  }
                }
              }

              for (const idad of global.GoatBot.config.adminBot) {
                if (dataGban.hasOwnProperty(idad)) {
                  if (!dataGban[idad].toDate) {
                    log.err(
                      "GBAN",
                      getText(
                        "login",
                        "gbanMessage",
                        dataGban[idad].date,
                        dataGban[idad].reason,
                        dataGban[idad].date
                      )
                    );
                    hasBanned = true;
                  } else {
                    const currentDate = new Date(
                      (
                        await axios.get(
                          "http://worldtimeapi.org/api/timezone/UTC"
                        )
                      ).data.utc_datetime
                    ).getTime();
                    if (currentDate < new Date(dataGban[idad].date).getTime()) {
                      log.err(
                        "GBAN",
                        getText(
                          "login",
                          "gbanMessage",
                          dataGban[idad].date,
                          dataGban[idad].reason,
                          dataGban[idad].date,
                          dataGban[idad].toDate
                        )
                      );
                      hasBanned = true;
                    }
                  }
                }
              }
              if (hasBanned == true) process.exit();
            } catch (e) {
              console.log(e);
              log.err("GBAN", getText("login", "checkGbanError"));
              process.exit();
            }

            // ———————————————— NOTIFICATIONS ———————————————— //
            let notification;
            try {
              const getNoti = await axios.get(
                "https://raw.githubusercontent.com/ntkhang03/Goat-Bot-V2-Gban/master/notification.txt"
              );
              notification = getNoti.data;
            } catch (err) {
              log.err("ERROR", "Can't get notifications data");
              process.exit();
            }

            if (global.GoatBot.config.autoRefreshFbstate == true) {
              changeFbStateByCode = true;
              try {
                const freshState = filterKeysAppState(api.getAppState());
                writeFileSync(dirAccount, JSON.stringify(freshState, null, 2));
                log.info(
                  "REFRESH FBSTATE",
                  getText(
                    "login",
                    "refreshFbstateSuccess",
                    path.basename(dirAccount)
                  )
                );
              } catch (err) {
                log.warn(
                  "REFRESH FBSTATE",
                  getText(
                    "login",
                    "refreshFbstateError",
                    path.basename(dirAccount)
                  ),
                  err
                );
              }
              setTimeout(() => (changeFbStateByCode = false), 1000);
            }

            if (hasBanned == true) {
              log.err("GBAN", getText("login", "youAreBanned"));
              process.exit();
            }

            // ——————————————————— LOAD DATA ——————————————————— //
            const {
              threadModel,
              userModel,
              dashBoardModel,
              globalModel,
              threadsData,
              usersData,
              dashBoardData,
              globalData,
              sequelize,
            } = await require(process.env.NODE_ENV === "development"
              ? "./loadData.dev.js"
              : "./loadData.js")(api, createLine);
            await require("../custom.js")({
              api,
              threadModel,
              userModel,
              dashBoardModel,
              globalModel,
              threadsData,
              usersData,
              dashBoardData,
              globalData,
              getText,
            });
            await require(process.env.NODE_ENV === "development"
              ? "./loadScripts.dev.js"
              : "./loadScripts.js")(
              api,
              threadModel,
              userModel,
              dashBoardModel,
              globalModel,
              threadsData,
              usersData,
              dashBoardData,
              globalData,
              createLine
            );

            // ———————————— CHECK AUTO LOAD SCRIPTS ———————————— //
            for (const watcherName of ["cmdsWatcher", "eventsWatcher"]) {
              const watcher = global[watcherName];
              if (!watcher)
                continue;

              try {
                watcher.close();
              } catch (error) {
                log.warn("AUTO LOAD SCRIPTS", `Failed to close ${watcherName}: ${error.message}`);
              }

              global[watcherName] = null;
            }
            if (global.scriptWatcherCleanup) {
              process.off("exit", global.scriptWatcherCleanup);
              global.scriptWatcherCleanup = null;
            }

            if (global.GoatBot.config.autoLoadScripts?.enable == true) {
              const ignoreCmds =
                global.GoatBot.config.autoLoadScripts.ignoreCmds
                  ?.replace(/[ ,]+/g, " ")
                  .trim()
                  .split(" ") || [];
              const ignoreEvents =
                global.GoatBot.config.autoLoadScripts.ignoreEvents
                  ?.replace(/[ ,]+/g, " ")
                  .trim()
                  .split(" ") || [];

              global.cmdsWatcher = watch(
                `${process.cwd()}/scripts/cmds`,
                async (event, filename) => {
                  if (!filename)
                    return;
                  if (filename.endsWith(".js")) {
                    if (
                      ignoreCmds.includes(filename) ||
                      filename.endsWith(".eg.js")
                    )
                      return;
                    if (
                      (event == "change" || event == "rename") &&
                      existsSync(`${process.cwd()}/scripts/cmds/${filename}`)
                    ) {
                      try {
                        const contentCommand =
                          global.temp.contentScripts.cmds[filename] || "";
                        const currentContent = readFileSync(
                          `${process.cwd()}/scripts/cmds/${filename}`,
                          "utf-8"
                        );
                        if (contentCommand == currentContent) return;
                        global.temp.contentScripts.cmds[filename] =
                          currentContent;
                        filename = filename.replace(".js", "");

                        const infoLoad = global.utils.loadScripts(
                          "cmds",
                          filename,
                          log,
                          global.GoatBot.configCommands,
                          api,
                          threadModel,
                          userModel,
                          dashBoardModel,
                          globalModel,
                          threadsData,
                          usersData,
                          dashBoardData,
                          globalData
                        );
                        if (infoLoad.status == "success")
                          log.master(
                            "AUTO LOAD SCRIPTS",
                            `Command ${filename}.js (${infoLoad.command.config.name}) has been reloaded`
                          );
                        else
                          log.err(
                            "AUTO LOAD SCRIPTS",
                            `Error when reload command ${filename}.js`,
                            infoLoad.error
                          );
                      } catch (err) {
                        log.err(
                          "AUTO LOAD SCRIPTS",
                          `Error when reload command ${filename}.js`,
                          err
                        );
                      }
                    }
                  }
                }
              );

              global.eventsWatcher = watch(
                `${process.cwd()}/scripts/events`,
                async (event, filename) => {
                  if (!filename)
                    return;
                  if (filename.endsWith(".js")) {
                    if (
                      ignoreEvents.includes(filename) ||
                      filename.endsWith(".eg.js")
                    )
                      return;
                    if (
                      (event == "change" || event == "rename") &&
                      existsSync(`${process.cwd()}/scripts/events/${filename}`)
                    ) {
                      try {
                        const contentEvent =
                          global.temp.contentScripts.events[filename] || "";
                        const currentContent = readFileSync(
                          `${process.cwd()}/scripts/events/${filename}`,
                          "utf-8"
                        );
                        if (contentEvent == currentContent) return;
                        global.temp.contentScripts.events[filename] =
                          currentContent;
                        filename = filename.replace(".js", "");

                        const infoLoad = global.utils.loadScripts(
                          "events",
                          filename,
                          log,
                          global.GoatBot.configCommands,
                          api,
                          threadModel,
                          userModel,
                          dashBoardModel,
                          globalModel,
                          threadsData,
                          usersData,
                          dashBoardData,
                          globalData
                        );
                        if (infoLoad.status == "success")
                          log.master(
                            "AUTO LOAD SCRIPTS",
                            `Event ${filename}.js (${infoLoad.command.config.name}) has been reloaded`
                          );
                        else
                          log.err(
                            "AUTO LOAD SCRIPTS",
                            `Error when reload event ${filename}.js`,
                            infoLoad.error
                          );
                      } catch (err) {
                        log.err(
                          "AUTO LOAD SCRIPTS",
                          `Error when reload event ${filename}.js`,
                          err
                        );
                      }
                    }
                  }
                }
              );

              for (const watcherName of ["cmdsWatcher", "eventsWatcher"]) {
                const watcher = global[watcherName];
                watcher?.on("error", error => {
                  log.warn("AUTO LOAD SCRIPTS", `${watcherName} failed: ${error.message}`);
                  watcher.close();
                  if (global[watcherName] === watcher)
                    global[watcherName] = null;
                });
              }

              if (global.scriptWatcherCleanup)
                process.off("exit", global.scriptWatcherCleanup);
              global.scriptWatcherCleanup = () => {
                for (const watcherName of ["cmdsWatcher", "eventsWatcher"]) {
                  try {
                    global[watcherName]?.close();
                  } catch {}
                  global[watcherName] = null;
                }
                process.off("exit", global.scriptWatcherCleanup);
                global.scriptWatcherCleanup = null;
              };
              process.once("exit", global.scriptWatcherCleanup);
            }

            // ——————————————————— DASHBOARD ——————————————————— //
            if (
              global.GoatBot.config.dashBoard?.enable == true &&
              dashBoardIsRunning == false
            ) {
              logColor("#f5ab00", createLine("DASHBOARD"));
              try {
                await require("../../dashboard/app.js")(api);
                log.info("DASHBOARD", getText("login", "openDashboardSuccess"));
                dashBoardIsRunning = true;
              } catch (err) {
                log.err(
                  "DASHBOARD",
                  getText("login", "openDashboardError"),
                  err
                );
              }
            }

            // ———————————————————— ADMIN BOT ———————————————————— //
            logColor("#f5ab00", character);
            let i = 0;
            const adminBot = global.GoatBot.config.adminBot
              .filter((item) => !isNaN(item))
              .map((item) => (item = item.toString()));
            for (const uid of adminBot) {
              try {
                const userName = await usersData.getName(uid);
                log.master("ADMINBOT", `[${++i}] ${uid} | ${userName}`);
              } catch (e) {
                log.master("ADMINBOT", `[${++i}] ${uid}`);
              }
            }
            log.master("NOTIFICATION", (notification || "").trim());
            log.master("SUCCESS", getText("login", "runBot"));
            log.master(
              "LOAD TIME",
              `${convertTime(Date.now() - global.GoatBot.startTime)}`
            );
            logColor("#f5ab00", createLine("COPYRIGHT"));
            console.log(
              `\x1b[1m\x1b[33m${"COPYRIGHT:"}\x1b[0m\x1b[1m\x1b[37m \x1b[0m\x1b[1m\x1b[36m${"Project GoatBot v2 created by ntkhang03 (https://github.com/ntkhang03), please do not sell this source code or claim it as your own. Thank you!"}\x1b[0m`
            );
            logColor("#f5ab00", character);
            global.GoatBot.config.adminBot = adminBot;
            writeFileSync(
              global.client.dirConfig,
              JSON.stringify(global.GoatBot.config, null, 2)
            );
            writeFileSync(
              global.client.dirConfigCommands,
              JSON.stringify(global.GoatBot.configCommands, null, 2)
            );

            const { restartListenMqtt } = global.GoatBot.config;
            let intervalCheckLiveCookieAndRelogin = false;

            // MQTT recovery state
            const mqttLifecycle =
              global.__tessaMqttLifecycle ||
              (global.__tessaMqttLifecycle = {
                recoveryRunning: false,
                restartRunning: false,
                generation: 0
              });
            mqttLifecycle.generation = (mqttLifecycle.generation || 0) + 1;
            const mqttGeneration = mqttLifecycle.generation;
            if (global.__tessaMqttRestartCleanup)
              global.__tessaMqttRestartCleanup();
            else if (global.intervalRestartListenMqtt) {
              clearInterval(global.intervalRestartListenMqtt);
              delete global.intervalRestartListenMqtt;
            }
            let mqttRecoveryLastAt = 0;
            let mqttRecoveryFailures = 0;

            const MQTT_RECOVERY_COOLDOWN = 10000;
            const MQTT_MAX_RECOVERY_FAILURES = 5;

            /*
             * MQTT AUTH RECOVERY STATE
             *
             * Prevents multiple parallel recovery loops and prevents
             * login_blocked/auth errors from being reported as healthy.
             */
            function isTransportError(error) {
                const type = classifyLoginError(error);
                const text = getLoginErrorText(error).toLowerCase();

                return (
                    type === "connection_closed" ||
                    text.includes("connection closed") ||
                    text.includes("connection refused") ||
                    text.includes("server unavailable") ||
                    text.includes("econnreset") ||
                    text.includes("econnrefused") ||
                    text.includes("etimedout") ||
                    text.includes("timeout") ||
                    text.includes("socket") ||
                    text.includes("network") ||
                    text.includes("disconnected")
                );
            }

            function isRealAuthError(error) {
                const type = classifyLoginError(error);

                return (
                    type === "login_blocked" ||
                    type === "not_logged_in" ||
                    type === "session_expired" ||
                    type === "cookie_invalid" ||
                    type === "authentication_error"
                );
            }

            async function reconnectExistingMqtt(reason = "unknown") {
                if (mqttLifecycle.generation !== mqttGeneration)
                    return false;
                if (mqttLifecycle.recoveryRunning || mqttLifecycle.restartRunning) {
                    log.warn(
                        "MQTT RECOVERY",
                        "Recovery already running. Duplicate recovery ignored."
                    );
                    return false;
                }

                const now = Date.now();

                if (now - mqttRecoveryLastAt < MQTT_RECOVERY_COOLDOWN) {
                    log.warn(
                        "MQTT RECOVERY",
                        "Recovery cooldown active. Duplicate reconnect ignored."
                    );
                    return false;
                }

                mqttLifecycle.recoveryRunning = true;
                mqttRecoveryLastAt = now;

                try {
                    log.warn(
                        "MQTT RECOVERY",
                        `Reconnecting existing MQTT session (${reason})...`
                    );

                    const oldKey = Object.keys(callbackListenTime).pop();

                    const currentApi =
                        global.GoatBot.fcaApi || api;

                    if (
                        !currentApi ||
                        typeof currentApi.listenMqtt !== "function"
                    ) {
                        throw new Error(
                            "Current Facebook API does not support listenMqtt"
                        );
                    }

                    try {
                        await stopListening(oldKey);
                    } catch (stopError) {
                        log.warn(
                            "MQTT RECOVERY",
                            `stopListening warning: ${stopError?.message || stopError}`
                        );
                    }

                    await sleep(2000);
                    if (mqttLifecycle.generation !== mqttGeneration)
                        return false;

                    api = currentApi;
                    global.GoatBot.fcaApi = currentApi;

                    const newKeyListen = Date.now();

                    isSendNotiErrorMessage = false;

                    global.GoatBot.Listening =
                        currentApi.listenMqtt(
                            createCallBackListen(newKeyListen)
                        );
                    logDiagnostic(
                        "DIAG-MQTT",
                        "listener started by existing-session recovery"
                    );

                    mqttRecoveryFailures = 0;
                    global.statusAccountBot = "good";

                    log.master(
                        "MQTT RECOVERY",
                        "Existing Facebook session reused. MQTT listener restarted successfully."
                    );

                    return true;
                } catch (error) {
                    mqttRecoveryFailures++;

                    log.err(
                        "MQTT RECOVERY",
                        `Existing-session MQTT reconnect failed (${mqttRecoveryFailures}/${MQTT_MAX_RECOVERY_FAILURES}): ${error?.message || error}`,
                        error
                    );

                    if (
                        mqttRecoveryFailures >=
                        MQTT_MAX_RECOVERY_FAILURES
                    ) {
                        global.statusAccountBot = "can't login";

                        log.err(
                            "MQTT RECOVERY",
                            "Maximum MQTT recovery attempts reached. Automatic Facebook credential login has been disabled."
                        );
                    }

                    return false;
                } finally {
                    mqttLifecycle.recoveryRunning = false;
                }
            }

            async function callBackListen(error, event) {
    if (error) {
        const errorType = classifyLoginError(error);
        const errorText = getLoginErrorText(error);

        if (errorType === "checkpoint") {
            log.err(
                "MQTT CHECKPOINT",
                `Facebook checkpoint detected: ${errorText}`
            );
            global.statusAccountBot = "can't login";
            return;
        }
    }

                if (error) {
                    global.responseUptimeCurrent = responseUptimeError;

                    const mqttErrorType =
                        classifyLoginError(error);

                    logDiagnostic(
                        "DIAG-MQTT",
                        `callback_error type=${mqttErrorType}`
                    );

                    const mqttErrorText =
                        getLoginErrorText(error);

                    /*
                     * IMPORTANT:
                     * Network/MQTT disconnects are recovered by reusing
                     * the existing authenticated API object.
                     *
                     * NO email/password login is performed here.
                     */
                    if (isTransportError(error)) {
                        log.warn(
                            "MQTT",
                            `Transport error detected: ${mqttErrorType} — ${mqttErrorText}`
                        );

                        await reconnectExistingMqtt(
                            mqttErrorType
                        );

                        return;
                    }

                    /*
                     * A genuine auth/session error is also allowed to
                     * try the existing session once, but this path NEVER
                     * creates a fresh Facebook login automatically.
                     */
                    if (isRealAuthError(error)) {
                        log.err(
                            "MQTT AUTH",
                            `Facebook session/auth error: ${mqttErrorType} — ${mqttErrorText}`,
                            error
                        );

                        const recovered =
                            await reconnectExistingMqtt(
                                `auth:${mqttErrorType}`
                            );

                        if (recovered) {
                            return;
                        }

                        global.statusAccountBot =
                            "can't login";

                        log.err(
                            "MQTT AUTH",
                            "Existing Facebook session could not be recovered. Automatic credential login has been intentionally disabled for MQTT recovery."
                        );

                        return;
                    }
                }


              
              global.responseUptimeCurrent = responseUptimeSuccess;
              global.statusAccountBot = "good";

              const configLog = global.GoatBot.config.logEvents;
              if (isSendNotiErrorMessage == true)
                isSendNotiErrorMessage = false;

              /*
               * ==========================================
               * RUNTIME ROLE-2 AUTHORIZATION
               * ==========================================
               *
               * WLT is no longer used for thread access.
               *
               * activeThreads contains GCs that were
               * verified during startup or join events.
               *
               * Role 0 users can use the bot only when
               * their GC is currently active.
               */

              /*
               * ==========================================
               * RUNTIME ROLE-2 AUTHORIZATION
               * ==========================================
               *
               * Role-2 presence is the source of truth.
               *
               * whiteListModeThread is NOT used.
               * whiteListMode is NOT used.
               *
               * Current GC participant list is checked
               * directly for every incoming group event.
               */

              let runtimeThreadActive = false;
              let runtimeThreadAuthorizationVerified = false;
              let runtimeThreadAuthorizationSource = "not_checked";

              if (event?.threadID && event?.isGroup) {
                try {
                  const runtimeThreadID =
                    String(event.threadID);

                  logMqttDiagnostic("thread_auth_check_started", {
                    type: event.type || null,
                    threadID: runtimeThreadID
                  });
                  const authorization =
                    await runtimeThreadAuthorization.check(
                      runtimeThreadID,
                      threadID => api.getThreadInfo(threadID)
                    );
                  runtimeThreadActive = authorization.active;
                  runtimeThreadAuthorizationVerified =
                    authorization.verified;
                  runtimeThreadAuthorizationSource =
                    authorization.source;
                  logMqttDiagnostic("thread_auth_check_completed", {
                    type: event.type || null,
                    threadID: runtimeThreadID,
                    active: runtimeThreadActive,
                    verified: runtimeThreadAuthorizationVerified,
                    source: authorization.source
                  });

                } catch (error) {
                  runtimeThreadAuthorizationSource = "lookup_error";
                  logMqttDiagnostic("thread_auth_check_failed", {
                    type: event.type || null,
                    threadID: String(event.threadID),
                    error: error?.message || String(error)
                  });
                }
              }

              /*
               * AdminBot / OwnerBot users are always allowed.
               */
              const isAdminBot =
                (
                  Array.isArray(
                    global.GoatBot.config.adminBot
                  ) &&
                  global.GoatBot.config.adminBot
                    .map(String)
                    .includes(
                      String(event.senderID)
                    )
                ) ||
                (
                  Array.isArray(
                    global.GoatBot.config.ownerBot
                  ) &&
                  global.GoatBot.config.ownerBot
                    .map(String)
                    .includes(
                      String(event.senderID)
                    )
                );

              if (
                event?.isGroup &&
                !isAdminBot &&
                !runtimeThreadAuthorizationVerified
              ) {
                logMqttDiagnostic("event_filtered", {
                  type: event.type || null,
                  threadID: event.threadID ? String(event.threadID) : null,
                  reason: "thread_authorization_unavailable",
                  source: runtimeThreadAuthorizationSource
                });
                return;
              }

              /*
               * Runtime GC authorization.
               *
               * Role 2 present -> allow.
               * Role 2 absent -> block normal users.
               */
              if (
                event?.isGroup &&
                !isAdminBot &&
                !runtimeThreadActive
              ) {
                if (
                  event.senderID ==
                  api.getCurrentUserID()
                ) {
                  logMqttDiagnostic("event_filtered", {
                    type: event.type || null,
                    threadID: String(event.threadID),
                    reason: "unauthorized_self_echo"
                  });
                  return;
                }

                if (
                  !event.body ||
                  !event.body.startsWith(
                    getPrefix(event.threadID)
                  )
                ) {
                  logMqttDiagnostic("event_filtered", {
                    type: event.type || null,
                    threadID: String(event.threadID),
                    reason: "unauthorized_non_command"
                  });
                  return;
                }

                const last =
                  global.notifiedThreads[
                    event.threadID
                  ] || 0;

                if (
                  Date.now() - last <
                  NOTIFIED_THREAD_TTL
                ) {
                  logMqttDiagnostic("event_filtered", {
                    type: event.type || null,
                    threadID: String(event.threadID),
                    reason: "unauthorized_notice_cooldown"
                  });
                  return;
                }

                logMqttDiagnostic("event_filtered", {
                  type: event.type || null,
                  threadID: String(event.threadID),
                  reason: "unauthorized_group"
                });
                global.notifiedThreads[
                  event.threadID
                ] = Date.now();
                scheduleNotifiedThreadsCleanup();

                return api.sendMessage(
                  `⚠️ | This group is not authorized to use this bot.

To activate the bot in this group, please contact the bot administrator.

https://www.facebook.com/profile.php?id=100054756955048

After approval, the bot will be activated automatically.`,
                  event.threadID
                );
              }

              if (event.messageID && event.type == "message") {
              if (storage5Message.includes(event.messageID)) {
                const activeKey = Object.keys(callbackListenTime).pop();
                let removedCallbacks = 0;
                for (const key of Object.keys(callbackListenTime)) {
                  if (key !== activeKey) {
                    delete callbackListenTime[key];
                    removedCallbacks++;
                  }
                }
                logMqttDiagnostic("duplicate_message_seen", {
                  threadID: event.threadID ? String(event.threadID) : null,
                  removedListenerCallbacks: removedCallbacks
                });
              }
              else storage5Message.push(event.messageID);
              if (storage5Message.length > 5) storage5Message.shift();
              }

              if (
                configLog.disableAll === false &&
                configLog[event.type] !== false
              ) {
                const participantIDs_ = [...(event.participantIDs || [])];
                if (event.participantIDs)
                  event.participantIDs =
                    "Array(" + event.participantIDs.length + ")";


                if (event.participantIDs)
                  event.participantIDs = participantIDs_;
              }

              if (
                (event.senderID && dataGban[event.senderID]) ||
                (event.userID && dataGban[event.userID])
              ) {
                if (event.body && event.threadID) {
                  const prefix = getPrefix(event.threadID);
                  if (event.body.startsWith(prefix)) {
                    logMqttDiagnostic("event_filtered", {
                      type: event.type || null,
                      threadID: String(event.threadID),
                      reason: "globally_banned_sender"
                    });
                    return api.sendMessage(
                      getText("login", "userBanned"),
                      event.threadID
                    );
                  }
                  logMqttDiagnostic("event_filtered", {
                    type: event.type || null,
                    threadID: String(event.threadID),
                    reason: "globally_banned_sender"
                  });
                  return;
                }
                logMqttDiagnostic("event_filtered", {
                  type: event.type || null,
                  threadID: event.threadID ? String(event.threadID) : null,
                  reason: "globally_banned_sender"
                });
                return;
              }

              // API CALL TRACKER
              // Install once on the actual WonFCA API object.
              const apiTracker = require("../../scripts/utils/apiTracker.js");
              apiTracker.install(api);

              const handlerAction = require("../handler/handlerAction.js")(
                api,
                threadModel,
                userModel,
                dashBoardModel,
                globalModel,
                usersData,
                threadsData,
                dashBoardData,
                globalData
              );

              if (hasBanned === false) {
                logMqttDiagnostic("handler_invoked", {
                  type: event.type || null,
                  threadID: event.threadID ? String(event.threadID) : null
                });
                handlerAction(event).catch(error => {
                  logMqttDiagnostic("event_processing_failed", {
                    type: event.type || null,
                    threadID: event.threadID ? String(event.threadID) : null,
                    error: error?.message || String(error)
                  });
                  log.err("EVENT HANDLER", "Unhandled message event error");
                });
              } else {
                logMqttDiagnostic("event_filtered", {
                  type: event.type || null,
                  threadID: event.threadID ? String(event.threadID) : null,
                  reason: "bot_globally_banned"
                });
                return log.err("GBAN", getText("login", "youAreBanned"));
              }
            }

            // ————————————————— CREATE CALLBACK ————————————————— //
            function createCallBackListen(key) {
              key = randomString(10) + (key || Date.now());
              callbackListenTime[key] = callBackListen;
              return function (error, event) {
                if (event) {
                  logMqttDiagnostic("event_parsed", {
                    type: event.type || null,
                    threadID: event.threadID ? String(event.threadID) : null,
                    timestamp: event.timestamp ?? null
                  });
                  logMqttDiagnostic("thread_id_extracted", {
                    type: event.type || null,
                    threadID: event.threadID ? String(event.threadID) : null
                  });
                }

                const callback = callbackListenTime[key];
                if (!callback) {
                  logMqttDiagnostic("event_dropped", {
                    type: event?.type || null,
                    threadID: event?.threadID ? String(event.threadID) : null,
                    reason: "listener_callback_unregistered"
                  });
                  return;
                }

                logMqttDiagnostic("listener_callback_invoked", {
                  type: event?.type || null,
                  threadID: event?.threadID ? String(event.threadID) : null,
                  error: error ? String(error.message || error) : null
                });
                const result = callback(error, event);
                if (result && typeof result.catch === "function")
                  result.catch(() => log.err("LISTEN_MQTT", "Unhandled listener callback error"));
              };
            }

            // ———————————————————— START BOT ———————————————————— //
            await stopListening();
            global.GoatBot.Listening = api.listenMqtt(createCallBackListen());
            logDiagnostic("DIAG-MQTT", "initial listener started");
            global.GoatBot.callBackListen = callBackListen;

            // ——————————————————— UPTIME ——————————————————— //
            if (
              global.GoatBot.config.serverUptime.enable == true &&
              !global.GoatBot.config.dashBoard?.enable &&
              !global.serverUptimeRunning
            ) {
              const http = require("http");
              const express = require("express");
              const app = express();
              const server = http.createServer(app);
              const { data: html } = await axios.get(
                "https://raw.githubusercontent.com/ntkhang03/resources-goat-bot/master/homepage/home.html"
              );
              const PORT =
                global.GoatBot.config.dashBoard?.port ||
                (!isNaN(global.GoatBot.config.serverUptime.port) &&
                  global.GoatBot.config.serverUptime.port) ||
                3001;
              app.get("/", (req, res) => res.send(html));
              app.get("/uptime", global.responseUptimeCurrent);
              let nameUpTime;
              try {
                nameUpTime = `https://${
                  process.env.REPL_OWNER
                    ? `${process.env.REPL_SLUG}.${process.env.REPL_OWNER}.repl.co`
                    : process.env.API_SERVER_EXTERNAL ==
                      "https://api.glitch.com"
                    ? `${process.env.PROJECT_DOMAIN}.glitch.me`
                    : `localhost:${PORT}`
                }`;
                nameUpTime.includes("localhost") &&
                  (nameUpTime = nameUpTime.replace("https", "http"));
                await new Promise((resolve, reject) => {
                  const onListening = () => {
                    server.off("error", onError);
                    resolve();
                  };
                  const onError = error => {
                    server.off("listening", onListening);
                    reject(error);
                  };

                  server.once("listening", onListening);
                  server.once("error", onError);
                  try {
                    server.listen(PORT);
                  } catch (error) {
                    server.off("listening", onListening);
                    server.off("error", onError);
                    reject(error);
                  }
                });
                log.info(
                  "UPTIME",
                  getText("login", "openServerUptimeSuccess", nameUpTime)
                );
                if (global.GoatBot.config.serverUptime.socket?.enable == true)
                  require("./socketIO.js")(server);
                global.serverUptimeRunning = true;
              } catch (err) {
                log.err(
                  "UPTIME",
                  getText("login", "openServerUptimeError"),
                  err
                );
              }
            }

            // ———————————————————— RESTART LISTEN ———————————————————— //
            if (restartListenMqtt.enable == true) {
              if (restartListenMqtt.logNoti == true) {
                log.info(
                  "LISTEN_MQTT",
                  getText(
                    "login",
                    "restartListenMessage",
                    convertTime(restartListenMqtt.timeRestart, true)
                  )
                );
                log.info("BOT_STARTED", getText("login", "startBotSuccess"));

                logColor("#f5ab00", character);
              }
              const restart = setInterval(async function () {
                if (mqttLifecycle.generation !== mqttGeneration) {
                  clearInterval(restart);
                  return;
                }
                if (restartListenMqtt.enable == false) {
                  clearInterval(restart);
                  if (global.intervalRestartListenMqtt === restart)
                    delete global.intervalRestartListenMqtt;
                  return log.warn(
                    "LISTEN_MQTT",
                    getText("login", "stopRestartListenMessage")
                  );
                }

                if (mqttLifecycle.restartRunning || mqttLifecycle.recoveryRunning)
                  return;

                mqttLifecycle.restartRunning = true;
                try {
                  await stopListening();
                  await sleep(
                    restartListenMqtt.delayAfterStopListening || 2000
                  );
                  if (mqttLifecycle.generation !== mqttGeneration)
                    return;
                  global.GoatBot.Listening = api.listenMqtt(
                    createCallBackListen()
                  );
                  logDiagnostic(
                    "DIAG-MQTT",
                    "listener restarted by configured interval"
                  );
                  log.info(
                    "LISTEN_MQTT",
                    getText("login", "restartListenMessage2")
                  );
                } catch (e) {
                  log.err(
                    "LISTEN_MQTT",
                    getText("login", "restartListenMessageError"),
                    e
                  );
                } finally {
                  mqttLifecycle.restartRunning = false;
                }
              }, restartListenMqtt.timeRestart);
              restart.unref?.();
              global.intervalRestartListenMqtt = restart;
              const cleanupRestart = () => {
                clearInterval(restart);
                if (global.intervalRestartListenMqtt === restart)
                  delete global.intervalRestartListenMqtt;
                process.off("exit", cleanupRestart);
                if (global.__tessaMqttRestartCleanup === cleanupRestart)
                  global.__tessaMqttRestartCleanup = null;
              };
              global.__tessaMqttRestartCleanup = cleanupRestart;
              process.once("exit", cleanupRestart);
            }
            require("../autoUptime.js");
            resolveLogin();
          }
        );
      })(appState);
    });

    // 📌 SAFE ACCOUNT FILE WATCHER LOGIC
    if (false && global.GoatBot.config.autoReloginWhenChangeAccount) {
      if (global.accountWatcherTimer) {
        clearTimeout(global.accountWatcherTimer);
        global.accountWatcherTimer = null;
      }

      global.accountWatcherTimer = setTimeout(function () {
        global.accountWatcherTimer = null;

        // পুরোনো watcher থাকলে আগে বন্ধ
        if (global.accountFileWatcher) {
          try {
            global.accountFileWatcher.close();
          } catch (err) {
            log.warn(
              "ACCOUNT WATCHER",
              "Failed to close old watcher:",
              err.message
            );
          }

          global.accountFileWatcher = null;
        }

        try {
          global.accountFileWatcher = watch(dirAccount, async (type) => {
            try {
              if (type !== "change") return;

              if (changeFbStateByCode) return;

              const currentMtime = fs.statSync(dirAccount).mtimeMs;

              if (latestChangeContentAccount === currentMtime) return;

              latestChangeContentAccount = currentMtime;

              log.info(
                "ACCOUNT WATCHER",
                "Account file changed, restarting Facebook session..."
              );

              clearInterval(global.intervalRestartListenMqtt);
              delete global.intervalRestartListenMqtt;

              global.compulsoryStopLisening = true;

              // watcher আগে বন্ধ, যাতে restart-এর সময় আবার trigger না হয়
              if (global.accountFileWatcher) {
                try {
                  global.accountFileWatcher.close();
                } catch {}

                global.accountFileWatcher = null;
              }

              await startBot(false, "account_file_change");
            } catch (err) {
              log.err(
                "ACCOUNT WATCHER",
                "Error while handling account file change:",
                err
              );
            }
          });

          log.info("ACCOUNT WATCHER", "Account file watcher started.");
        } catch (err) {
          log.err(
            "ACCOUNT WATCHER",
            "Failed to start account file watcher:",
            err
          );
        }
      }, 10000);
    }
  } finally {
    global.startBotRunning = false;
  }
}

global.GoatBot.reLoginBot = startBot;
startBot(false, "module_startup");

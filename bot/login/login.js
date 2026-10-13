// set bash title
process.stdout.write(
  "\x1b]2;Goat Bot V2 - Made by NTKhang Fixed by Hoon \x1b\x5c"
);
const defaultRequire = require;

global.notifiedThreads = global.notifiedThreads || {};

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
    await login.tokensViaAPI(
      account.email,
      account.password,
      twoFactor,
      apiBaseUrl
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
  keyListen = keyListen || Object.keys(callbackListenTime).pop();

  return new Promise((resolve) => {
    let api = global.GoatBot.fcaApi;
    let settled = false;

    const cleanup = () => {
      if (settled) return;

      settled = true;

      if (keyListen && callbackListenTime[keyListen])
        callbackListenTime[keyListen] = () => {};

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

async function startBot(loginWithEmail = false) {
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
     * MAIN LOGIN
     *
     * tokensViaAPI()
     *      ↓
     * loginViaAPI()
     *      ↓
     * API cookies
     *      ↓
     * AppState
     *      ↓
     * existing WonFCA login()
     *
     * No fallback to the old email/password scraper here.
     * =============================================================
     */

    /*
     * =============================================================
     * MAIN LOGIN FLOW
     *
     * 1. minhdong.site -> tokensViaAPI()
     * 2. Saved AppState
     * 3. Existing Backup AppState
     * 4. Existing config email/password fallback
     *
     * Backup + password recovery below remains untouched.
     * =============================================================
     */

    try {
      if (
        !facebookAccount ||
        !facebookAccount.email ||
        !facebookAccount.password
      ) {
        throw new Error(
          "Facebook email/password are required for API login"
        );
      }

      const twoFactor =
        facebookAccount.twoFactor ||
        facebookAccount.two_factor ||
        facebookAccount["2fa"] ||
        facebookAccount["2FASecret"] ||
        null;

      const apiBaseUrl =
        process.env.WONFCA_API_SERVER ||
        undefined;

      log.info(
        "LOGIN FACEBOOK",
        "Using tokensViaAPI() as the main login method..."
      );

      const tokenResult =
        await login.tokensViaAPI(
          facebookAccount.email,
          facebookAccount.password,
          twoFactor,
          apiBaseUrl
        );

      if (
        !tokenResult ||
        tokenResult.status !== true
      ) {
        throw new Error(
          tokenResult?.message ||
          "API login failed"
        );
      }

      if (
        !Array.isArray(tokenResult.cookies) ||
        tokenResult.cookies.length === 0
      ) {
        throw new Error(
          "API login succeeded but returned no Facebook cookies"
        );
      }

      appState =
        tokenResult.cookies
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
        !Array.isArray(appState) ||
        appState.length === 0
      ) {
        throw new Error(
          "API login returned an empty AppState"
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
        `API login successful${tokenResult.uid ? ` — UID=${tokenResult.uid}` : ""}`
      );

    } catch (apiError) {
      /*
       * =============================================================
       * API FAILED
       *
       * DO NOT EXIT.
       *
       * Try the old saved AppState first.
       * Backup/config recovery remains below.
       * =============================================================
       */

      log.warn(
        "LOGIN FACEBOOK",
        `minhdong.site API login failed: ${
          apiError?.message || apiError
        }`
      );

      global.statusAccountBot = "can't login";

      let savedAppStateLoaded = false;

      /*
       * -------------------------------------------------------------
       * FALLBACK #1
       * Existing saved AppState / account.txt
       *
       * We intentionally avoid getAppStateToLogin(true) here because
       * that function can immediately switch to email/password.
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

            if (
              savedState.length > 0
            ) {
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
                  item.key !==
                    "x-referer"
              );

          if (
            cookieState.length > 0
          ) {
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
            Array.isArray(
              netscapeState
            ) &&
            netscapeState.length > 0
          ) {
            appState =
              netscapeState.filter(
                (item) =>
                  item &&
                  item.key &&
                  item.value &&
                  item.key !==
                    "x-referer"
              );

            savedAppStateLoaded =
              appState.length > 0;
          }
        }

        /*
         * EAAAA legacy token
         */
        if (
          !savedAppStateLoaded &&
          accountText.startsWith(
            "EAAAA"
          )
        ) {
          try {
            const legacyState =
              await getAppStateToLogin(
                false
              );

            if (
              Array.isArray(
                legacyState
              ) &&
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
          typeof pushI_user ===
            "function"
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
        /*
         * -----------------------------------------------------------
         * Saved AppState failed.
         *
         * DO NOT EXIT.
         *
         * The existing loginBot() below will handle:
         *   Backup AppState
         *   then Config email/password fallback.
         * -----------------------------------------------------------
         */

        log.warn(
          "LOGIN FACEBOOK",
          `Saved AppState fallback failed: ${
            savedStateError?.message ||
            savedStateError
          }`
        );

        appState = [];

        log.warn(
          "LOGIN FACEBOOK",
          "Continuing to existing backup/config recovery..."
        );
      }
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
                } catch (error) {
                  console.log(
                    "[THREAD-INFO FALLBACK] getThreadInfo failed:",
                    error?.message || String(error)
                  );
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
                  console.log(
                    "[THREAD-INFO FALLBACK] getThreadList failed:",
                    error?.message || String(error)
                  );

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

                async function refreshCookie() {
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

                    return startBot(false);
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
                }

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
            if (global.GoatBot.config.autoLoadScripts?.enable == true) {
              if (global.cmdsWatcher) {
                try {
                  global.cmdsWatcher.close();
                } catch {}

                global.cmdsWatcher = null;
              }

              if (global.eventsWatcher) {
                try {
                  global.eventsWatcher.close();
                } catch {}

                global.eventsWatcher = null;
              }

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

            /*
             * MQTT AUTH RECOVERY STATE
             *
             * Prevents multiple parallel recovery loops and prevents
             * login_blocked/auth errors from being reported as healthy.
             */
            let mqttAuthRecoveryRunning = false;
            let mqttAuthFailureCount = 0;
            let mqttAuthLastRecoveryAt = 0;

            const MQTT_AUTH_RECOVERY_COOLDOWN = 30000;
            const MQTT_AUTH_MAX_FAILURES = 4;

            function isMqttAuthFailure(error) {
              const type = classifyLoginError(error);

              if (
                type === "login_blocked" ||
                type === "not_logged_in" ||
                type === "session_expired" ||
                type === "cookie_invalid" ||
                type === "authentication_error"
              ) {
                return true;
              }

              const text = getLoginErrorText(error).toLowerCase();

              return (
                text.includes("account_inactive") ||
                text.includes("auth_error") ||
                text.includes("login_blocked") ||
                text.includes("not logged in")
              );
            }

            // —————————————————— CALLBACK LISTEN —————————————————— //
            async function callBackListen(error, event) {
              if (error) {
                global.responseUptimeCurrent = responseUptimeError;

                const mqttErrorType = classifyLoginError(error);

                if (isMqttAuthFailure(error)) {
                  mqttAuthFailureCount++;

                  const errorText = getLoginErrorText(error);

                  markLoginFailure(
                    error,
                    "mqtt"
                  );

                  global.statusAccountBot = "can't login";

                  log.err(
                    "MQTT AUTH",
                    `Authentication/session error detected (${mqttErrorType})`,
                    error
                  );

                  /*
                   * Do not create parallel recovery loops.
                   */
                  if (mqttAuthRecoveryRunning) {
                    log.warn(
                      "MQTT AUTH",
                      "Recovery already running, ignoring duplicate MQTT error"
                    );
                    return;
                  }

                  /*
                   * Avoid rapid reconnect loops.
                   */
                  const now = Date.now();

                  /*
                   * Recovery progression from the previous method must
                   * bypass the normal cooldown. This allows:
                   *
                   * Cookie/appState failure
                   *        ↓
                   * email/password recovery
                   *
                   * Normal MQTT authentication errors still respect the
                   * 30-second cooldown.
                   */
                  const isRecoveryProgression =
                    error &&
                    error.recoveryTrigger ===
                      "mqtt_recovery_next_method";

                  if (
                    !isRecoveryProgression &&
                    now - mqttAuthLastRecoveryAt <
                      MQTT_AUTH_RECOVERY_COOLDOWN
                  ) {
                    log.warn(
                      "MQTT AUTH",
                      "Recovery cooldown active, not retrying yet"
                    );
                    return;
                  }

                  if (isRecoveryProgression) {
                    log.warn(
                      "MQTT AUTH",
                      "Recovery progression trigger detected — bypassing cooldown for next recovery method"
                    );
                  }

                  /*
                   * Stop repeated recovery attempts.
                   * This prevents a blocked Facebook account from causing
                   * an infinite reconnect/restart loop.
                   */
                  if (
                    mqttAuthFailureCount >
                    MQTT_AUTH_MAX_FAILURES
                  ) {
                    log.err(
                      "MQTT AUTH",
                      `Recovery stopped after ${mqttAuthFailureCount} consecutive failures`
                    );

                    return;
                  }

                  mqttAuthRecoveryRunning = true;
                  mqttAuthLastRecoveryAt = now;

                  try {
                    const keyListen =
                      Object.keys(callbackListenTime).pop();

                    if (
                      keyListen &&
                      callbackListenTime[keyListen]
                    ) {
                      callbackListenTime[keyListen] = () => {};
                    }

                    let currentState;

                    try {
                      currentState =
                        filterKeysAppState(
                          api.getAppState()
                        );
                    } catch {
                      currentState = appState;
                    }

                    if (
                      !Array.isArray(currentState) ||
                      currentState.length === 0
                    ) {
                      throw new Error(
                        "No valid appState available for MQTT recovery"
                      );
                    }

                    const cookieString =
                      currentState
                        .map(
                          (i) =>
                            `${i.key}=${i.value}`
                        )
                        .join("; ");

                    /*
                     * MQTT AUTH RECOVERY FLOW
                     *
                     * Controlled recovery order:
                     *
                     * #1 Current AppState/Cookie
                     * #2 TESSA email + password
                     * #3 Backup AppState/Cookie
                     * #4 TESSA email + password
                     *
                     * After #4 fails:
                     * HARD STOP.
                     *
                     * WonFCA never receives credentials here.
                     */

                    const recoveryAttempt =
                      mqttAuthFailureCount;

                    log.master(
                      "MQTT AUTH",
                      `Controlled recovery attempt #${recoveryAttempt}/${MQTT_AUTH_MAX_FAILURES}`
                    );

                    /*
                     * Helper: install a recovered API and restart MQTT.
                     */
                    const applyMqttRecovery = async (
                      recoveredApi,
                      recoveredState,
                      successType,
                      successMessage
                    ) => {
                      if (
                        !recoveredApi
                      ) {
                        throw new Error(
                          "Recovery returned no API"
                        );
                      }

                      const filteredState =
                        filterKeysAppState(
                          recoveredState
                        );

                      if (
                        !Array.isArray(filteredState) ||
                        filteredState.length === 0
                      ) {
                        throw new Error(
                          "Recovery returned empty AppState"
                        );
                      }

                      if (
                        facebookAccount?.i_user
                      ) {
                        pushI_user(
                          filteredState,
                          facebookAccount.i_user
                        );
                      }

                      changeFbStateByCode = true;

                      writeFileSync(
                        dirAccount,
                        JSON.stringify(
                          filteredState,
                          null,
                          2
                        )
                      );

                      setTimeout(() => {
                        changeFbStateByCode = false;
                      }, 1000);

                      appState = filteredState;
                      api = recoveredApi;

                      global.GoatBot.fcaApi =
                        recoveredApi;

                      markLoginSuccess(
                        successType
                      );

                      try {
                        if (
                          global.GoatBot.Listening
                        ) {
                          await stopListening();
                        }
                      } catch (stopError) {
                        log.warn(
                          "MQTT AUTH",
                          `Failed to stop previous MQTT listener: ${
                            stopError?.message ||
                            String(stopError)
                          }`
                        );
                      }

                      const newKeyListen =
                        Date.now();

                      isSendNotiErrorMessage =
                        false;

                      global.GoatBot.Listening =
                        api.listenMqtt(
                          createCallBackListen(
                            newKeyListen
                          )
                        );

                      /*
                       * Recovery succeeded.
                       * A future unrelated MQTT failure gets
                       * a fresh recovery sequence.
                       */
                      mqttAuthFailureCount = 0;

                      log.master(
                        "MQTT AUTH",
                        successMessage
                      );
                    };

                    /*
                     * -------------------------------------------------
                     * ATTEMPT #1
                     * Current AppState / Cookie
                     * -------------------------------------------------
                     */
                    if (
                      recoveryAttempt === 1
                    ) {
                      log.master(
                        "MQTT AUTH",
                        "Attempt #1: current AppState/Cookie recovery..."
                      );

                      const currentRecoveryState =
                        Array.isArray(currentState)
                          ? filterKeysAppState(
                              currentState
                            )
                          : [];

                      if (
                        currentRecoveryState.length === 0
                      ) {
                        throw new Error(
                          "Current AppState is empty"
                        );
                      }

                      const recoveredApi =
                        await new Promise(
                          (resolve, reject) => {
                            login(
                              {
                                appState:
                                  currentRecoveryState
                              },
                              getFcaOptions(),
                              (
                                loginError,
                                recoveredApi
                              ) => {
                                if (
                                  loginError
                                ) {
                                  reject(
                                    loginError
                                  );
                                  return;
                                }

                                if (
                                  !recoveredApi
                                ) {
                                  reject(
                                    new Error(
                                      "Current AppState recovery returned no API"
                                    )
                                  );
                                  return;
                                }

                                resolve(
                                  recoveredApi
                                );
                              }
                            );
                          }
                        );

                      let recoveredState;

                      try {
                        recoveredState =
                          filterKeysAppState(
                            recoveredApi.getAppState()
                          );
                      } catch {
                        recoveredState =
                          currentRecoveryState;
                      }

                      await applyMqttRecovery(
                        recoveredApi,
                        recoveredState,
                        "mqtt_current_cookie_recovery",
                        "Attempt #1 succeeded. Current AppState recovered and MQTT restarted."
                      );

                      return;
                    }

                    /*
                     * -------------------------------------------------
                     * ATTEMPT #2
                     * TESSA email + password
                     * -------------------------------------------------
                     */
                    if (
                      recoveryAttempt === 2
                    ) {
                      log.master(
                        "MQTT AUTH",
                        "Attempt #2: API token recovery..."
                      );

                      if (
                        !facebookAccount?.email ||
                        !facebookAccount?.password
                      ) {
                        throw new Error(
                          "TESSA email/password credentials are not configured"
                        );
                      }

                      /*
                       * Main API authentication:
                       *
                       * tokensViaAPI()
                       *      ↓
                       * loginViaAPI()
                       *      ↓
                       * fresh Facebook AppState
                       */
                      const freshState =
                        filterKeysAppState(
                          await getAppStateViaTokenAPI(
                            facebookAccount
                          )
                        );

                      if (
                        freshState.length === 0
                      ) {
                        throw new Error(
                          "API login returned invalid AppState"
                        );
                      }

                      const recoveredApi =
                        await new Promise(
                          (resolve, reject) => {
                            login(
                              {
                                appState:
                                  freshState
                              },
                              getFcaOptions(),
                              (
                                loginError,
                                recoveredApi
                              ) => {
                                if (
                                  loginError
                                ) {
                                  reject(
                                    loginError
                                  );
                                  return;
                                }

                                if (
                                  !recoveredApi
                                ) {
                                  reject(
                                    new Error(
                                      "Fresh AppState login returned no API"
                                    )
                                  );
                                  return;
                                }

                                resolve(
                                  recoveredApi
                                );
                              }
                            );
                          }
                        );

                      await applyMqttRecovery(
                        recoveredApi,
                        freshState,
                        "mqtt_email_password_recovery_1",
                        "Attempt #2 succeeded. API created a fresh AppState and MQTT restarted."
                      );

                      return;
                    }

                    /*
                     * -------------------------------------------------
                     * ATTEMPT #3
                     * Backup AppState / Cookie
                     * -------------------------------------------------
                     */
                    if (
                      recoveryAttempt === 3
                    ) {
                      log.master(
                        "MQTT AUTH",
                        "Attempt #3: backup AppState/Cookie recovery..."
                      );

                      const runtimeBackupQueue =
                        getLoginBackups();

                      const backupResult =
                        getNextValidBackupState(
                          runtimeBackupQueue,
                          facebookAccount
                        );

                      if (
                        !backupResult ||
                        !Array.isArray(
                          backupResult.appState
                        ) ||
                        backupResult.appState.length === 0
                      ) {
                        throw new Error(
                          "No valid backup AppState available"
                        );
                      }

                      log.master(
                        "MQTT AUTH",
                        `Using backup: ${backupResult.backup.name}`
                      );

                      const backupState =
                        filterKeysAppState(
                          backupResult.appState
                        );

                      const recoveredApi =
                        await new Promise(
                          (resolve, reject) => {
                            login(
                              {
                                appState:
                                  backupState
                              },
                              getFcaOptions(),
                              (
                                loginError,
                                recoveredApi
                              ) => {
                                if (
                                  loginError
                                ) {
                                  reject(
                                    loginError
                                  );
                                  return;
                                }

                                if (
                                  !recoveredApi
                                ) {
                                  reject(
                                    new Error(
                                      "Backup AppState login returned no API"
                                    )
                                  );
                                  return;
                                }

                                resolve(
                                  recoveredApi
                                );
                              }
                            );
                          }
                        );

                      let recoveredState;

                      try {
                        recoveredState =
                          filterKeysAppState(
                            recoveredApi.getAppState()
                          );
                      } catch {
                        recoveredState =
                          backupState;
                      }

                      await applyMqttRecovery(
                        recoveredApi,
                        recoveredState,
                        "mqtt_backup_cookie_recovery",
                        "Attempt #3 succeeded. Backup AppState restored and MQTT restarted."
                      );

                      return;
                    }

                    /*
                     * -------------------------------------------------
                     * ATTEMPT #4
                     * TESSA email + password — FINAL
                     * -------------------------------------------------
                     */
                    if (
                      recoveryAttempt === 4
                    ) {
                      log.master(
                        "MQTT AUTH",
                        "Attempt #4: FINAL API token recovery..."
                      );

                      if (
                        !facebookAccount?.email ||
                        !facebookAccount?.password
                      ) {
                        throw new Error(
                          "TESSA email/password credentials are not configured"
                        );
                      }

                      const finalState =
                        filterKeysAppState(
                          await getAppStateViaTokenAPI(
                            facebookAccount
                          )
                        );

                      if (
                        finalState.length === 0
                      ) {
                        throw new Error(
                          "Final API login returned invalid AppState"
                        );
                      }

                      const recoveredApi =
                        await new Promise(
                          (resolve, reject) => {
                            login(
                              {
                                appState:
                                  finalState
                              },
                              getFcaOptions(),
                              (
                                loginError,
                                recoveredApi
                              ) => {
                                if (
                                  loginError
                                ) {
                                  reject(
                                    loginError
                                  );
                                  return;
                                }

                                if (
                                  !recoveredApi
                                ) {
                                  reject(
                                    new Error(
                                      "Final AppState login returned no API"
                                    )
                                  );
                                  return;
                                }

                                resolve(
                                  recoveredApi
                                );
                              }
                            );
                          }
                        );

                      await applyMqttRecovery(
                        recoveredApi,
                        finalState,
                        "mqtt_email_password_recovery_2",
                        "Attempt #4 succeeded. FINAL API token recovery succeeded and MQTT restarted."
                      );

                      return;
                    }

                    /*
                     * -------------------------------------------------
                     * HARD STOP
                     * -------------------------------------------------
                     */
                    throw new Error(
                      `MQTT recovery limit exceeded: ${recoveryAttempt}`
                    );

                  } catch (recoveryError) {
                    const recoveryType =
                      classifyLoginError(
                        recoveryError
                      );

                    markLoginFailure(
                      recoveryError,
                      "mqtt_recovery"
                    );

                    log.err(
                      "MQTT AUTH",
                      "MQTT session recovery failed",
                      recoveryError
                    );

                    /*
                     * Controlled recovery failed.
                     *
                     * Attempts #1-#3 allow the next recovery
                     * method. Attempt #4 is the absolute final
                     * attempt and must hard-stop.
                     */
                    if (
                      mqttAuthFailureCount >=
                      MQTT_AUTH_MAX_FAILURES
                    ) {
                      log.err(
                        "MQTT AUTH",
                        "FINAL recovery failed. All 4 recovery methods exhausted. No further email/password or cookie recovery will be attempted."
                      );

                      try {
                        if (
                          global.GoatBot.Listening
                        ) {
                          await stopListening();
                        }
                      } catch {}

                      return;
                    }

                    log.warn(
                      "MQTT AUTH",
                      `Recovery attempt #${mqttAuthFailureCount} failed. Next MQTT authentication event will use recovery attempt #${
                        mqttAuthFailureCount + 1
                      }.`
                    );
                  } finally {
                    mqttAuthRecoveryRunning = false;
                  }

                  return;
                }

                if (
                  error.error == "Not logged in" ||
                  error.error == "Not logged in." ||
                  error.error == "Connection refused: Server unavailable"
                ) {
                  log.err(
                    "NOT LOGGEG IN",
                    getText("login", "notLoggedIn"),
                    error
                  );
                  global.responseUptimeCurrent = responseUptimeError;
                  global.statusAccountBot = "can't login";
                  if (!isSendNotiErrorMessage) {
                    await handlerWhenListenHasError({
                      api,
                      threadModel,
                      userModel,
                      dashBoardModel,
                      globalModel,
                      threadsData,
                      usersData,
                      dashBoardData,
                      globalData,
                      error,
                    });
                    isSendNotiErrorMessage = true;
                  }

                  if (global.GoatBot.config.autoRestartWhenListenMqttError)
                    process.exit(2);
                  else {
                    const keyListen = Object.keys(callbackListenTime).pop();
                    if (callbackListenTime[keyListen])
                      callbackListenTime[keyListen] = () => {};

                    let currentState;
                    try {
                      currentState = filterKeysAppState(api.getAppState());
                    } catch {
                      currentState = appState;
                    }

                    const cookieString = currentState
                      .map((i) => `${i.key}=${i.value}`)
                      .join("; ");

                    let times = 5;

                    const spin = createOraDots(
                      getText("login", "retryCheckLiveCookie", times)
                    );
                    const countTimes = setInterval(() => {
                      times--;
                      if (times == 0) times = 5;
                      spin.text = getText(
                        "login",
                        "retryCheckLiveCookie",
                        times
                      );
                    }, 1000);

                    if (intervalCheckLiveCookieAndRelogin == false) {
                      intervalCheckLiveCookieAndRelogin = true;
                      const interval = setInterval(async () => {
                        const cookieIsLive = await checkLiveCookie(
                          cookieString,
                          facebookAccount.userAgent
                        );
                        if (cookieIsLive) {
                          clearInterval(interval);
                          clearInterval(countTimes);
                          intervalCheckLiveCookieAndRelogin = false;
                          const keyListen = Date.now();
                          isSendNotiErrorMessage = false;
                          global.GoatBot.Listening = api.listenMqtt(
                            createCallBackListen(keyListen)
                          );
                        }
                      }, 5000);
                    }
                  }
                  return;
                } else if (
                  error == "Connection closed." ||
                  error == "Connection closed by user."
                ) {
                  return;
                } else {
                  await handlerWhenListenHasError({
                    api,
                    threadModel,
                    userModel,
                    dashBoardModel,
                    globalModel,
                    threadsData,
                    usersData,
                    dashBoardData,
                    globalData,
                    error,
                  });
                  return log.err(
                    "LISTEN_MQTT",
                    getText("login", "callBackError"),
                    error
                  );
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

              if (event?.threadID && event?.isGroup) {
                try {
                  const runtimeThreadID =
                    String(event.threadID);

                  const runtimeInfo =
                    await api.getThreadInfo(runtimeThreadID);

                  const runtimeAdminBot =
                    Array.isArray(
                      global.GoatBot?.config?.adminBot
                    )
                      ? global.GoatBot.config.adminBot.map(String)
                      : [];

                  const participantSet = new Set();

                  if (
                    Array.isArray(
                      runtimeInfo?.participantIDs
                    )
                  ) {
                    for (
                      const id of runtimeInfo.participantIDs
                    ) {
                      participantSet.add(String(id));
                    }
                  }

                  if (
                    Array.isArray(runtimeInfo?.members)
                  ) {
                    for (
                      const member of runtimeInfo.members
                    ) {
                      if (!member) continue;

                      const id =
                        member.userID ??
                        member.id ??
                        member.uid;

                      if (
                        id != null &&
                        member.inGroup !== false
                      ) {
                        participantSet.add(String(id));
                      }
                    }
                  }

                  if (
                    Array.isArray(runtimeInfo?.userInfo)
                  ) {
                    for (
                      const member of runtimeInfo.userInfo
                    ) {
                      if (!member) continue;

                      const id =
                        member.userID ??
                        member.id ??
                        member.uid;

                      if (
                        id != null &&
                        member.inGroup !== false
                      ) {
                        participantSet.add(String(id));
                      }
                    }
                  }

                  runtimeThreadActive =
                    [...participantSet].some(
                      uid =>
                        runtimeAdminBot.includes(uid)
                    );

                  const activeThreads =
                    require("../../scripts/utils/activeThreads");

                  if (runtimeThreadActive) {
                    activeThreads.add(
                      runtimeThreadID
                    );

                    console.log(
                      `[Runtime Auth] ${runtimeThreadID}: Role 2 found -> ACTIVE`
                    );
                  } else {
                    activeThreads.remove(
                      runtimeThreadID
                    );

                    console.log(
                      `[Runtime Auth] ${runtimeThreadID}: Role 2 not found -> INACTIVE`
                    );
                  }
                } catch (error) {
                  runtimeThreadActive = false;

                  console.log(
                    `[Runtime Auth Error] ${event.threadID}:`,
                    error?.message || error
                  );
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
                  return;
                }

                if (
                  !event.body ||
                  !event.body.startsWith(
                    getPrefix(event.threadID)
                  )
                ) {
                  return;
                }

                const last =
                  global.notifiedThreads[
                    event.threadID
                  ] || 0;

                if (
                  Date.now() - last <
                  30 * 60 * 1000
                ) {
                  return;
                }

                global.notifiedThreads[
                  event.threadID
                ] = Date.now();

                return api.sendMessage(
                  `⚠️ | This group is not authorized to use this bot.

To activate the bot in this group, please contact the bot administrator.

https://www.facebook.com/profile.php?id=61595053149246

After approval, the bot will be activated automatically.`,
                  event.threadID
                );
              }

              if (event.messageID && event.type == "message") {
                if (storage5Message.includes(event.messageID))
                  Object.keys(callbackListenTime)
                    .slice(0, -1)
                    .forEach((key) => {
                      callbackListenTime[key] = () => {};
                    });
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
                  if (event.body.startsWith(prefix))
                    return api.sendMessage(
                      getText("login", "userBanned"),
                      event.threadID
                    );
                  return;
                } else return;
              }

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

              if (hasBanned === false) handlerAction(event);
              else return log.err("GBAN", getText("login", "youAreBanned"));
            }

            // ————————————————— CREATE CALLBACK ————————————————— //
            function createCallBackListen(key) {
              key = randomString(10) + (key || Date.now());
              callbackListenTime[key] = callBackListen;
              return function (error, event) {
                callbackListenTime[key](error, event);
              };
            }

            // ———————————————————— START BOT ———————————————————— //
            await stopListening();
            global.GoatBot.Listening = api.listenMqtt(createCallBackListen());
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
                await server.listen(PORT);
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
                if (restartListenMqtt.enable == false) {
                  clearInterval(restart);
                  return log.warn(
                    "LISTEN_MQTT",
                    getText("login", "stopRestartListenMessage")
                  );
                }
                try {
                  await stopListening();
                  await sleep(
                    restartListenMqtt.delayAfterStopListening || 2000
                  );
                  global.GoatBot.Listening = api.listenMqtt(
                    createCallBackListen()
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
                }
              }, restartListenMqtt.timeRestart);
              global.intervalRestartListenMqtt = restart;
            }
            require("../autoUptime.js");
            resolveLogin();
          }
        );
      })(appState);
    });

    // 📌 SAFE ACCOUNT FILE WATCHER LOGIC
    if (global.GoatBot.config.autoReloginWhenChangeAccount) {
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

              await startBot(false);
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
startBot();

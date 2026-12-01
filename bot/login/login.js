const fs = require("fs-extra");
const path = require("path");
const { InstaAPI, InstaClient } = require("@cexi/hoonica");
const { logger, getText } = require("../utils");

const ROOT = path.join(__dirname, "..", "..");
const DATA_DIR = process.env.INSTA_DATA_DIR || ROOT;
const DEVICE_FILE = path.join(DATA_DIR, "device.json");
const APPSTATE_FILE = path.join(DATA_DIR, "appstate.json");
const PLACEHOLDER_RE = /paste your json cookie here/i;
const TRANSIENT_RETRIES = 4;
const RETRY_MAX_WAIT_MS = 10 * 60 * 1000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

try {
  fs.ensureDirSync(DATA_DIR);
} catch (_) {}

// Instagram's web API requires browser-generated session params for its
// Direct GraphQL session check. Reuse a saved/env/config copy when available;
// otherwise harvest them through the already-running Chromium CDP endpoint.
function readSessionParams() {
  const rawEnv = (process.env.INSTAGRAM_SESSION_PARAMS || "").trim();
  if (rawEnv) {
    for (const text of [rawEnv, Buffer.from(rawEnv, "base64").toString("utf8")]) {
      try {
        const parsed = JSON.parse(text);
        if (parsed && typeof parsed === "object" && Object.keys(parsed).length) return parsed;
      } catch (_) {}
    }
  }
  const fromConfig = global.InstaBot.config.instagramAccount?.sessionParams;
  if (fromConfig && typeof fromConfig === "object" && Object.keys(fromConfig).length) {
    return fromConfig;
  }
  // Let InstaAPI load its default session-params.json instead of passing a
  // truthy empty object, which would suppress the package's file loader.
  return null;
}

function applyProxy() {
  const proxy = global.InstaBot.config.proxy;
  if (!proxy) return;
  const url = typeof proxy === "string" ? proxy : proxy.https || proxy.http || proxy.url;
  if (!url) return;
  for (const key of ["HTTPS_PROXY", "https_proxy", "HTTP_PROXY", "http_proxy"]) {
    process.env[key] = url;
  }
  logger.info("SESSION", getText("login", "proxyEnabled", url.replace(/\/\/[^@]*@/, "//***@")));
}

function readCookie() {
  const fromEnv = (process.env.INSTAGRAM_COOKIE || "").trim();
  if (fromEnv) return fromEnv;

  // Support both the legacy filename and the existing account.txt filename.
  for (const fileName of ["instagram-account.txt", "account.txt"]) {
    const cookieFilePath = path.join(ROOT, fileName);
    if (!fs.existsSync(cookieFilePath)) continue;

    const fromFile = fs.readFileSync(cookieFilePath, "utf8").trim();
    if (fromFile && !PLACEHOLDER_RE.test(fromFile)) return fromFile;
  }

  return (global.InstaBot.config.instagramAccount?.sessionCookie || "").trim();
}

async function connect(cookieData, sessionParams) {
  for (let attempt = 0; ; attempt += 1) {
    let native;
    try {
      const options = {
        deviceFile: DEVICE_FILE,
        appStateFile: APPSTATE_FILE,
        // Keep the package's own poll floor in step with the bot's requested
        // interval, otherwise listen() silently raises a short cycle back up.
        minPollIntervalMs: global.InstaBot.config.pollInterval ?? 15000,
        // Realtime (MQTT push) is opt-in. When enabled, the bot owns one
        // independent safety poll via startSafetyPoll() in handler/listen.js.
        // Disable the package's internal fallback poller to avoid running two
        // fallback pollers after a broker failure; listen.js re-arms MQTT while
        // the independent safety poll continues delivering inbox events.
        realtime: { enabled: global.InstaBot.config.realtime === true, fallback: false },
        // FCA selfListen: true = also process commands sent from the bot's own
        // account (useful for testing). Off by default; the bot otherwise drops
        // its own outbound messages so a command cannot reply to itself forever.
        selfListen: global.InstaBot.config.selfListen === true,
        // Outbound send pacing. The bot's no-delay profile (config.sendPacing) is
        // handed to the package as its documented option — the throttle lives in
        // the package, not patched here. Applied on the native client so it is in
        // force before the first send.
        sendPacing: require("../pacing").resolveSendPacing(global.InstaBot.config),
        // Use an explicitly configured remote browser only when requested.
        // Otherwise hoonica launches system Chromium or its bundled Render build.
        browserURL:
          process.env.INSTAGRAM_BROWSER_URL ||
          global.InstaBot.config.instagramAccount?.browserURL ||
          undefined,
        browserExecutablePath:
          process.env.CHROMIUM_PATH ||
          process.env.PUPPETEER_EXECUTABLE_PATH ||
          global.InstaBot.config.instagramAccount?.browserExecutablePath ||
          undefined,
        browserHeadless: true
      };
      if (sessionParams && Object.keys(sessionParams).length) {
        options.sessionParams = sessionParams;
      }
      native = new InstaAPI(cookieData, options);
    } catch (error) {
      // A malformed/missing sessionid is a local credential problem, not a
      // transient network failure. Tag it so the supervisor does not retry it.
      if (/sessionid missing from cookie|cookie must be a string/i.test(String(error.message || error))) {
        error.code = "IG_CREDENTIALS_INVALID";
      }
      throw error;
    }
    try {
      // Load cached params first; if absent, hoonica launches local or bundled
      // Chromium and harvests a fresh browser session automatically.
      if (typeof native.http?.hasSessionParams === "function" && !native.http.hasSessionParams()) {
        logger.info("SESSION", "Browser session parameters missing; generating automatically...");
        const harvested = await native.refreshSession();
        if (!harvested || !native.http.hasSessionParams()) {
          const error = new Error(
            "Instagram browser session parameters could not be generated. Check the bundled Chromium runtime or configure CHROMIUM_PATH / INSTAGRAM_BROWSER_URL."
          );
          error.code = "IG_SESSION_PARAMS_MISSING";
          throw error;
        }
        logger.success("SESSION", "Instagram browser session parameters harvested successfully.");
      }

      const info = await native.init();
      return { native, info };
    } catch (error) {
      // A cached browser-param set can age out while the cookie remains valid.
      // Refresh once on ambiguous/GraphQL validation failures, but never retry
      // explicit login rejection, checkpoints, or account restrictions.
      if ([
        "IG_SESSION_CHECK_UNEXPECTED",
        "IG_GRAPHQL_ERROR",
        "IG_SESSION_PARAMS_MISSING"
      ].includes(error.code)) {
        const refreshed = await native.refreshSession();
        if (refreshed && native.http.hasSessionParams()) {
          const info = await native.init();
          return { native, info };
        }
      }

      if (error.code !== "IG_TRANSIENT" || attempt >= TRANSIENT_RETRIES) throw error;
      const wait = Math.min(Math.max(error.retryAfterMs || 0, 30000 * 2 ** attempt), RETRY_MAX_WAIT_MS);
      logger.warn(
        "SESSION",
        getText("login", "transientRetry", error.state || "unknown", Math.round(wait / 1000), attempt + 1, TRANSIENT_RETRIES)
      );
      await sleep(wait);
    }
  }
}

async function loginBot() {
  applyProxy();

  const cookieData = readCookie();
  if (!cookieData) {
    const error = new Error(getText("login", "noCookie"));
    error.code = "IG_CREDENTIALS_MISSING";
    throw error;
  }

  let sessionParams = readSessionParams();

  let result;
  try {
    result = await connect(cookieData, sessionParams);
  } catch (error) {
    if (error.code !== "IG_SESSION_INVALID" || !sessionParams || Object.keys(sessionParams).length === 0) throw error;
    logger.warn("SESSION", getText("login", "staleSessionParams"));
    // Supplied params are static (env/config), so retrying just repeats the same
    // failed login. Retry once without them: the web API accepts the cookie alone.
    result = await connect(cookieData, {});
  }

  const { native, info } = result;
  const api = new InstaClient(native, { sessionGuardFile: APPSTATE_FILE });

  // Realtime push wiring the reaction watcher rides on. The inbox listener owns
  // the session's single shared MQTT connection; these hooks let the watcher
  // attach its own "direct" listener to that same connection instead of dialing
  // a second one (a second connection on the same device id steals the Direct
  // stream and leaves the bot deaf). Without them the watcher's fast path never
  // attaches and every reaction falls back to the 5s poll.
  const realtimeEnabled = global.InstaBot.config.realtime === true;
  global.InstaBot.realtimeOptions = () => ({ enabled: realtimeEnabled });
  global.InstaBot.realtimeClient = () => (api.api && api.api._realtime) || null;
  const pacing = require("../pacing").resolveSendPacing(global.InstaBot.config);
  logger.info(
    "SESSION",
    getText("login", "sendPacing", pacing.enabled ? "on" : "off", pacing.globalMinGapMs, pacing.perThreadMinGapMs, pacing.jitterMs)
  );
  api.username = info.username || null;
  logger.success("LOGIN INSTAGRAM", getText("login", "loginSuccess", info.username || info.userID));
  return api;
}

module.exports = loginBot;

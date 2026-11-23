// Load the lightweight loader first. It does not load language utilities
// until initGlobal() has installed global.GoatBot.
const { initGlobal, loadCommands, loadEvents } = require("./bot/loader");

initGlobal(__dirname);

// Runtime modules may import bot/utils and language files, so load them only
// after the GoatBot compatibility globals are ready.
const loginBot = require("./bot/login/login");
const loadData = require("./bot/login/loadData");
const startListening = require("./bot/handler/listen");
const startReactionWatcher = require("./bot/handler/reactionWatcher");
const { logger, getText } = require("./bot/utils");
const httpRetry = require("./bot/httpRetry");
const graphBridge = require("./bot/graphBridge");
const ttyCompat = require("./bot/ttyCompat");
const watchdog = require("./bot/watchdog");
const { scheduleAutoRestart } = require("./bot/autoRestart");

// Install before commands require axios so their client shares the interceptor.
httpRetry.install();
// Rewrites frozen Facebook Graph picture URLs (pp.js, ...) to Instagram CDN
// avatars on the shared axios instance.
graphBridge.install();
// The bot runs with stdio redirected, where process.stderr.clearLine is absent;
// cmd.js's install spinner calls it and throws. Provide no-op fallbacks.
ttyCompat.install();

// A command that fires an async call without awaiting it (or without its own
// .catch) turns any rejection into a fatal crash: Node's default is to abort the
// process. Several ported commands do exactly this — translate.js calls
// translateAndSendMessage() un-awaited, and a 429 from translate.googleapis.com
// then kills the whole bot. The supervisor only restarts on exit code 2, so an
// unhandled rejection here means the bot stays down for good. Log and keep the
// process alive instead.
process.on("unhandledRejection", (reason) => {
  logger.error("UNCAUGHT", `Unhandled promise rejection: ${(reason && (reason.stack || reason.message)) || reason}`);
});
process.on("uncaughtException", (error) => {
  logger.error("UNCAUGHT", `Uncaught exception: ${(error && (error.stack || error.message)) || error}`);
});

async function start() {
  logger.master("BOT_STARTED", getText("InstaBot", "starting"));

  const api = await loginBot();
  global.InstaBot.api = api;
  global.InstaBot.userID = api.getCurrentUserID ? api.getCurrentUserID() : null;
  // Upstream commands nod to the fca handle (global.GoatBot.fcaApi) and the bot
  // id (global.GoatBot.botID); both are the login adapter here.
  global.GoatBot.fcaApi = api;
  global.GoatBot.botID = global.InstaBot.userID;

  // GoatBot-Pro prints the big-text banner + brings up the database (and runs
  // the auto-sync) from bot/login/loadData.js *after* login, then loads scripts.
  await loadData(api);

  // The Instagram account used for this personal-account bot is the default
  // owner. Preserve any additional owner IDs explicitly configured by the user.
  const loggedInOwnerID = String(global.InstaBot.userID || "");
  if (loggedInOwnerID) {
    const configuredOwners = Array.isArray(global.GoatBot.config.ownerBot)
      ? global.GoatBot.config.ownerBot.map(String)
      : [];
    global.GoatBot.config.ownerBot = [...new Set([...configuredOwners, loggedInOwnerID])];
  }

  loadCommands(__dirname);
  loadEvents(__dirname);

  logger.info("BOT", getText("InstaBot", "botIDLogged", global.InstaBot.userID || "unknown"));

  const listener = startListening(api);
  startReactionWatcher(api);
  logger.master("BOT_STARTED", getText("InstaBot", "listening"));

  // The process can stay alive and healthy-looking while the listener is wedged
  // (the Railway run sat deaf for 19.9h with a flat memory graph). Nothing in the
  // poller reports that, so a watchdog watches the one signal that cannot lie:
  // the last successful Instagram request.
  watchdog.attach(api);
  watchdog.start({
    stallMs: global.InstaBot.config.watchdogStallMs,
    onRevive: () => listener && typeof listener.revive === "function" && listener.revive(),
    getState: () => (listener && typeof listener.getState === "function" ? listener.getState() : null)
  });

  scheduleAutoRestart(global.InstaBot.config);
}

start().catch(async (error) => {
  // Always print the original error before using language translations.
  console.error("[STARTUP-ERROR] Original error:");
  console.error(error && error.stack ? error.stack : error);

  if (error && [
    "IG_SESSION_INVALID",
    "IG_CHALLENGE",
    "IG_SUSPENDED",
    "IG_CREDENTIALS_MISSING",
    "IG_CREDENTIALS_INVALID",
    "IG_SESSION_PARAMS_MISSING"
  ].includes(error.code)) {
    let langKey = error.code === "IG_CHALLENGE"
      ? "sessionChallenge"
      : error.code === "IG_SUSPENDED" ? "sessionSuspended" : "sessionInvalid";

    // Only the ambiguous unauthenticated response needs a diagnostic probe.
    // Challenge and suspension are already explicit, non-recoverable states.
    if (error.code === "IG_SESSION_INVALID") {
      try {
        const diagnoseSession = require("./bot/login/diagnose");
        const result = await diagnoseSession();
        langKey = result.langKey || langKey;
      } catch (diagnoseError) {
        console.error("[SESSION-DIAGNOSE-ERROR]", diagnoseError.stack || diagnoseError);
      }
    }

    const detailMessage = [
      "IG_CREDENTIALS_MISSING",
      "IG_CREDENTIALS_INVALID",
      "IG_SESSION_PARAMS_MISSING"
    ].includes(error.code) ? error.message : getText("login", langKey);
    logger.error("BOT_STARTED", detailMessage);
    // Reserved exit code: the parent supervisor must not retry a rejected
    // session or security checkpoint with the same credentials.
    process.exit(78);
  }

  logger.error(
    "BOT_STARTED",
    `Startup failed: ${error && error.message ? error.message : String(error)}`
  );
  process.exit(1);
});

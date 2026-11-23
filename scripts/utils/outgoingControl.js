// Shared outbound controls for the Instagram DM client.
// One wrapper owns global mute, per-thread sleep and per-thread message limits.
// State is intentionally in-memory, matching the original command behavior.
const DEFAULT_LIMIT = 40;
const WINDOW_MS = 20 * 60 * 1000;

function state() {
  if (!global.__OUTGOING_CONTROL_STATE__) {
    global.__OUTGOING_CONTROL_STATE__ = {
      globalMutedUntil: 0,
      sleepingThreads: Object.create(null),
      limits: Object.create(null),
      originalSend: null,
      bypassDepth: 0
    };
  }
  return global.__OUTGOING_CONTROL_STATE__;
}

function getThreadID(args) {
  const candidate = args[1];
  if (typeof candidate === "string" || typeof candidate === "number") return String(candidate);
  if (candidate && candidate.threadID != null) return String(candidate.threadID);
  if (args[0] && args[0].threadID != null) return String(args[0].threadID);
  return null;
}

function getLimit(threadID, create = true) {
  const data = state();
  const id = String(threadID);
  if (!data.limits[id] && create) {
    data.limits[id] = {
      count: 0,
      windowStartedAt: Date.now(),
      max: DEFAULT_LIMIT,
      enabled: true
    };
  }
  return data.limits[id] || null;
}

function refreshLimit(limit, now = Date.now()) {
  if (now - limit.windowStartedAt >= WINDOW_MS) {
    limit.count = 0;
    limit.windowStartedAt = now;
  }
  return limit;
}

function install(api) {
  if (!api || typeof api.sendMessage !== "function") {
    throw new TypeError("outgoingControl.install requires api.sendMessage");
  }
  if (api.__outgoingControlInstalled) return true;

  const data = state();
  const originalSend = api.sendMessage.bind(api);
  if (!data.originalSend) data.originalSend = originalSend;

  api.sendMessage = function (form, threadID, ...rest) {
    const id = threadID == null ? null : String(threadID);
    const now = Date.now();

    // Internal status/confirmation replies bypass only these three controls.
    // Other wrappers (adult-content guard and latency tracking) still run.
    if (data.bypassDepth > 0) return originalSend(form, threadID, ...rest);

    if (now < data.globalMutedUntil) {
      console.log(`[BOT-OFF] suppressed outgoing message; ${Math.ceil((data.globalMutedUntil - now) / 60000)}m left`);
      return Promise.resolve(undefined);
    }

    if (id) {
      const sleepUntil = Number(data.sleepingThreads[id]) || 0;
      if (now < sleepUntil) {
        console.log(`[OFF] suppressed outgoing message in thread ${id}; ${Math.ceil((sleepUntil - now) / 60000)}m left`);
        return Promise.resolve(undefined);
      }
      if (sleepUntil && now >= sleepUntil) delete data.sleepingThreads[id];

      const limit = refreshLimit(getLimit(id, true), now);
      if (limit.enabled) {
        if (limit.count >= limit.max) {
          const remaining = Math.max(0, WINDOW_MS - (now - limit.windowStartedAt));
          console.log(`[LIMIT] thread ${id} reached ${limit.count}/${limit.max}; reset in ${Math.ceil(remaining / 60000)}m`);
          return Promise.resolve(undefined);
        }
        limit.count += 1;
        console.log(`[LIMIT] thread ${id}: ${limit.count}/${limit.max}`);
      }
    }

    return originalSend(form, threadID, ...rest);
  };

  api.__outgoingControlInstalled = true;
  console.log("[OUTGOING-CONTROL] shared send hook installed");
  return true;
}

function sendUnrestricted(api, form, threadID, replyToMessageID) {
  if (!api || typeof api.sendMessage !== "function") {
    return Promise.reject(new Error("Instagram sendMessage is unavailable"));
  }
  const data = state();
  // Route through the current API wrapper chain, bypassing only this module's
  // global mute / thread sleep / limit checks. Adult filtering and latency
  // tracking remain active. The bypass flag is checked synchronously.
  data.bypassDepth += 1;
  try {
    return api.sendMessage(form, threadID, undefined, replyToMessageID);
  } finally {
    data.bypassDepth -= 1;
  }
}

function setGlobalMute(minutes) {
  const until = minutes > 0 ? Date.now() + minutes * 60 * 1000 : 0;
  state().globalMutedUntil = until;
  return until;
}

function getGlobalMute() {
  const until = Number(state().globalMutedUntil) || 0;
  return { until, remainingMs: Math.max(0, until - Date.now()) };
}

function setThreadSleep(threadID, minutes) {
  const until = Date.now() + minutes * 60 * 1000;
  state().sleepingThreads[String(threadID)] = until;
  return until;
}

function clearThreadSleep(threadID) {
  delete state().sleepingThreads[String(threadID)];
}

function getThreadSleep(threadID) {
  const id = String(threadID);
  const until = Number(state().sleepingThreads[id]) || 0;
  if (until && until <= Date.now()) {
    delete state().sleepingThreads[id];
    return { until: 0, remainingMs: 0 };
  }
  return { until, remainingMs: Math.max(0, until - Date.now()) };
}

function getLimitStatus(threadID) {
  const limit = refreshLimit(getLimit(threadID, true));
  const remainingMs = Math.max(0, WINDOW_MS - (Date.now() - limit.windowStartedAt));
  return {
    enabled: limit.enabled,
    count: limit.count,
    max: limit.max,
    remainingMs,
    windowStartedAt: limit.windowStartedAt
  };
}

function configureLimit(threadID, action, customMax) {
  const limit = getLimit(threadID, true);
  refreshLimit(limit);
  if (action === "on") {
    limit.enabled = true;
    limit.max = Number.isInteger(customMax) && customMax > 0 ? customMax : DEFAULT_LIMIT;
    limit.count = 0;
    limit.windowStartedAt = Date.now();
  } else if (action === "off") {
    limit.enabled = false;
  } else if (action === "reset") {
    limit.count = 0;
    limit.windowStartedAt = Date.now();
  }
  return getLimitStatus(threadID);
}

module.exports = {
  DEFAULT_LIMIT,
  WINDOW_MS,
  install,
  sendUnrestricted,
  setGlobalMute,
  getGlobalMute,
  setThreadSleep,
  clearThreadSleep,
  getThreadSleep,
  getLimitStatus,
  configureLimit
};

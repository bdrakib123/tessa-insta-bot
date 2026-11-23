const control = require("../utils/outgoingControl");

function formatStatus(status) {
  const minutesLeft = Math.ceil(status.remainingMs / 60000);
  return [
    "📊 [ DM Thread Message Limit ]",
    "",
    `Status: ${status.enabled ? "🟢 ON" : "🔴 OFF"}`,
    `Limit: ${status.max}টি outgoing message / ২০ মিনিট`,
    `Messages: ${status.count}/${status.max}`,
    `Reset in: ${minutesLeft} মিনিট`,
    "",
    "Commands:",
    "/limit on [number]",
    "/limit off",
    "/limit reset",
    "/limit"
  ].join("\n");
}

module.exports = {
  config: {
    name: "limit",
    version: "2.0",
    author: "Hoon",
    role: 4,
    countDown: 3,
    shortDescription: "প্রতি DM thread-এ outgoing message limit নিয়ন্ত্রণ",
    category: "System"
  },

  onLoad({ api }) {
    control.install(api);
  },

  async onStart({ api, event, args }) {
    const threadID = String(event.threadID);
    const action = String(args[0] || "").toLowerCase();

    if (!action) {
      return control.sendUnrestricted(
        api,
        formatStatus(control.getLimitStatus(threadID)),
        threadID,
        event.messageID
      );
    }

    if (action === "on") {
      const raw = args[1] == null ? NaN : Number(args[1]);
      const max = Number.isInteger(raw) && raw > 0 ? raw : control.DEFAULT_LIMIT;
      const status = control.configureLimit(threadID, "on", max);
      return control.sendUnrestricted(
        api,
        `✅ এই DM thread-এর Limit ON করা হয়েছে।\nLimit: ${status.max}টি outgoing message / ২০ মিনিট\nCounter নতুন করে ০ থেকে শুরু হয়েছে।`,
        threadID,
        event.messageID
      );
    }

    if (action === "off") {
      const status = control.configureLimit(threadID, "off");
      return control.sendUnrestricted(
        api,
        `🔴 এই DM thread-এর Limit OFF করা হয়েছে। এখন outgoing message-এর এই limit প্রয়োগ হবে না।\nবর্তমান counter: ${status.count}/${status.max}`,
        threadID,
        event.messageID
      );
    }

    if (action === "reset") {
      const status = control.configureLimit(threadID, "reset");
      return control.sendUnrestricted(
        api,
        `🔄 এই DM thread-এর counter reset হয়েছে।\nনতুন counter: 0/${status.max}`,
        threadID,
        event.messageID
      );
    }

    return control.sendUnrestricted(
      api,
      "ভুল ব্যবহার।\n/limit\n/limit on [number]\n/limit off\n/limit reset",
      threadID,
      event.messageID
    );
  }
};

const control = require("../utils/outgoingControl");

module.exports = {
  config: {
    name: "limitcheck",
    aliases: ["lmtck"],
    version: "2.0",
    author: "Hoon",
    role: 0,
    countDown: 3,
    shortDescription: "বর্তমান DM thread-এর outgoing message limit দেখুন",
    category: "Utility"
  },

  async onStart({ api, event }) {
    const threadID = String(event.threadID);
    const status = control.getLimitStatus(threadID);
    const minutesLeft = Math.ceil(status.remainingMs / 60000);

    const lines = [
      "📊 [ DM Thread Limit Check ]",
      "",
      `Status: ${status.enabled ? "🟢 ON" : "🔴 OFF"}`,
      `Limit: ${status.count}/${status.max} outgoing messages (২০ মিনিট)`,
      status.enabled
        ? status.count >= status.max
          ? `⚠️ Limit reached — reset হতে প্রায় ${minutesLeft} মিনিট বাকি। এই thread-এ bot-এর outgoing reply আপাতত আটকে আছে।`
          : `⏳ Limit reset হতে প্রায় ${minutesLeft} মিনিট বাকি।`
        : "✅ Limit বন্ধ; এই thread-এ message cap প্রয়োগ হচ্ছে না।",
      "",
      "বিস্তারিত দেখতে /limit ব্যবহার করুন।"
    ];

    // This status command deliberately bypasses the outgoing cap so users can
    // still inspect the limit after the thread has reached its maximum.
    return control.sendUnrestricted(api, lines.join("\n"), threadID, event.messageID);
  }
};

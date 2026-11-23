"use strict";

const spamTracker = require("../utils/spamTracker");

module.exports = {
  config: {
    name: "spamgc",
    aliases: ["spamthread", "spamdm", "dmtop"],
    version: "2.0.0",
    author: "Hoon / Instagram port",
    countDown: 5,
    role: 2,
    shortDescription: "Show the most active Instagram DM conversations",
    category: "system",
    guide: "{pn}"
  },

  onStart: async function ({ message, threadsData }) {
    try {
      const rows = await spamTracker.getTop("thread", 10);
      if (!rows.length) {
        return message.reply("ℹ️ এখনো কোনো Instagram DM thread activity record হয়নি।");
      }

      const lines = [
        "📊 TOP 10 ACTIVE INSTAGRAM DM THREADS",
        "ℹ️ Counts are tracked since this bot's tracker started.",
        ""
      ];

      for (let i = 0; i < rows.length; i++) {
        const threadID = String(rows[i].key);
        let name = "Instagram conversation";
        try {
          const thread = await threadsData.get(threadID);
          name = thread?.threadName || thread?.name || thread?.title || name;
        } catch (_) {}

        lines.push(
          (i + 1) + ". " + String(name).slice(0, 80),
          "🆔 " + threadID,
          "📨 Tracked messages: " + Number(rows[i].count || 0).toLocaleString(),
          ""
        );
      }

      return message.reply(lines.join("\n").trim());
    } catch (error) {
      console.error("[SPAMGC] Instagram DM thread stats failed:", error?.stack || error);
      return message.reply("❌ Instagram DM thread statistics load করা যায়নি।");
    }
  }
};

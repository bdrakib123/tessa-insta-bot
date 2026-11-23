"use strict";

const spamTracker = require("../utils/spamTracker");

module.exports = {
  config: {
    name: "topmsg",
    aliases: ["topmessage", "msgtop"],
    version: "2.0.0",
    author: "Hoon / Instagram port",
    countDown: 5,
    role: 0,
    shortDescription: "Show the most active Instagram DM users",
    category: "info",
    guide: "{pn} [limit]"
  },

  onStart: async function ({ message, usersData, args }) {
    try {
      const requested = Number.parseInt(args?.[0], 10);
      const limit = Number.isInteger(requested) && requested > 0
        ? Math.min(requested, 20)
        : 10;
      const rows = await spamTracker.getTop("user", limit);

      if (!Array.isArray(rows) || rows.length === 0) {
        return message.reply("📊 এখনো কোনো tracked Instagram DM message পাওয়া যায়নি।");
      }

      const medals = ["🥇", "🥈", "🥉"];
      const lines = [
        "🏆 INSTAGRAM DM TOP MESSAGERS",
        "📌 Counts are bot-tracked messages across DMs.",
        ""
      ];

      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        let name = "Unknown user";
        try {
          name = await usersData.getName(String(row.key)) || name;
        } catch (_) {}
        const mark = medals[i] || "#" + (i + 1);
        lines.push(mark + " " + name + " — " + Number(row.count || 0).toLocaleString() + " messages");
      }

      return message.reply(lines.join("\n"));
    } catch (error) {
      console.error("[TOPMSG] Instagram DM ranking failed:", error?.message || error);
      return message.reply("❌ Instagram DM message ranking load করা যায়নি।");
    }
  }
};

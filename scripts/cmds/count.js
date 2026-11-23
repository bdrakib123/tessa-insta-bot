"use strict";

const spamTracker = require("../utils/spamTracker");

module.exports = {
  config: {
    name: "count",
    aliases: ["c", "dmcount"],
    version: "2.0.0",
    author: "Hoon / Instagram port",
    countDown: 5,
    role: 0,
    shortDescription: "Show bot-tracked Instagram DM message counts",
    category: "info",
    guide: "{pn} | {pn} reply | {pn} @mention | {pn} all"
  },

  onStart: async function ({ args, event, message, usersData }) {
    try {
      if (String(args?.[0] || "").toLowerCase() === "all") {
        const rows = await spamTracker.getTop("user", 50);
        if (!rows.length) return message.reply("📊 এখনো কোনো tracked DM message পাওয়া যায়নি।");

        const lines = [
          "📊 INSTAGRAM DM MESSAGE RANKING",
          "📌 Counts are bot-tracked messages across DMs.",
          ""
        ];
        for (let i = 0; i < rows.length; i++) {
          let name = "Unknown user";
          try { name = await usersData.getName(String(rows[i].key)) || name; } catch (_) {}
          lines.push((i + 1) + ". " + name + " — " + Number(rows[i].count || 0).toLocaleString());
        }
        return message.reply(lines.join("\n"));
      }

      let targetID = null;
      if (event.messageReply?.senderID) {
        targetID = String(event.messageReply.senderID);
      } else {
        const mentions = event.mentions || {};
        targetID = Object.keys(mentions)[0] || null;
      }
      if (!targetID) targetID = String(event.senderID);

      const count = await spamTracker.getCount("user", targetID);
      let name = "Unknown user";
      try { name = await usersData.getName(targetID) || name; } catch (_) {}

      return message.reply(
        "📊 INSTAGRAM DM MESSAGE COUNT\n\n" +
        "👤 User: " + name + "\n" +
        "🆔 UID: " + targetID + "\n" +
        "💬 Bot-tracked messages: " + Number(count || 0).toLocaleString() + "\n\n" +
        "ℹ️ এটি bot চালু হওয়ার পর tracker-এ রেকর্ড হওয়া message count; Instagram-এর lifetime thread total নয়।"
      );
    } catch (error) {
      console.error("[COUNT] Instagram DM count failed:", error?.message || error);
      return message.reply("❌ Instagram DM count load করা যায়নি।");
    }
  }
};

"use strict";
const { hasCurrentUserPermission } = require("../utils/rolePermissions");
const spamTracker = require("../utils/spamTracker");
module.exports = {
  config: { name: "thdactive", aliases: ["thread-active", "thdin"], version: "5.0.0", author: "Hoon / Instagram port", role: 2, countDown: 5, category: "owner", shortDescription: "Show Instagram DM threads active in the last 30 days", guide: "{pn}" },
  onStart: async function ({ threadsData, message, event }) {
    if (!hasCurrentUserPermission(event.senderID, 2, event.threadID)) return message.reply("❌ এই command ব্যবহারের permission নেই।");
    try {
      const all = await threadsData.getAll();
      if (!Array.isArray(all)) return message.reply("❌ Thread database load করা যায়নি।");
      const active = new Set((await spamTracker.getThreadActivity(30)).map(x => String(x.threadID)));
      const conversations = [...new Set(all.filter(x => x?.threadID).map(x => String(x.threadID)))];
      return message.reply("🟢 ACTIVE INSTAGRAM DMs\nActive (30 days): " + conversations.filter(id => active.has(id)).length + "\nSaved conversations: " + conversations.length + "\nNote: tracker event history is bounded.");
    } catch (e) { console.error("[THDACTIVE]", e); return message.reply("❌ Active DM হিসাব করা যায়নি: " + (e.message || e)); }
  }
};
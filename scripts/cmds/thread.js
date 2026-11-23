"use strict";
const { hasCurrentUserPermission } = require("../utils/rolePermissions");
module.exports = {
  config: { name: "thread", aliases: ["dmthread"], version: "2.0.0", author: "Hoon / Instagram port", role: 2, countDown: 5, category: "owner", shortDescription: "Search and inspect saved Instagram DM conversations", guide: "{pn} find <name> | {pn} info [threadID]" },
  onStart: async function ({ args, threadsData, message, event, api }) {
    if (!hasCurrentUserPermission(event.senderID, 2, event.threadID)) return message.reply("❌ এই command ব্যবহারের permission নেই।");
    const action = String(args[0] || "info").toLowerCase();
    try {
      if (["find", "search", "-f", "-s"].includes(action)) {
        const keyword = args.slice(1).join(" ").trim().toLowerCase();
        if (!keyword) return message.reply("ব্যবহার: .thread find <conversation name>");
        const all = await threadsData.getAll();
        const rows = (Array.isArray(all) ? all : []).filter(x => x?.threadID && String(x.threadName || x.name || x.title || "").toLowerCase().includes(keyword)).slice(0, 30);
        if (!rows.length) return message.reply("❌ কোনো matching Instagram DM conversation পাওয়া যায়নি।");
        return message.reply("🔎 Found " + rows.length + " conversation(s):\n\n" + rows.map((x,i) => (i+1)+". "+(x.threadName || x.name || x.title || "Instagram DM")+"\n🆔 "+x.threadID).join("\n\n"));
      }
      if (["info", "-i"].includes(action)) {
        const tid = /^\d+$/.test(String(args[1] || "")) ? String(args[1]) : String(event.threadID);
        const saved = await threadsData.get(tid);
        let live = null;
        if (typeof api.getThreadInfo === "function") { try { live = await api.getThreadInfo(tid); } catch (_) {} }
        const users = live?.userInfo || live?.users || live?.participants || saved?.members || [];
        const count = Array.isArray(users) ? users.length : Object.keys(users || {}).length;
        return message.reply(["📷 INSTAGRAM DM THREAD INFO","📝 Name: "+(saved?.threadName || saved?.name || live?.threadName || live?.name || "Instagram conversation"),"🆔 Thread ID: "+tid,"👥 Participant records: "+count,"💬 Message preview count: "+(live?.messageCount ?? "Not available"),"📦 Saved in database: "+(saved ? "Yes":"No")].join("\n"));
      }
      return message.reply("ব্যবহার:\n.thread find <name>\n.thread info [threadID]\nInstagram DM-এ unsupported group ban/unban অপশন বাদ দেওয়া হয়েছে।");
    } catch (e) { console.error("[THREAD]",e); return message.reply("❌ Instagram thread তথ্য পাওয়া যায়নি: "+(e.message || e)); }
  }
};
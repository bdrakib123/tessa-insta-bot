"use strict";

module.exports = {
  config: {
    name: "groupinfo",
    aliases: ["chatinfo", "threadinfo"],
    version: "2.0.0",
    author: "Hoon / Instagram port",
    countDown: 5,
    role: 0,
    shortDescription: "Show Instagram conversation information",
    category: "info",
    guide: "{pn}"
  },

  onStart: async function ({ api, event, message }) {
    const threadID = String(event?.threadID || "");
    if (!threadID) return message.reply("❌ Instagram thread ID পাওয়া যায়নি।");
    if (typeof api?.getThreadInfo !== "function") {
      return message.reply("❌ এই ICA adapter-এ getThreadInfo() পাওয়া যাচ্ছে না।");
    }

    try {
      const info = await api.getThreadInfo(threadID);
      if (!info) return message.reply("❌ Instagram thread information পাওয়া যায়নি।");

      const participants = Array.isArray(info.participantIDs)
        ? info.participantIDs.map(String)
        : Array.isArray(info.participants)
          ? info.participants.map(item => String(item?.id || item?.pk || item))
          : [];
      const messageCount = Number.isFinite(Number(info.messageCount))
        ? Number(info.messageCount)
        : null;
      const title = info.threadName || info.name || info.title || "Instagram conversation";
      const isGroup = info.isGroup === true || info.isGroup === 1 || info.threadType === 2;

      const lines = [
        "📷 INSTAGRAM CONVERSATION INFO",
        "",
        "📝 Name: " + title,
        "🆔 Thread ID: " + threadID,
        "💬 Type: " + (isGroup ? "Group conversation" : "Direct conversation"),
        "👥 Participants: " + (participants.length || "Not provided"),
        "💬 Message count: " + (messageCount == null ? "Not provided by Instagram" : messageCount.toLocaleString()),
        "",
        "ℹ️ Instagram-এর messageCount যদি preview/cache count হয়, তাহলে এটি lifetime total message count নয়।"
      ];

      if (participants.length) {
        lines.push("", "👤 Participant IDs:");
        for (const id of participants.slice(0, 30)) lines.push("• " + id);
        if (participants.length > 30) lines.push("…and " + (participants.length - 30) + " more");
      }

      return message.reply(lines.join("\n"));
    } catch (error) {
      console.error("[GROUPINFO] Instagram thread lookup failed:", error?.message || error);
      return message.reply("❌ Instagram conversation info load করা যায়নি: " + (error?.message || "Unknown error"));
    }
  }
};

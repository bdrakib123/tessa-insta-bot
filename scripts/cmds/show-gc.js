"use strict";

module.exports = {
  config: {
    name: "show-gc",
    aliases: ["showgc", "showchat", "chatname"],
    version: "2.0.0",
    author: "Hoon / Instagram port",
    countDown: 3,
    role: 0,
    shortDescription: "Show the current Instagram conversation name",
    category: "info",
    guide: "{pn}"
  },

  onStart: async function ({ event, api, message }) {
    const threadID = String(event?.threadID || "");
    if (!threadID) {
      return message.reply("❌ Instagram conversation ID পাওয়া যায়নি।");
    }

    if (typeof api?.getThreadInfo !== "function") {
      return message.reply("❌ এই Instagram adapter-এ conversation metadata API নেই।");
    }

    try {
      const info = await api.getThreadInfo(threadID);
      if (!info) {
        return message.reply("❌ Instagram conversation information পাওয়া যায়নি।");
      }

      const title = info.threadName || info.name || info.title || "Unnamed Instagram conversation";
      const participants = Array.isArray(info.participantIDs)
        ? info.participantIDs.length
        : Array.isArray(info.participants)
          ? info.participants.length
          : null;

      return message.reply(
        "📷 INSTAGRAM CONVERSATION\n\n" +
        "📝 Name: " + title + "\n" +
        "🆔 Thread ID: " + threadID +
        (participants == null ? "" : "\n👥 Participants: " + participants)
      );
    } catch (error) {
      console.error("[SHOW-GC] Instagram conversation lookup failed:", error?.message || error);
      return message.reply("❌ Conversation name load করা যায়নি: " + (error?.message || "Unknown error"));
    }
  }
};

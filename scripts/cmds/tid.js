"use strict";

module.exports = {
  config: {
    name: "tid",
    aliases: ["threadid", "chatid"],
    version: "2.0.0",
    author: "Hoon / Instagram port",
    countDown: 3,
    role: 0,
    shortDescription: "Show the current Instagram conversation ID",
    category: "info",
    guide: "{pn}"
  },

  onStart: async function ({ api, event, message }) {
    const threadID = String(event?.threadID || "").trim();
    if (!threadID) {
      return message.reply("❌ এই Instagram conversation-এর ID পাওয়া যায়নি।");
    }

    let details = "";
    try {
      if (typeof api?.getThreadInfo === "function") {
        const info = await api.getThreadInfo(threadID);
        const title = info?.threadName || info?.name || "";
        const isGroup = info?.isGroup === true;
        const participantCount = Array.isArray(info?.participantIDs)
          ? info.participantIDs.length
          : Array.isArray(info?.participants)
            ? info.participants.length
            : null;
        details =
          (title ? "\n📝 Name: " + title : "") +
          (participantCount != null ? "\n👥 Participants: " + participantCount : "") +
          "\n💬 Type: " + (isGroup ? "Group conversation" : "Direct conversation");
      }
    } catch (error) {
      console.warn("[TID] Instagram thread metadata unavailable:", error?.message || error);
    }

    return message.reply("📷 Instagram Thread ID\n\n🆔 " + threadID + details);
  }
};

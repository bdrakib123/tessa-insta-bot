//logsbot.js
const { getTime } = global.utils;

module.exports = {
  config: {
    name: "logsbot",
    isBot: true,
    version: "1.5",
    author: "NTKhang (fixed by Hoon)",
    category: "events"
  },

  langs: {
    en: {
      title: "====== Bot Logs ======",
      added: "\n✅ Bot added to a new group\n- Added by: %1",
      kicked: "\n❌ Bot was kicked from a group\n- Kicked by: %1",
      footer: "\n- User ID: %1\n- Group: %2\n- Group ID: %3\n- Time: %4"
    }
  },

  onStart: async function ({ usersData, threadsData, event, api, getLang }) {
    try {
      const botID = api.getCurrentUserID();
      const { logMessageType, logMessageData, threadID, author } = event;

      // only care about subscribe/unsubscribe
      if (!["log:subscribe", "log:unsubscribe"].includes(logMessageType)) return;

      let isBotEvent = false;

      if (
        logMessageType === "log:subscribe" &&
        logMessageData?.addedParticipants?.some(p => p.userFbId == botID)
      ) {
        isBotEvent = "added";
      }

      if (
        logMessageType === "log:unsubscribe" &&
        logMessageData?.leftParticipantFbId == botID
      ) {
        isBotEvent = "kicked";
      }

      if (!isBotEvent) return;
      if (author == botID) return;

      const threadInfo = await api.getThreadInfo(threadID);
      const threadName = threadInfo.threadName || "Unknown";
      const authorName = await usersData.getName(author);

      let msg = getLang("title");
      msg += getLang(isBotEvent, authorName);

      const time = getTime("DD/MM/YYYY HH:mm:ss");
      msg += getLang("footer", author, threadName, threadID, time);

      const { ownerBot } = global.GoatBot.config;

      if (!Array.isArray(ownerBot) || ownerBot.length === 0) return;

      for (const ownerID of ownerBot) {
        await api.sendMessage(msg, ownerID);
      }

    } catch (err) {
      console.error("logsbot error:", err);
    }
  }
};

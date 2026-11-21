module.exports = {
  config: {
    name: "autoreact",
    version: "2.0",
    author: "Hoon / Instagram port",
    countDown: 0,
    role: 0,
    shortDescription: "Auto react to messages containing a link",
    category: "events",
    guide: { en: "" }
  },

  onStart: async function () {},

  onChat: async function ({ api, event }) {
    if (!event.body || !event.messageID || !event.threadID) return;

    const linkRegex =
      /(https?:\/\/[^\s]+|www\.[^\s]+|[a-zA-Z0-9-]+\.(com|net|org|xyz|io|me|app|dev|co|info|tv|gg|ly|ai|bd)(\/[^\s]*)?)/i;

    if (!linkRegex.test(event.body)) return;

    try {
      await api.setMessageReaction("⌛", event.messageID, () => {}, event.threadID);
    } catch (error) {
      console.error("[AUTOREACT] Instagram reaction failed:", error?.message || error);
    }
  }
};

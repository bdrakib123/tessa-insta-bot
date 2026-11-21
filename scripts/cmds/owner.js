module.exports = {
  config: {
    name: "owner",
    aliases: ["ownar"],
    version: "2.0",
    author: "Hoon",
    role: 0,
    category: "info",
    guide: { en: "{pn}" }
  },

  onStart: async function ({ api, event }) {
    const ownerIDs = (global.GoatBot?.config?.ownerBot || []).map(String);
    const ownerName = "RAKIB / HOON";
    const ownerID = ownerIDs[0] || "Not configured";

    const msg =
      "╭━━━━━━━━━━━━━━━╮\n" +
      "       👑 OWNER INFO\n" +
      "╰━━━━━━━━━━━━━━━╯\n\n" +
      "👤 Name: " + ownerName + "\n" +
      "🛡️ Role: Bot Owner\n" +
      "🆔 Instagram ID: " + ownerID + "\n\n" +
      "🤖 Platform: Instagram Direct Messages\n" +
      "✨ Powered by TESSA BOT";

    return api.sendMessage(msg, event.threadID, event.messageID);
  }
};

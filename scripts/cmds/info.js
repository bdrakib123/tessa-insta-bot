module.exports = {
  config: {
    name: "info",
    aliases: ["botinfo", "about"],
    version: "2.1",
    author: "Hoon / Instagram port",
    role: 0,
    category: "system",
    guide: { en: "{pn} : show Instagram bot information" }
  },

  onStart: async function ({ api, event, usersData, message }) {
    const startedAt = Date.now();
    const botName = global.GoatBot?.config?.botName || "TESSA INSTAGRAM BOT";
    const prefix = global.GoatBot?.config?.prefix || ".";
    const uptime = process.uptime();
    const h = Math.floor(uptime / 3600);
    const m = Math.floor((uptime % 3600) / 60);
    const s = Math.floor(uptime % 60);

    let totalUsers = 0;
    try {
      if (usersData?.getAll) totalUsers = (await usersData.getAll()).length;
    } catch (error) {
      console.error("[INFO] User count unavailable:", error?.message || error);
    }

    const ping = Date.now() - startedAt;
    const totalCommands = global.GoatBot?.commands?.size || 0;
    const instagramUsername = api?.username ? "@" + api.username : "Connected account";
    const accountID = api?.userID || (typeof api?.getCurrentUserID === "function" ? api.getCurrentUserID() : "Unavailable");

    return message.reply(
      "╭━━━━━━━━━━━━━━━━━━╮\n" +
      "       🤖 TESSA INSTAGRAM BOT\n" +
      "╰━━━━━━━━━━━━━━━━━━╯\n\n" +
      "📷 Account: " + instagramUsername + "\n" +
      "🆔 Account ID: " + accountID + "\n" +
      "🔹 Prefix: " + prefix + "\n" +
      "🔹 Commands: " + totalCommands + "\n" +
      "⚡ Response: " + ping + " ms\n\n" +
      "⏱️ Uptime: " + h + "h " + m + "m " + s + "s\n" +
      "👥 DM users saved: " + totalUsers + "\n\n" +
      "✅ Runtime: Instagram Direct Messages"
    );
  }
};

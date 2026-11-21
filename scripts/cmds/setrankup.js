module.exports = {
  config: {
    name: "setrankup",
    version: "1.3",
    author: "Hoon / Instagram port",
    countDown: 0,
    role: 0,
    description: {
      en: "Configure rank-up notification text for this DM"
    },
    category: "owner",
    guide: {
      en: "{pn} text <message>\n{pn} reset"
    }
  },

  onStart: async function ({ args, message, event, threadsData }) {
    const action = String(args[0] || "").toLowerCase();

    if (action === "text") {
      const body = String(event.body || "");
      const marker = body.toLowerCase().indexOf("text");
      const newContent = marker >= 0 ? body.slice(marker + 4).trim() : args.slice(1).join(" ").trim();

      if (!newContent) {
        return message.reply("⚠️ Rank-up message লিখে দাও।");
      }

      await threadsData.set(event.threadID, newContent, "data.rankup.message");
      return message.reply("✅ Rank-up notification message updated.");
    }

    if (action === "reset") {
      await threadsData.set(event.threadID, {}, "data.rankup");
      return message.reply("✅ Rank-up notification settings reset.");
    }

    return message.reply(
      "ব্যবহার:\n" +
      "setrankup text <message>\n" +
      "setrankup reset\n\n" +
      "Google Drive attachment mode এই Instagram build-এ চালু নেই।"
    );
  }
};

module.exports = {
  config: {
    name: "docs",
    aliases: ["gdc"],
    version: "2.0",
    author: "Hoon",
    role: 4,
    shortDescription: "load command from google docs",
    longDescription: "deploy js code from google docs link (owner only)",
    category: "Bot account",
    guide: {
      en: "Reply a Google Docs link and type: docs <commandName>"
    }
  },

  onStart: async function ({ api, event, args, message }) {
    const axios = require("axios");
    const fs = require("fs");
    const path = require("path");

    const { messageReply, threadID, messageID } = event;
    const name = args[0];

    if (!name || !/^[a-zA-Z0-9_-]+$/.test(name)) {
      return message.reply("❌ Invalid command name.");
    }

    if (!messageReply || !name) {
      return message.reply("❌ Reply to a Google Docs link and use: docs <commandName>");
    }

    const text = messageReply.body;

    if (!text.includes("docs.google.com/document")) {
      return message.reply("❌ This is not a valid Google Docs link.");
    }

    // 📌 Extract document ID
    const match = text.match(/\/d\/([a-zA-Z0-9-_]+)/);
    if (!match) {
      return message.reply("❌ Cannot extract document ID.");
    }

    const docId = match[1];

    // 📥 Export as plain text
    const exportUrl = `https://docs.google.com/document/d/${docId}/export?format=txt`;
    const savePath = path.join(__dirname, `${name}.js`);

    try {
      const res = await axios.get(exportUrl, {
        responseType: "text",
        timeout: 15000
      });

      if (!res.data || res.data.length < 10) {
        return message.reply("❌ Empty or invalid document content.");
      }

      fs.writeFileSync(savePath, res.data, "utf-8");

      return message.reply(`✅ Command "${name}.js" added successfully!\n👉 Use: load ${name}`);

    } catch (err) {
      console.error("DOCS ERROR:", err);

      return message.reply("❌ Failed to fetch Google Docs content.\nMake sure the doc is PUBLIC.");
    }
  }
};

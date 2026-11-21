const { loadOwner } = require("../../hoon/customId/ownerUid");

module.exports = {
  config: {
    name: "loadfile",
    aliases: ["glc"],
    version: "4.0",
    author: "Hoon",
    role: 0,
    shortDescription: "load file anywhere",
    longDescription: "load JS file from Google Docs to root or custom path (owner only)",
    category: "Bot account",
    guide: {
      en: "Reply docs link & type:\nloadfile uid.js\nor\nloadfile hoon/customId/ownBox.js"
    }
  },

  onStart: async function ({ api, event, args, message }) {

    const axios = require("axios");
    const fs = require("fs");
    const path = require("path");

    const { threadID, messageID, messageReply } = event;

    // 🔒 Owner check
    const ownerUID = await loadOwner();
    const isOwner = Array.isArray(ownerUID)
      ? ownerUID.includes(String(event.senderID))
      : String(event.senderID) === String(ownerUID);

    if (!isOwner) {
      return message.reply("❌ You are not allowed.");
    }

    // ❌ Input check
    if (!messageReply || !args[0]) {
      return message.reply("❌ Usage:\nloadfile uid.js\nor\nloadfile hoon/customId/ownBox.js");
    }

    const inputPath = args[0];

    // 🔐 Security check
    if (inputPath.includes("..") || path.isAbsolute(inputPath) || !/^[a-zA-Z0-9_./-]+\.js$/.test(inputPath)) {
      return message.reply("❌ Invalid path!");
    }

    // 📌 Validate file extension
    if (!inputPath.endsWith(".js")) {
      return message.reply("❌ Only .js files allowed!");
    }

    const text = messageReply.body;

    if (!text.includes("docs.google.com/document")) {
      return message.reply("❌ Invalid Google Docs link.");
    }

    // 📌 Extract doc ID
    const match = text.match(/\/d\/([a-zA-Z0-9-_]+)/);
    if (!match) {
      return message.reply("❌ Cannot extract document ID.");
    }

    const docId = match[1];
    const exportUrl = `https://docs.google.com/document/d/${docId}/export?format=txt`;

    try {
      const res = await axios.get(exportUrl, {
        responseType: "text",
        timeout: 15000
      });

      const code = res.data;

      if (!code || code.length < 20) {
        return message.reply("❌ Empty document.");
      }

      // 📁 Root directory (repo root)
      const rootDir = path.resolve(__dirname, "../..");

      // 📌 Final path
      const savePath = path.resolve(rootDir, inputPath);

      if (!savePath.startsWith(rootDir + path.sep)) {
        return message.reply("❌ Invalid file path.");
      }

      // ❌ Prevent nested file confusion
      if (inputPath.split("/").some(p => p.includes(".")) && !inputPath.endsWith(".js")) {
        return message.reply("❌ Invalid file path.");
      }

      // 📂 Ensure folder exists
      const folderDir = path.dirname(savePath);
      if (!fs.existsSync(folderDir)) {
        fs.mkdirSync(folderDir, { recursive: true });
      }

      // ❌ Prevent overwrite
      if (fs.existsSync(savePath)) {
        return message.reply(`⚠️ File already exists:\n${inputPath}\n❌ Skipped (no overwrite).`);
      }

      // 💾 Save file
      fs.writeFileSync(savePath, code, "utf-8");

      return message.reply(`✅ File loaded successfully!\n📂 ${inputPath}`);

    } catch (err) {
      console.error("LOADFILE ERROR:", err);
      return message.reply("❌ Failed to fetch Docs. Make sure it's PUBLIC.");
    }
  }
};

const fs = require("fs");
const path = require("path");

module.exports = {
  config: {
    name: "fileshow",
    version: "3.0",
    author: "Hoon",
    countDown: 5,
    role: 5,
    category: "admin",
    guide: "{pn} <path>\nExample:\nfile uid\nfile hoon/customApi/ownerUid"
  },

  onStart: async function ({ args, api, event, message }) {
    const input = args[0];

    if (!input) {
      return message.reply("❌ | Provide file path.\nExample:\nfile index\nfile hoon/customApi/getAvatarUrl");
    }

    // 🔐 Security check
    if (input.includes("..")) {
      return message.reply("❌ Invalid path!");
    }

    // 📄 Ensure .js extension
    const filePathInput = input.endsWith(".js") ? input : `${input}.js`;

    // 📁 Root directory (repo root)
    const rootDir = path.resolve(__dirname, "../..");

    const fullPath = path.resolve(rootDir, filePathInput);

    if (!fullPath.startsWith(rootDir + path.sep)) {
      return message.reply("❌ Invalid path!");
    }

    // ❌ File exists?
    if (!fs.existsSync(fullPath)) {
      return message.reply(`❌ File not found:\n${filePathInput}`);
    }

    try {
      const fileContent = fs.readFileSync(fullPath, "utf8");

      // ⚠️ বড় file block
      if (fileContent.length > 15000) {
        return message.reply("⚠️ File too large! Use smaller file.");
      }

      return message.reply({
          body: `📄 ${filePathInput}\n\n${fileContent}`
        });

    } catch (err) {
      console.error("FILE READ ERROR:", err);

      return message.reply("❌ Failed to read file.");
    }
  }
};

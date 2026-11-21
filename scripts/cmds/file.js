const fs = require("fs");
const path = require("path");

module.exports = {
  config: {
    name: "file",
    version: "2.0",
    author: "Hoon",
    countDown: 5,
    role: 5,
    category: "admin",
    guide: "{pn} <fileName>"
  },

  onStart: async function ({ args, api, event, message }) {
    const fileName = args[0];

    if (fileName && !/^[a-zA-Z0-9_-]+$/.test(fileName)) {
      return message.reply("❌ Invalid command file name.");
    }

    if (!fileName) {
      return message.reply("❌ | Please provide a file name.");
    }

    const filePath = path.join(__dirname, `${fileName}.js`);

    if (!fs.existsSync(filePath)) {
      return message.reply(`❌ | File not found: ${fileName}.js`);
    }

    try {
      const fileContent = fs.readFileSync(filePath, "utf8");

      // ⚠️ Prevent very large message crash
      if (fileContent.length > 15000) {
        return message.reply("⚠️ File too large! Use smaller file or split it.");
      }

      return message.reply({ body: fileContent });

    } catch (err) {
      console.error("FILE READ ERROR:", err);

      return message.reply("❌ | Failed to read file.");
    }
  }
};

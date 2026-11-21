module.exports = {
  config: {
    name: "adc",
    aliases: ["adc"],
    version: "2.0",
    author: "Hoon",
    countDown: 5,
    role: 4,
    shortDescription: {
      en: "Apply command from Google Drive (.txt)"
    },
    longDescription: {
      en: "Owner only – apply/update command files from Drive"
    },
    category: "Bot account",
    guide: {
      en: "{pn} <commandName> (reply to Drive txt link)"
    }
  },

  onStart: async function ({ event, args, message }) {
    const fs = require("fs");
    const path = require("path");
    const axios = require("axios");

    const { messageReply, type } = event;
    const fileName = args[0];

    if (!fileName) {
      return message.reply("❌ | Usage: reply Drive .txt link and type: adc <commandName>");
    }

    if (type !== "message_reply" || !messageReply?.body) {
      return message.reply("❌ | Please reply to a Google Drive .txt file link.");
    }

    const driveLink = messageReply.body;

    if (!driveLink.includes("drive.google")) {
      return message.reply("❌ | This is not a Google Drive link.");
    }

    // 🔍 Extract file ID
    const idMatch = driveLink.match(/[-\w]{25,}/);
    if (!idMatch) {
      return message.reply("❌ | Invalid Google Drive link.");
    }

    const fileID = idMatch[0];
    const downloadURL = `https://drive.google.com/uc?id=${fileID}&export=download`;
    const savePath = path.join(__dirname, `${fileName}.js`);

    try {
      const res = await axios.get(downloadURL, {
        responseType: "arraybuffer",
        timeout: 15000
      });

      fs.writeFileSync(savePath, res.data);

      return message.reply(`✅ | Applied successfully!\n📄 File: ${fileName}.js\n👉 Now type: load ${fileName}`);

    } catch (err) {
      console.error("ADC error:", err);

      return message.reply(`❌ | Failed to apply ${fileName}.js`);
    }
  }
};

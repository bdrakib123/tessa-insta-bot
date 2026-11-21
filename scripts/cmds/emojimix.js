const axios = require("axios");
const emojiMixer = require("emoji-mixer");

module.exports = {
  config: {
    name: "emojimix",
    aliases: ["mix", "em"],
    version: "2.0",
    author: "Hoon",
    countDown: 5,
    role: 0,
    description: {
      en: "Mix two emojis and send the result",
      bn: "দুটি emoji mix করে result পাঠায়"
    },
    category: "fun",
    guide: {
      en: "{pn} 🙂 😘",
      bn: "{pn} 🙂 😘"
    }
  },

  onStart: async function ({ api, event, args, message }) {
    const emoji1 = args[0];
    const emoji2 = args[1];

    if (!emoji1 || !emoji2) {
      return message.reply("❌ দুটি emoji দিন\n\nউদাহরণ:\n/em 🙂 😘");
    }

    try {
      await message.reaction("⏳", event.messageID);

      // Get Emoji Kitchen image URL
      const imageUrl = emojiMixer(emoji1, emoji2);

      if (!imageUrl) {
        await message.reaction("❌", event.messageID);

        return message.reply(`😢 ${emoji1} + ${emoji2} mix করা সম্ভব নয়।`);
      }

      // Download image as stream
      const response = await axios.get(imageUrl, {
        responseType: "stream",
        timeout: 15000,
        headers: {
          "User-Agent": "Mozilla/5.0"
        }
      });

      await message.reaction("✨", event.messageID);

      return message.reply({
          body: `✨ ${emoji1} + ${emoji2}`,
          attachment: response.data
        });

    } catch (error) {
      console.error("[EmojiMix]", error);

      await message.reaction("❌", event.messageID);

      return message.reply("❌ Emoji mix করতে গিয়ে সমস্যা হয়েছে। আবার চেষ্টা করুন।");
    }
  }
};
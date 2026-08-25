const axios = require("axios");
const emojiMixer = require("emoji-mixer");

module.exports = {
  config: {
    name: "emojimix",
    aliases: ["mix", "em"],
    version: "2.0",
    author: "Rakib",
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

  onStart: async function ({ api, event, args }) {
    const emoji1 = args[0];
    const emoji2 = args[1];

    if (!emoji1 || !emoji2) {
      return api.sendMessage(
        "❌ দুটি emoji দিন\n\nউদাহরণ:\n/em 🙂 😘",
        event.threadID,
        event.messageID
      );
    }

    try {
      api.setMessageReaction(
        "⏳",
        event.messageID,
        event.threadID,
        () => {},
        true
      );

      // Get Emoji Kitchen image URL
      const imageUrl = emojiMixer(emoji1, emoji2);

      if (!imageUrl) {
        api.setMessageReaction(
          "❌",
          event.messageID,
          event.threadID,
          () => {},
          true
        );

        return api.sendMessage(
          `😢 ${emoji1} + ${emoji2} mix করা সম্ভব নয়।`,
          event.threadID,
          event.messageID
        );
      }

      // Download image as stream
      const response = await axios.get(imageUrl, {
        responseType: "stream",
        timeout: 15000,
        headers: {
          "User-Agent": "Mozilla/5.0"
        }
      });

      api.setMessageReaction(
        "✨",
        event.messageID,
        event.threadID,
        () => {},
        true
      );

      return api.sendMessage(
        {
          body: `✨ ${emoji1} + ${emoji2}`,
          attachment: response.data
        },
        event.threadID,
        event.messageID
      );

    } catch (error) {
      console.error("[EmojiMix]", error);

      api.setMessageReaction(
        "❌",
        event.messageID,
        event.threadID,
        () => {},
        true
      );

      return api.sendMessage(
        "❌ Emoji mix করতে গিয়ে সমস্যা হয়েছে। আবার চেষ্টা করুন।",
        event.threadID,
        event.messageID
      );
    }
  }
};
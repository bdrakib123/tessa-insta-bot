const axios = require("axios");
const { Readable } = require("stream");
const { resolveTarget } = require("../../bot/utils/igTarget");

module.exports = {
  config: {
    name: "pp",
    role: 0,
    aliases: ["dp", "profilepic", "avatar"],
    version: "3.0",
    author: "Hoon / Instagram port",
    category: "utility",
    guide: "{pn} [@username / Instagram profile link] or reply to a DM"
  },

  onStart: async function ({ api, event, args, message }) {
    try {
      const target = await resolveTarget({ api, event, args });
      if (!target) return message.reply("❌ Instagram user পাওয়া যায়নি।");

      let picture = null;
      if (typeof api.getProfilePictureV2 === "function") {
        picture = await api.getProfilePictureV2(target, { size: 640 });
      } else if (typeof api.getProfilePicture === "function") {
        picture = await api.getProfilePicture(target, { size: 640 });
      }

      const imageUrl = typeof picture === "string"
        ? picture
        : picture?.hd || picture?.url || picture?.thumb;

      if (!imageUrl) {
        return message.reply("❌ এই Instagram account-এর profile picture পাওয়া যায়নি।");
      }

      const response = await axios.get(imageUrl, {
        responseType: "arraybuffer",
        timeout: 20000,
        maxContentLength: 12 * 1024 * 1024
      });
      const stream = Readable.from(Buffer.from(response.data));
      const username = picture?.username || (String(target).startsWith("@") ? String(target) : String(target));

      return message.reply({
        body: "🖼️ Instagram Profile Picture\n👤 " + username,
        attachment: stream
      });
    } catch (error) {
      console.error("[PP] Instagram picture error:", error?.message || error);
      return message.reply("❌ Profile picture আনতে সমস্যা হয়েছে।");
    }
  }
};

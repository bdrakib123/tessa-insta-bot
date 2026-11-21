const axios = require("axios");
const fs = require("fs");
const path = require("path");
const { pipeline } = require("stream/promises");

const mahmud = async () => {
  const response = await axios.get(
    "https://raw.githubusercontent.com/mahmudx7/HINATA/main/baseApiUrl.json",
    { timeout: 20000 }
  );
  const base = String(response.data?.mahmud || "").replace(/\/+$/, "");
  if (!base) throw new Error("Meme video API URL unavailable");
  return base;
};

module.exports = {
  config: {
    name: "memevideo",
    aliases: ["memevid"],
    version: "1.8",
    role: 0,
    author: "Hoon",
    category: "fun",
    guide: "{pn} to get a random meme video."
  },

  onStart: async function ({ message, event }) {
    let filePath = null;
    try {
      const apiUrl = await mahmud();
      const response = await axios.get(
        `${apiUrl}/api/album/videos/meme?userID=${encodeURIComponent(event.senderID)}`,
        { timeout: 30000 }
      );
      const videos = response.data?.videos;
      if (!response.data?.success || !Array.isArray(videos) || !videos.length) {
        return message.reply("❌ | No videos found.");
      }

      const url = videos[Math.floor(Math.random() * videos.length)];
      filePath = path.join(__dirname, `meme_video_${Date.now()}.mp4`);
      const video = await axios.get(url, {
        responseType: "stream",
        timeout: 120000,
        headers: { "User-Agent": "Mozilla/5.0" }
      });
      await pipeline(video.data, fs.createWriteStream(filePath));

      return await message.reply(
        {
          body: "Here's your meme video 🐸",
          attachment: fs.createReadStream(filePath)
        },
        () => {
          if (filePath && fs.existsSync(filePath)) fs.unlinkSync(filePath);
        }
      );
    } catch (error) {
      console.error("[MEMEVID] Error:", error);
      if (filePath && fs.existsSync(filePath)) {
        try { fs.unlinkSync(filePath); } catch {}
      }
      return message.reply(`❌ Meme video আনতে সমস্যা হয়েছে: ${error.message}`);
    }
  }
};

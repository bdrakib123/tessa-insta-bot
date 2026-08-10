const axios = require("axios");
const fs = require("fs");
const path = require("path");

const CONFIG_URL =
  "https://raw.githubusercontent.com/bdrakib6t9/HOON/main/apiUrl.json";

async function getApiUrl(key) {
  const { data } = await axios.get(CONFIG_URL, {
    timeout: 30000
  });

  if (!data || !data[key]) {
    throw new Error(`API URL not found for key: ${key}`);
  }

  return String(data[key]).replace(/\/+$/, "");
}

module.exports = {
  config: {
    name: "sing",
    aliases: [],
    version: "1.2",
    author: "Rakib",
    countDown: 5,
    role: 0,
    shortDescription: "Play SoundCloud music",
    longDescription: "Search and play music from SoundCloud",
    category: "music",
    guide: {
      en: "{pn} <song name>"
    }
  },

  onStart: async function ({ api, message, event, args }) {
    const cacheDir = path.join(__dirname, "cache");

    let searchingMsg = null;
    let filePath = null;

    try {
      const query = args.join(" ").trim();

      if (!query) {
        return message.reply(
          "🎵 | Please enter a song name."
        );
      }

      // Create cache folder
      if (!fs.existsSync(cacheDir)) {
        fs.mkdirSync(cacheDir, {
          recursive: true
        });
      }

      // Searching message
      searchingMsg = await message.reply(
        `🔍 | Searching "${query}"...\n⏳ Please wait...`
      );

      // Get API URL
      const BASE_URL = await getApiUrl("sing");

      // Search SoundCloud
      const apiRes = await axios.get(
        `${BASE_URL}/soundcloud/audio`,
        {
          params: {
            q: query
          },
          timeout: 60000
        }
      );

      const data = apiRes.data;

      if (
        !data ||
        !data.status ||
        !data.result
      ) {
        try {
          await api.unsendMessage(
            searchingMsg.messageID,
            event.threadID
          );
        } catch (error) {
          console.log(
            "Failed to unsend searching message:",
            error.message
          );
        }

        return message.reply(
          "❌ | Song not found."
        );
      }

      const song = data.result;

      if (!song.audio) {
        try {
          await api.unsendMessage(
            searchingMsg.messageID,
            event.threadID
          );
        } catch {}

        return message.reply(
          "❌ | Audio URL not found."
        );
      }

      // Generate file path
      filePath = path.join(
        cacheDir,
        `song_${Date.now()}_${event.senderID}.mp3`
      );

      // Download audio
      const audioResponse = await axios({
        url: song.audio,
        method: "GET",
        responseType: "stream",
        timeout: 120000,
        maxContentLength: Infinity,
        maxBodyLength: Infinity,
        headers: {
          "User-Agent": "Mozilla/5.0"
        }
      });

      const writer =
        fs.createWriteStream(filePath);

      audioResponse.data.pipe(writer);

      await new Promise((resolve, reject) => {
        writer.on("finish", resolve);
        writer.on("error", reject);

        audioResponse.data.on(
          "error",
          reject
        );
      });

      // Remove searching message
      try {
        await api.unsendMessage(
          searchingMsg.messageID,
          event.threadID
        );
      } catch (error) {
        console.log(
          "Failed to unsend searching message:",
          error.message
        );
      }

      // Send audio
      await message.reply({
        body:
`𖤍 𝗧𝗘𝗦𝗦𝗔 𝗕𝗢𝗧 𖤍

🎵 Title: ${song.title || "Unknown"}
👤 Artist: ${song.artist || "Unknown"}
⏱ Duration: ${song.duration || 0}s

━━━━━━━━━━━━━━━━━━
🎧 SoundCloud Music
━━━━━━━━━━━━━━━━━━
modified:hoon`,

        attachment:
          fs.createReadStream(filePath)
      });

      // Delete downloaded file
      setTimeout(() => {
        try {
          if (
            filePath &&
            fs.existsSync(filePath)
          ) {
            fs.unlinkSync(filePath);
          }
        } catch (error) {
          console.log(
            "Failed to delete audio:",
            error.message
          );
        }
      }, 10000);

    } catch (err) {
      console.error(
        "SING CMD ERROR:",
        err
      );

      // Remove searching message if exists
      if (searchingMsg?.messageID) {
        try {
          await api.unsendMessage(
            searchingMsg.messageID,
            event.threadID
          );
        } catch {}
      }

      // Delete incomplete file
      if (filePath) {
        try {
          if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
          }
        } catch {}
      }

      return message.reply(
`❌ | Failed to fetch song.

${err.message}`
      );
    }
  }
};
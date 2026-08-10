const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");

module.exports = {
  config: {
    name: "tiktok",
    aliases: ["tik"],
    version: "1.1",
    author: "Rakib Hasan",
    countDown: 5,
    role: 0,
    shortDescription: "TikTok Search",
    longDescription: "Search TikTok videos with thumbnails and download by reply",
    category: "media",
    guide: "{pn} <query>"
  },

  onStart: async function ({ message, args, event, api, commandName }) {
    try {
      const query = args.join(" ").trim();

      if (!query) {
        return message.reply("⚠️ | Please enter a search query.");
      }

      // RAW JSON API URL
      const rawApi =
        "https://raw.githubusercontent.com/bdrakib6t9/HOON/main/apiUrl.json";

      // Fetch API URLs
      const apiData = await axios.get(rawApi, {
        timeout: 30000
      });

      const baseUrl = apiData.data?.tik;

      if (!baseUrl) {
        return message.reply("❌ | TikTok API URL not found.");
      }

      const wait = await message.reply(
`🔍 Searching TikTok...
📝 Query: ${query}
⏳ Please wait...`
      );

      const apiUrl =
        `${baseUrl}/api/tiktok/search?q=${encodeURIComponent(query)}&apikey=rakib69`;

      const res = await axios.get(apiUrl, {
        timeout: 60000
      });

      if (
        !res.data ||
        !res.data.status ||
        !Array.isArray(res.data.data) ||
        res.data.data.length === 0
      ) {
        try {
          await api.unsendMessage(wait.messageID, event.threadID);
        } catch {}

        return message.reply("❌ | No results found.");
      }

      const results = res.data.data
        .filter(item => item && item.no_watermark)
        .slice(0, 10);

      if (results.length === 0) {
        try {
          await api.unsendMessage(wait.messageID, event.threadID);
        } catch {}

        return message.reply("❌ | No downloadable results found.");
      }

      const cacheFolder = path.join(__dirname, "cache");

      await fs.ensureDir(cacheFolder);

      let msg = `╭──『 TIKTOK SEARCH 』──╮\n`;
      msg += `🔎 Query: ${query}\n`;
      msg += `📦 Results: ${results.length}\n`;
      msg += `╰────────────────────╯\n\n`;

      const attachments = [];
      const thumbnailPaths = [];

      for (let i = 0; i < results.length; i++) {
        const item = results[i];

        const author =
          item.author ||
          item.authorName ||
          item.username ||
          "Unknown";

        const title =
          item.title ||
          item.desc ||
          "No title";

        msg += `〔 ${i + 1} 〕 ${author}\n`;
        msg += `🎬 ${title.slice(0, 80)}${title.length > 80 ? "..." : ""}\n\n`;

        if (item.thumbnail) {
          try {
            const thumbPath = path.join(
              cacheFolder,
              `thumb_${Date.now()}_${i}.jpg`
            );

            const thumbRes = await axios({
              url: item.thumbnail,
              method: "GET",
              responseType: "arraybuffer",
              headers: {
                "User-Agent": "Mozilla/5.0"
              },
              timeout: 30000
            });

            await fs.writeFile(
              thumbPath,
              Buffer.from(thumbRes.data)
            );

            attachments.push(fs.createReadStream(thumbPath));
            thumbnailPaths.push(thumbPath);

          } catch (error) {
            console.log(`Thumbnail ${i + 1} failed: ${error.message}`);
          }
        }
      }

      msg += `💬 Reply with a number (1-${results.length}) to download video.`;

      // Remove searching message
      try {
        await api.unsendMessage(
          wait.messageID,
          event.threadID
        );
      } catch (error) {
        console.log(
          "Failed to unsend search message:",
          error.message
        );
      }

      const sent = await message.reply({
        body: msg,
        attachment: attachments
      });

      // Remove thumbnail files after sending
      setTimeout(async () => {
        for (const file of thumbnailPaths) {
          try {
            if (await fs.pathExists(file)) {
              await fs.remove(file);
            }
          } catch {}
        }
      }, 30000);

      // Save reply information
      global.GoatBot.onReply.set(sent.messageID, {
        commandName,
        author: event.senderID,
        results,
        messageID: sent.messageID,
        threadID: event.threadID,
        rawApi
      });

    } catch (err) {
      console.error("TikTok Search Error:", err);

      return message.reply(
`❌ | Search failed.

${err.message}`
      );
    }
  },

  onReply: async function ({ message, Reply, event, api }) {
    try {
      // Only original user can select
      if (String(event.senderID) !== String(Reply.author)) {
        return;
      }

      const num = parseInt(String(event.body).trim(), 10);

      if (
        Number.isNaN(num) ||
        num < 1 ||
        num > Reply.results.length
      ) {
        return message.reply(
          `⚠️ | Invalid number.\n\nPlease reply with 1-${Reply.results.length}.`
        );
      }

      const video = Reply.results[num - 1];

      if (!video || !video.no_watermark) {
        return message.reply(
          "❌ | Video download link not found."
        );
      }

      // Remove search result message
      try {
        await api.unsendMessage(
          Reply.messageID,
          event.threadID
        );
      } catch (error) {
        console.log(
          "Failed to unsend TikTok result:",
          error.message
        );
      }

      const downloading = await message.reply(
`⏳ Downloading video ${num}...
📥 Please wait...`
      );

      const cacheFolder = path.join(__dirname, "cache");

      await fs.ensureDir(cacheFolder);

      const filePath = path.join(
        cacheFolder,
        `tik_${Date.now()}_${event.senderID}.mp4`
      );

      try {
        const response = await axios({
          method: "GET",
          url: video.no_watermark,
          responseType: "stream",
          headers: {
            "User-Agent": "Mozilla/5.0",
            "Referer": "https://www.tiktok.com/"
          },
          timeout: 300000,
          maxContentLength: Infinity,
          maxBodyLength: Infinity
        });

        const writer = fs.createWriteStream(filePath);

        response.data.pipe(writer);

        await new Promise((resolve, reject) => {
          writer.on("finish", resolve);
          writer.on("error", reject);

          response.data.on("error", reject);
        });

      } catch (downloadError) {
        try {
          if (await fs.pathExists(filePath)) {
            await fs.remove(filePath);
          }
        } catch {}

        try {
          await api.unsendMessage(
            downloading.messageID,
            event.threadID
          );
        } catch {}

        return message.reply(
`❌ | Download failed.

${downloadError.message}`
        );
      }

      // Remove downloading message
      try {
        await api.unsendMessage(
          downloading.messageID,
          event.threadID
        );
      } catch {}

      // Send video
      const sentVideo = await message.reply({
        body:
`🚀 𝗧𝗘𝗦𝗦𝗔 𝗕𝗢𝗧 🤖
🎬 𝗧𝗶𝗸𝗧𝗼𝗸 𝗩𝗶𝗱𝗲𝗼 𝗗𝗲𝗹𝗶𝘃𝗲𝗿𝗲𝗱
💎 𝗤𝘂𝗮𝗹𝗶𝘁𝘆 𝗖𝗼𝗻𝘁𝗲𝗻𝘁
━━━━━━━━━━━━━━
👤 Author: ${video.author || "Unknown"}
📝 ${video.title || "TikTok Video"}
━━━━━━━━━━━━━━
modified:hoon`,
        attachment: fs.createReadStream(filePath)
      });

      // Delete downloaded file
      setTimeout(async () => {
        try {
          if (await fs.pathExists(filePath)) {
            await fs.remove(filePath);
          }
        } catch (error) {
          console.log(
            "Failed to delete TikTok file:",
            error.message
          );
        }
      }, 10000);

      return sentVideo;

    } catch (err) {
      console.error("TikTok Download Error:", err);

      return message.reply(
`❌ | Download failed.

${err.message}`
      );
    }
  }
};
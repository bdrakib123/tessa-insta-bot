const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");

module.exports = {
  config: {
    name: "aniedit",
    version: "2.0",
    author: "Rakib",
    role: 0,
    countDown: 5,

    shortDescription: "Get Advanced Anime Edit Video",

    longDescription:
      "Search TikTok for anime edits and send a random video.",

    category: "media",

    guide: {
      en: "{pn} <anime edit keywords>"
    }
  },

  onStart: async function ({ api, event, args }) {

    const query = args.join(" ").trim();

    if (!query) {
      return api.sendMessage(
        "❌ Please provide anime edit keywords.\n\nExample:\naniedit naruto baryon mode",
        event.threadID
      );
    }

    const searchQuery = `${query} anime edit 4k`;

    let loadingMsg;

    try {

      // ==========================================
      // RAW GITHUB API CONFIG
      // ==========================================

      const rawJson =
        "https://raw.githubusercontent.com/bdrakib6t9/HOON/main/apiUrl.json";

      const apiData = await axios.get(rawJson, {
        timeout: 30000
      });

      const tikBase = String(
        apiData.data?.tik || ""
      )
        .trim()
        .replace(/\/+$/, "");

      if (!tikBase) {
        return api.sendMessage(
          "❌ TikTok API URL not found!",
          event.threadID
        );
      }

      // ==========================================
      // LOADING
      // ==========================================

      loadingMsg = await api.sendMessage(
`🔍 Searching Anime Edit...

🎌 ${query}
🔎 Search: ${searchQuery}
⏳ Please wait...`,
        event.threadID
      );

      // ==========================================
      // NEW TIKTOK SEARCH API
      //
      // POST /search
      // ==========================================

      const searchResponse = await axios.post(
        `${tikBase}/search`,
        {
          type: "keyword",
          query: searchQuery,
          limit: 10,
          cursor: 0,
          fan_out: 1
        },
        {
          timeout: 120000,

          headers: {
            "Content-Type": "application/json"
          }
        }
      );

      const searchData =
        searchResponse.data;

      const list = Array.isArray(
        searchData?.results
      )
        ? searchData.results
        : [];

      if (!list.length) {

        try {
          await api.editMessage(
            "❌ No anime edits found!",
            loadingMsg.messageID
          );
        } catch {
          await api.sendMessage(
            "❌ No anime edits found!",
            event.threadID
          );
        }

        return;
      }

      // ==========================================
      // RANDOM VIDEO
      // ==========================================

      const usableList = list.filter(
        item =>
          item &&
          item.id &&
          (
            item.author_username ||
            item.author_unique_id
          )
      );

      if (!usableList.length) {

        return api.editMessage(
          "❌ No usable anime edit results found!",
          loadingMsg.messageID
        );
      }

      const randomVideo =
        usableList[
          Math.floor(
            Math.random() *
            usableList.length
          )
        ];

      const author =
        randomVideo.author_username ||
        randomVideo.author_unique_id ||
        "Unknown";

      const title =
        randomVideo.description ||
        "Anime Edit";

      const videoId =
        randomVideo.id;

      // ==========================================
      // PROCESSING
      // ==========================================

      await api.editMessage(
`⚙️ Processing video...

🎌 ${query}
👤 ${author}
🆔 ${videoId}`,
        loadingMsg.messageID
      );

      // ==========================================
      // CACHE
      // ==========================================

      const cacheDir =
        path.join(
          __dirname,
          "cache"
        );

      await fs.ensureDir(cacheDir);

      const filePath =
        path.join(
          cacheDir,
          `anime_${Date.now()}_${event.senderID}.mp4`
        );

      // ==========================================
      // BUILD TIKTOK URL
      // ==========================================

      const tiktokUrl =
        `https://www.tiktok.com/@${encodeURIComponent(
          author
        )}/video/${videoId}`;

      // ==========================================
      // DOWNLOAD FROM NEW API
      //
      // GET /download?url=...
      //
      // API internally uses yt-dlp
      // ==========================================

      const videoResponse =
        await axios.get(
          `${tikBase}/download`,
          {
            params: {
              url: tiktokUrl
            },

            responseType:
              "arraybuffer",

            timeout: 300000,

            maxContentLength:
              Infinity,

            maxBodyLength:
              Infinity
          }
        );

      if (
        !videoResponse.data ||
        !videoResponse.data.length
      ) {
        throw new Error(
          "Empty video response from TikTok API."
        );
      }

      // ==========================================
      // SAVE VIDEO
      // ==========================================

      await fs.writeFile(
        filePath,
        Buffer.from(
          videoResponse.data
        )
      );

      const stat =
        await fs.stat(filePath);

      if (!stat.size) {
        throw new Error(
          "Downloaded video file is empty."
        );
      }

      // ==========================================
      // REMOVE LOADING
      // ==========================================

      try {
        await api.unsendMessage(
          loadingMsg.messageID
        );
      } catch {

        try {
          await api.editMessage(
            "✅ Anime edit downloaded!",
            loadingMsg.messageID
          );
        } catch {}
      }

      // ==========================================
      // SEND VIDEO
      // ==========================================

      await api.sendMessage(
        {
          body:
`🎬 𝗔𝗻𝗶𝗺𝗲 𝗘𝗱𝗶𝘁 𝗥𝗲𝗮𝗱𝘆!

🎌 Query: ${query}
👤 Author: ${author}
👁 Views: ${formatNumber(
  randomVideo.view_count
)}
❤️ Likes: ${formatNumber(
  randomVideo.like_count
)}

━━━━━━━━━━━━━━
🚀 𝗧𝗘𝗦𝗦𝗔 𝗕𝗢𝗧 🤖
💎 𝗤𝘂𝗮𝗹𝗶𝘁𝘆 𝗖𝗼𝗻𝘁𝗲𝗻𝘁
━━━━━━━━━━━━━━
modified:hoon`,

          attachment:
            fs.createReadStream(
              filePath
            )
        },

        event.threadID,

        async () => {

          try {
            if (
              await fs.pathExists(
                filePath
              )
            ) {
              await fs.remove(
                filePath
              );
            }
          } catch (error) {
            console.log(
              "Failed to remove anime video:",
              error.message
            );
          }
        }
      );

    } catch (error) {

      console.error(
        "Anime Edit Error:",
        error
      );

      if (loadingMsg) {
        try {
          await api.editMessage(
            `❌ Anime edit failed!\n\n${
              error.response?.data?.detail ||
              error.response?.data?.message ||
              error.message
            }`,
            loadingMsg.messageID
          );

          return;
        } catch {}
      }

      return api.sendMessage(
`❌ Anime edit failed!

${
  error.response?.data?.detail ||
  error.response?.data?.message ||
  error.message
}`,
        event.threadID
      );
    }
  }
};


/*
 * ============================================
 * NUMBER FORMATTER
 * ============================================
 */

function formatNumber(number) {

  number = Number(number || 0);

  if (number >= 1000000000) {
    return (
      (number / 1000000000)
        .toFixed(1)
        .replace(".0", "") +
      "B"
    );
  }

  if (number >= 1000000) {
    return (
      (number / 1000000)
        .toFixed(1)
        .replace(".0", "") +
      "M"
    );
  }

  if (number >= 1000) {
    return (
      (number / 1000)
        .toFixed(1)
        .replace(".0", "") +
      "K"
    );
  }

  return String(number);
}

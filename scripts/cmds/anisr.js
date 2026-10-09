const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");

module.exports = {
  config: {
    name: "anisr",
    version: "2.0",
    author: "Rakib",
    role: 0,
    countDown: 5,

    shortDescription: "Get Anime Character TikTok Video",

    longDescription:
      "Search TikTok for anime character videos and send a random result.",

    category: "media",

    guide: {
      en: "{pn} <anime character name>"
    }
  },

  onStart: async function ({
    api,
    event,
    args
  }) {

    const query =
      args.join(" ").trim();

    if (!query) {
      return api.sendMessage(
        "❌ Please provide an anime character name.\n\nExample:\nanisr naruto",
        event.threadID
      );
    }

    let loadingMsg;

    try {

      // ==========================================
      // RAW GITHUB API CONFIG
      // ==========================================

      const rawJson =
        "https://raw.githubusercontent.com/bdrakib6t9/HOON/main/apiUrl.json";

      const apiData =
        await axios.get(rawJson, {
          timeout: 30000
        });

      const tikBase =
        String(
          apiData.data?.tik || ""
        )
          .trim()
          .replace(/\/+$/, "");

      if (!tikBase) {
        return api.sendMessage(
          "❌ TikTok API URL not found in apiUrl.json!",
          event.threadID
        );
      }

      // ==========================================
      // LOADING
      // ==========================================

      loadingMsg =
        await api.sendMessage(
`🔍 Searching TikTok...

🎌 Character: ${query}
⏳ Please wait...`,
          event.threadID
        );

      // ==========================================
      // SEARCH QUERY
      // ==========================================

      const searchQuery =
        `${query} anime edit`;

      // ==========================================
      // NEW SEARCH API
      //
      // POST /search
      // ==========================================

      const searchResponse =
        await axios.post(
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
              "Content-Type":
                "application/json"
            }
          }
        );

      const searchData =
        searchResponse.data;

      const list =
        Array.isArray(
          searchData?.results
        )
          ? searchData.results
          : [];

      if (!list.length) {

        await editMessage(
          api,
          "❌ No anime videos found!",
          loadingMsg.messageID
        );

        return;
      }

      // ==========================================
      // FILTER USABLE RESULTS
      // ==========================================

      const usableList =
        list.filter(
          item =>
            item &&
            item.id
        );

      if (!usableList.length) {

        await editMessage(
          api,
          "❌ No usable anime videos found!",
          loadingMsg.messageID
        );

        return;
      }

      // ==========================================
      // RANDOM VIDEO
      // ==========================================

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
        "Anime Video";

      const videoId =
        String(randomVideo.id);

      // ==========================================
      // PROCESSING
      // ==========================================

      await editMessage(
        api,
`⚙️ Processing video...

🎌 Character: ${query}
👤 Author: ${author}`,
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

      await fs.ensureDir(
        cacheDir
      );

      const filePath =
        path.join(
          cacheDir,
          `anisr_${Date.now()}_${event.senderID}.mp4`
        );

      // ==========================================
      // TIKTOK URL
      // ==========================================

      const tiktokUrl =
        `https://www.tiktok.com/@${encodeURIComponent(
          author
        )}/video/${videoId}`;

      // ==========================================
      // DOWNLOAD API
      //
      // GET /download?url=...
      //
      // Server-side yt-dlp handles
      // the actual TikTok download.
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
          "Empty video response from API."
        );
      }

      // ==========================================
      // SAVE MP4
      // ==========================================

      await fs.writeFile(
        filePath,
        Buffer.from(
          videoResponse.data
        )
      );

      const stat =
        await fs.stat(
          filePath
        );

      if (!stat.size) {
        throw new Error(
          "Downloaded video is empty."
        );
      }

      // ==========================================
      // REMOVE LOADING MESSAGE
      // ==========================================

      try {
        await api.unsendMessage(
          loadingMsg.messageID
        );
      } catch {

        try {
          await api.editMessage(
            "✅ Video downloaded!",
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
`🎬 𝗔𝗻𝗶𝗺𝗲 𝗩𝗶𝗱𝗲𝗼 𝗥𝗲𝗮𝗱𝘆!

🎌 Character: ${query}
👤 Author: ${author}
📝 ${title}

👁 Views: ${formatNumber(
  randomVideo.view_count
)}
❤️ Likes: ${formatNumber(
  randomVideo.like_count
)}

━━━━━━━━━━━━━━
🚀 𝗧𝗘𝗦𝗦𝗔 𝗕𝗢𝗧 🤖
💎 𝗔𝗻𝗶𝗺𝗲 𝗖𝗼𝗻𝘁𝗲𝗻𝘁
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
              "Failed to remove anisr video:",
              error.message
            );
          }
        }
      );

    } catch (error) {

      console.error(
        "Anime SR Error:",
        error
      );

      if (loadingMsg) {

        const errorMessage =
          error.response?.data?.detail ||
          error.response?.data?.message ||
          error.message ||
          "Unknown error";

        try {

          await api.editMessage(
`❌ Anime video failed!

${errorMessage}`,
            loadingMsg.messageID
          );

          return;

        } catch {}
      }

      return api.sendMessage(
`❌ Anime video failed!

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
 * HELPERS
 * ============================================
 */

async function editMessage(
  api,
  text,
  messageID
) {
  try {

    await api.editMessage(
      text,
      messageID
    );

  } catch (error) {

    console.log(
      "Failed to edit message:",
      error.message
    );
  }
}


function formatNumber(number) {

  number =
    Number(number || 0);

  if (
    number >= 1000000000
  ) {
    return (
      (number / 1000000000)
        .toFixed(1)
        .replace(".0", "") +
      "B"
    );
  }

  if (
    number >= 1000000
  ) {
    return (
      (number / 1000000)
        .toFixed(1)
        .replace(".0", "") +
      "M"
    );
  }

  if (
    number >= 1000
  ) {
    return (
      (number / 1000)
        .toFixed(1)
        .replace(".0", "") +
      "K"
    );
  }

  return String(number);
}

const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");

module.exports = {
  config: {
    name: "tiktok",
    aliases: ["tik"],
    version: "2.0",
    author: "Rakib Hasan",
    countDown: 5,
    role: 0,

    shortDescription: "TikTok Search",

    longDescription:
      "Search TikTok videos using Rakib TikTok API and download selected videos by reply.",

    category: "media",

    guide: "{pn} <query>"
  },

  onStart: async function ({
    message,
    args,
    event,
    commandName
  }) {
    let wait;

    try {
      const query = args.join(" ").trim();

      if (!query) {
        return message.reply(
          "⚠️ | Please enter a TikTok search query."
        );
      }

      /*
       * ==========================================
       * RAW GITHUB API CONFIG
       * ==========================================
       */

      const rawApi =
        "https://raw.githubusercontent.com/bdrakib6t9/HOON/main/apiUrl.json";

      const apiConfig = await axios.get(rawApi, {
        timeout: 30000
      });

      const baseUrl = String(apiConfig.data?.tik || "")
        .trim()
        .replace(/\/+$/, "");

      if (!baseUrl) {
        return message.reply(
          "❌ | TikTok API URL not found in apiUrl.json."
        );
      }

      /*
       * ==========================================
       * SEARCH
       * POST /search
       * ==========================================
       */

      wait = await message.reply(
`🔍 Searching TikTok...

📝 Query: ${query}
⏳ Please wait...`
      );

      const searchResponse = await axios.post(
        `${baseUrl}/search`,
        {
          type: "keyword",
          query,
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

      const data = searchResponse.data;

      if (
        !data ||
        !Array.isArray(data.results) ||
        data.results.length === 0
      ) {
        try {
          await message.unsend(
            wait.messageID,
            event.threadID
          );
        } catch {}

        return message.reply(
          "❌ | No TikTok results found."
        );
      }

      /*
       * ==========================================
       * NORMALIZE RESULTS
       * ==========================================
       */

      const results = data.results
        .filter(item => item && item.id)
        .slice(0, 10)
        .map(item => ({
          id: item.id,

          title:
            item.description ||
            "TikTok Video",

          author:
            item.author_username ||
            item.author_unique_id ||
            "Unknown",

          authorName:
            item.author_username ||
            item.author_unique_id ||
            "Unknown",

          thumbnail:
            item.cover ||
            item.cover_url ||
            item.thumbnail ||
            null,

          region:
            item.region_code ||
            "Unknown",

          views:
            Number(item.view_count || 0),

          likes:
            Number(item.like_count || 0),

          comments:
            Number(item.comment_count || 0),

          shares:
            Number(item.share_count || 0)
        }));

      if (results.length === 0) {
        try {
          await message.unsend(
            wait.messageID,
            event.threadID
          );
        } catch {}

        return message.reply(
          "❌ | No usable TikTok results found."
        );
      }

      /*
       * ==========================================
       * CACHE
       * ==========================================
       */

      const cacheFolder = path.join(
        __dirname,
        "cache"
      );

      await fs.ensureDir(cacheFolder);

      /*
       * ==========================================
       * BUILD RESULT MESSAGE
       * ==========================================
       */

      let msg =
        `╭──『 TIKTOK SEARCH 』──╮\n`;

      msg +=
        `🔎 Query: ${query}\n`;

      msg +=
        `📦 Results: ${results.length}\n`;

      msg +=
        `⚡ API: Rakib TikTok API\n`;

      msg +=
        `╰────────────────────╯\n\n`;

      const attachments = [];
      const thumbnailPaths = [];

      for (let i = 0; i < results.length; i++) {
        const item = results[i];

        const title = String(
          item.title || "TikTok Video"
        );

        msg +=
          `〔 ${i + 1} 〕 ${item.author}\n`;

        msg +=
          `🎬 ${title.slice(0, 80)}${
            title.length > 80 ? "..." : ""
          }\n`;

        msg +=
          `👁 ${formatNumber(item.views)}  ❤️ ${formatNumber(item.likes)}\n\n`;

        /*
         * Download thumbnail
         */

        if (item.thumbnail) {
          try {
            const thumbPath = path.join(
              cacheFolder,
              `thumb_${Date.now()}_${i}.jpg`
            );

            const thumbResponse = await axios.get(
              item.thumbnail,
              {
                responseType: "arraybuffer",
                headers: {
                  "User-Agent":
                    "Mozilla/5.0"
                },
                timeout: 30000
              }
            );

            await fs.writeFile(
              thumbPath,
              Buffer.from(
                thumbResponse.data
              )
            );

            attachments.push(
              fs.createReadStream(thumbPath)
            );

            thumbnailPaths.push(
              thumbPath
            );

          } catch (error) {
            console.log(
              `Thumbnail ${i + 1} failed:`,
              error.message
            );
          }
        }
      }

      msg +=
        `💬 Reply with a number (1-${results.length}) to download.`;

      /*
       * Remove searching message
       */

      try {
        await message.unsend(
          wait.messageID,
          event.threadID
        );
      } catch {}

      /*
       * Send results
       */

      const sent = await message.reply({
        body: msg,
        attachment:
          attachments.length > 0
            ? attachments
            : undefined
      });

      /*
       * Delete thumbnails later
       */

      setTimeout(async () => {
        for (const file of thumbnailPaths) {
          try {
            if (
              await fs.pathExists(file)
            ) {
              await fs.remove(file);
            }
          } catch {}
        }
      }, 30000);

      /*
       * ==========================================
       * SAVE REPLY DATA
       * ==========================================
       */

      global.GoatBot.onReply.set(
        sent.messageID,
        {
          commandName,

          author:
            event.senderID,

          results,

          messageID:
            sent.messageID,

          threadID:
            event.threadID,

          baseUrl
        }
      );

    } catch (error) {
      console.error(
        "TikTok Search Error:",
        error
      );

      if (wait) {
        try {
          await message.unsend(
            wait.messageID,
            event.threadID
          );
        } catch {}
      }

      return message.reply(
`❌ | TikTok search failed.

${error.response?.data?.detail ||
  error.response?.data?.message ||
  error.message}`
      );
    }
  },

  /*
   * ============================================
   * ON REPLY
   * ============================================
   */

  onReply: async function ({
    message,
    Reply,
    event
  }) {
    let downloading;

    try {
      /*
       * Only original user
       */

      if (
        String(event.senderID) !==
        String(Reply.author)
      ) {
        return;
      }

      /*
       * Parse number
       */

      const num = parseInt(
        String(event.body).trim(),
        10
      );

      if (
        Number.isNaN(num) ||
        num < 1 ||
        num > Reply.results.length
      ) {
        return message.reply(
          `⚠️ | Invalid number.\n\nPlease reply with 1-${Reply.results.length}.`
        );
      }

      const video =
        Reply.results[num - 1];

      if (!video || !video.id) {
        return message.reply(
          "❌ | TikTok video ID not found."
        );
      }

      /*
       * ==========================================
       * REMOVE SEARCH RESULT
       * ==========================================
       */

      try {
        await message.unsend(
          Reply.messageID,
          event.threadID
        );
      } catch {}

      /*
       * ==========================================
       * DOWNLOAD MESSAGE
       * ==========================================
       */

      downloading =
        await message.reply(
`⏳ Downloading video ${num}...

👤 ${video.author}
📥 Please wait...`
        );

      const cacheFolder =
        path.join(
          __dirname,
          "cache"
        );

      await fs.ensureDir(
        cacheFolder
      );

      const filePath =
        path.join(
          cacheFolder,
          `tik_${Date.now()}_${event.senderID}.mp4`
        );

      /*
       * ==========================================
       * VIDEO URL
       * ==========================================
       *
       * We don't use TikTok CDN URL directly.
       *
       * API:
       * GET /video?url=VIDEO_URL
       *
       * First resolve video ID to
       * actual TikTok video URL.
       */

      const tiktokUrl =
        `https://www.tiktok.com/@${encodeURIComponent(
          video.author
        )}/video/${video.id}`;

      const videoResponse =
        await axios.get(
          `${Reply.baseUrl}/video`,
          {
            params: {
              url: tiktokUrl
            },

            timeout: 120000
          }
        );

      const videoData =
        videoResponse.data;

      /*
       * ==========================================
       * GET DOWNLOAD URL
       * ==========================================
       */

      let downloadUrl =
        videoData?.data?.download_url ||
        videoData?.data?.play_url ||
        null;

      if (!downloadUrl) {
        throw new Error(
          "Download URL not found from TikTok API."
        );
      }

      /*
       * ==========================================
       * DOWNLOAD USING API
       * ==========================================
       *
       * IMPORTANT:
       * The Render API /download endpoint
       * uses yt-dlp, so the bot does not
       * directly hit TikTok CDN.
       */

      const response =
        await axios.get(
          `${Reply.baseUrl}/download`,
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

      /*
       * Validate response
       */

      if (
        !response.data ||
        !response.data.length
      ) {
        throw new Error(
          "Empty video response."
        );
      }

      /*
       * Save MP4
       */

      await fs.writeFile(
        filePath,
        Buffer.from(
          response.data
        )
      );

      /*
       * Check file
       */

      const stat =
        await fs.stat(
          filePath
        );

      if (!stat.size) {
        throw new Error(
          "Downloaded video file is empty."
        );
      }

      /*
       * ==========================================
       * REMOVE DOWNLOAD MESSAGE
       * ==========================================
       */

      try {
        await message.unsend(
          downloading.messageID,
          event.threadID
        );
      } catch {}

      /*
       * ==========================================
       * SEND VIDEO
       * ==========================================
       */

      const sentVideo =
        await message.reply({
          body:
`🚀 𝗧𝗘𝗦𝗦𝗔 𝗕𝗢𝗧 🤖
🎬 𝗧𝗶𝗸𝗧𝗼𝗸 𝗩𝗶𝗱𝗲𝗼 𝗗𝗲𝗹𝗶𝘃𝗲𝗿𝗲𝗱
💎 𝗤𝘂𝗮𝗹𝗶𝘁𝘆 𝗖𝗼𝗻𝘁𝗲𝗻𝘁
━━━━━━━━━━━━━━
👤 Author: ${video.author || "Unknown"}
📝 ${video.title || "TikTok Video"}
👁 Views: ${formatNumber(video.views)}
❤️ Likes: ${formatNumber(video.likes)}
━━━━━━━━━━━━━━
modified:hoon`,

          attachment:
            fs.createReadStream(
              filePath
            )
        });

      /*
       * Delete downloaded file
       */

      setTimeout(async () => {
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
            "Failed to delete TikTok file:",
            error.message
          );
        }
      }, 15000);

      return sentVideo;

    } catch (error) {
      console.error(
        "TikTok Download Error:",
        error
      );

      if (downloading) {
        try {
          await message.unsend(
            downloading.messageID,
            event.threadID
          );
        } catch {}
      }

      return message.reply(
`❌ | TikTok download failed.

${error.response?.data?.detail ||
  error.response?.data?.message ||
  error.message}`
      );
    }
  }
};


/*
 * ============================================
 * HELPERS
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

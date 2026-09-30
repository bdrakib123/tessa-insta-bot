const axios = require("axios");
const fs = require("fs");
const path = require("path");
const os = require("os");
const crypto = require("crypto");
const { pipeline } = require("stream/promises");

const CONFIG_URL =
  "https://raw.githubusercontent.com/bdrakib6t9/HOON/main/apiUrl.json";

let apiCache = null;
let apiCacheTime = 0;

/* =========================================================
 * API CONFIG
 * ========================================================= */

async function getApiUrls() {
  const now = Date.now();

  if (
    apiCache &&
    now - apiCacheTime < 5 * 60 * 1000
  ) {
    return apiCache;
  }

  const res = await axios.get(CONFIG_URL, {
    timeout: 15000
  });

  if (!res.data || typeof res.data !== "object") {
    throw new Error("Invalid API configuration.");
  }

  if (!res.data.yt || !res.data.ytv) {
    throw new Error(
      "yt or ytv API is missing from apiUrl.json."
    );
  }

  apiCache = res.data;
  apiCacheTime = now;

  return apiCache;
}

/* =========================================================
 * HELPERS
 * ========================================================= */

function formatDuration(duration) {
  if (
    duration === undefined ||
    duration === null ||
    isNaN(duration)
  ) {
    return "0:00";
  }

  duration = Number(duration);

  const minutes = Math.floor(duration / 60);
  const seconds = duration % 60;

  return (
    `${minutes}:` +
    `${String(seconds).padStart(2, "0")}`
  );
}

function safeFileName(name) {
  return (
    String(name || "video")
      .replace(/[<>:"/\\|?*\x00-\x1F]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 100) ||
    "video"
  );
}

async function getErrorMessage(error) {
  try {
    if (error?.response?.data) {
      const data = error.response.data;

      if (typeof data === "string") {
        return data.slice(0, 500);
      }

      if (
        data &&
        typeof data === "object" &&
        typeof data.on === "function"
      ) {
        let chunks = [];

        for await (const chunk of data) {
          chunks.push(chunk);
        }

        const text = Buffer.concat(chunks).toString("utf8");

        if (text) {
          try {
            const json = JSON.parse(text);

            return (
              json.detail ||
              json.error ||
              json.message ||
              text.slice(0, 500)
            );
          } catch {
            return text.slice(0, 500);
          }
        }
      }

      if (typeof data === "object") {
        return (
          data.detail ||
          data.error ||
          data.message ||
          JSON.stringify(data).slice(0, 500)
        );
      }
    }

    return error?.message || "Unknown error";
  } catch {
    return error?.message || "Unknown error";
  }
}

/* =========================================================
 * MODULE
 * ========================================================= */

module.exports = {
  config: {
    name: "video",
    aliases: ["ytvideo", "vdl"],
    version: "3.0",
    author: "Rakib",
    countDown: 5,
    role: 0,
    shortDescription: "Search and download YouTube videos",
    longDescription:
      "Search YouTube videos and download MP4 with 360p/720p fallback.",
    category: "media"
  },

  /* =======================================================
   * SEARCH
   * ======================================================= */

  onStart: async function ({
    event,
    args,
    message
  }) {
    try {
      const query = args.join(" ").trim();

      if (!query) {
        return message.reply(
          "⚠️ | Please enter a video name."
        );
      }

      const api = await getApiUrls();

      const searchUrl =
        `${api.ytv}/api/search?q=` +
        `${encodeURIComponent(query)}` +
        `&apikey=rakib69`;

      const res = await axios.get(searchUrl, {
        timeout: 30000
      });

      const results =
        res.data?.results ||
        res.data?.items ||
        res.data?.data ||
        [];

      if (!Array.isArray(results) || !results.length) {
        return message.reply(
          "❌ | No results found."
        );
      }

      /* =====================================================
       * ONLY UNDER 15 MINUTES
       * ===================================================== */

      const filtered = results.filter(item => {
        return (
          typeof item.duration === "number" &&
          item.duration > 0 &&
          item.duration <= 900
        );
      });

      if (!filtered.length) {
        return message.reply(
          "❌ | No videos under 15 minutes found."
        );
      }

      const top = filtered.slice(0, 5);

      let body =
        `🎬 Search Results\n` +
        `━━━━━━━━━━━━━━━━━━\n` +
        `🔎 ${query}\n\n`;

      const attachments = [];

      /* =====================================================
       * BUILD RESULTS
       * ===================================================== */

      for (let i = 0; i < top.length; i++) {
        const item = top[i];

        const title =
          item.title ||
          "Unknown Title";

        const channel =
          item.channel ||
          item.channelTitle ||
          item.author ||
          "Unknown Channel";

        const duration =
          formatDuration(item.duration);

        body +=
          `${i + 1}. ${title}\n` +
          `⏱ ${duration}\n` +
          `👤 ${channel}\n\n`;

        if (item.thumbnail) {
          try {
            const stream =
              await global.utils.getStreamFromURL(
                item.thumbnail
              );

            if (stream) {
              attachments.push(stream);
            }
          } catch {}
        }
      }

      body +=
        `━━━━━━━━━━━━━━━━━━\n` +
        `↩️ Reply with a number (1-5)\n` +
        `🎬 Download: 360p → 720p fallback`;

      const sent = await message.reply({
        body,
        attachment: attachments
      });

      global.GoatBot.onReply.set(
        sent.messageID,
        {
          commandName: this.config.name,
          author: event.senderID,
          results: top
        }
      );

    } catch (error) {
      console.error(
        "[VIDEO SEARCH ERROR]",
        error
      );

      return message.reply(
        "❌ Search failed.\n\n" +
        (
          error.message ||
          "Unknown error"
        )
      );
    }
  },

  /* =======================================================
   * REPLY / DOWNLOAD
   * ======================================================= */

  onReply: async function ({
    event,
    Reply,
    message
  }) {
    let tempDir = null;
    let loading = null;

    try {
      /* =====================================================
       * OWNER CHECK
       * ===================================================== */

      if (
        event.senderID !== Reply.author
      ) {
        return;
      }

      /* =====================================================
       * NUMBER
       * ===================================================== */

      const text =
        String(event.body || "")
          .trim();

      if (!/^[1-5]$/.test(text)) {
        return message.reply(
          "⚠️ | Reply with a number between 1-5."
        );
      }

      const num = Number(text);

      const item =
        Reply.results?.[num - 1];

      if (!item) {
        return message.reply(
          "❌ | Invalid selection."
        );
      }

      /* =====================================================
       * REMOVE SEARCH MESSAGE
       * ===================================================== */

      try {
        await message.unsend(
          event.messageReply.messageID,
          event.threadID
        );
      } catch {}

      /* =====================================================
       * LOADING
       * ===================================================== */

      loading =
        await message.reply(
          "⏳ | Downloading video...\n" +
          "🎬 Trying 360p..."
        );

      /* =====================================================
       * VIDEO ID
       * ===================================================== */

      const videoId =
        item.videoId ||
        item.id;

      if (!videoId) {
        throw new Error(
          "Video ID not found."
        );
      }

      const title =
        item.title ||
        "Unknown Video";

      const videoUrl =
        `https://www.youtube.com/watch?v=${videoId}`;

      /* =====================================================
       * API
       * ===================================================== */

      const api =
        await getApiUrls();

      const downloadUrl =
        `${api.yt}/download`;

      /* =====================================================
       * TEMP DIRECTORY
       * ===================================================== */

      tempDir =
        fs.mkdtempSync(
          path.join(
            os.tmpdir(),
            "rakib-video-"
          )
        );

      const safeName =
        safeFileName(title);

      const randomId =
        crypto
          .randomBytes(4)
          .toString("hex");

      const tempFile =
        path.join(
          tempDir,
          `${safeName}-${randomId}.mp4`
        );

      /* =====================================================
       * DOWNLOAD
       * ===================================================== */

      async function downloadQuality(
        quality
      ) {
        console.log(
          `[VIDEO] Trying ${quality}p: ${videoUrl}`
        );

        if (fs.existsSync(tempFile)) {
          try {
            fs.unlinkSync(tempFile);
          } catch {}
        }

        const response =
          await axios.post(
            downloadUrl,
            {
              url: videoUrl,
              quality: String(quality),
              audio_only: false
            },
            {
              responseType: "stream",
              timeout: 10 * 60 * 1000,

              maxContentLength:
                Infinity,

              maxBodyLength:
                Infinity,

              headers: {
                "Content-Type":
                  "application/json",
                Accept:
                  "video/mp4,application/json"
              },

              validateStatus:
                status =>
                  status >= 200 &&
                  status < 300
            }
          );

        const contentType =
          String(
            response.headers[
              "content-type"
            ] || ""
          ).toLowerCase();

        if (
          !contentType.includes(
            "video/mp4"
          ) &&
          !contentType.includes(
            "application/octet-stream"
          )
        ) {
          throw new Error(
            `API returned invalid content-type: ${contentType || "unknown"}`
          );
        }

        await pipeline(
          response.data,
          fs.createWriteStream(
            tempFile
          )
        );

        if (
          !fs.existsSync(tempFile)
        ) {
          throw new Error(
            "Downloaded video file was not created."
          );
        }

        const stat =
          fs.statSync(tempFile);

        if (!stat.size) {
          throw new Error(
            "Downloaded video is empty."
          );
        }

        return stat;
      }

      /* =====================================================
       * 360P → 720P
       * ===================================================== */

      let selectedQuality = 360;
      let stat;

      try {
        if (loading) {
          try {
            await message.unsend(
              loading.messageID,
              event.threadID
            );
          } catch {}

          loading =
            await message.reply(
              "⏳ | Downloading video...\n" +
              "🎬 Quality: 360p"
            );
        }

        stat =
          await downloadQuality(360);

        selectedQuality = 360;

        console.log(
          `[VIDEO] 360p success: ${
            (stat.size / 1024 / 1024).toFixed(2)
          } MB`
        );

      } catch (error360) {
        console.error(
          "[VIDEO] 360p failed:",
          await getErrorMessage(error360)
        );

        try {
          if (loading) {
            try {
              await message.unsend(
                loading.messageID,
                event.threadID
              );
            } catch {}

            loading =
              await message.reply(
                "⏳ | 360p unavailable.\n" +
                "🎬 Trying 720p..."
              );
          }

          stat =
            await downloadQuality(720);

          selectedQuality = 720;

          console.log(
            `[VIDEO] 720p success: ${
              (stat.size / 1024 / 1024).toFixed(2)
            } MB`
          );

        } catch (error720) {
          console.error(
            "[VIDEO] 720p failed:",
            await getErrorMessage(error720)
          );

          throw new Error(
            "360p and 720p download both failed."
          );
        }
      }

      /* =====================================================
       * REMOVE LOADING
       * ===================================================== */

      if (loading) {
        try {
          await message.unsend(
            loading.messageID,
            event.threadID
          );
        } catch {}
      }

      /* =====================================================
       * SEND VIDEO
       * ===================================================== */

      await message.reply({
        body:
          `✅ ${title}\n` +
          `🎬 Quality: ${selectedQuality}p\n` +
          `📦 Size: ${(stat.size / 1024 / 1024).toFixed(2)} MB`,

        attachment:
          fs.createReadStream(
            tempFile
          )
      });

      /* =====================================================
       * CLEANUP
       * ===================================================== */

      setTimeout(() => {
        try {
          if (tempDir) {
            fs.rmSync(
              tempDir,
              {
                recursive: true,
                force: true
              }
            );
          }
        } catch {}
      }, 30000);

    } catch (error) {
      console.error(
        "[VIDEO DOWNLOAD ERROR]",
        error
      );

      if (loading) {
        try {
          await message.unsend(
            loading.messageID,
            event.threadID
          );
        } catch {}
      }

      if (tempDir) {
        try {
          fs.rmSync(
            tempDir,
            {
              recursive: true,
              force: true
            }
          );
        } catch {}
      }

      const errorMessage =
        await getErrorMessage(error);

      return message.reply(
        "❌ Download failed.\n\n" +
        errorMessage
      );
    }
  }
};

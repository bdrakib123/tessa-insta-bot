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

async function getApiUrls() {
  const now = Date.now();

  if (apiCache && now - apiCacheTime < 5 * 60 * 1000) {
    return apiCache;
  }

  const res = await axios.get(CONFIG_URL, {
    timeout: 15000
  });

  if (!res.data || typeof res.data !== "object") {
    throw new Error("Invalid API configuration.");
  }

  if (!res.data.yt || !res.data.ytv) {
    throw new Error("yt or ytv API is missing.");
  }

  apiCache = res.data;
  apiCacheTime = now;

  return apiCache;
}

function formatDuration(seconds) {
  if (!seconds || isNaN(seconds)) return "Unknown";

  seconds = Number(seconds);

  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);

  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  return `${m}:${String(s).padStart(2, "0")}`;
}

function safeFileName(name) {
  return String(name || "song")
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100) || "song";
}

function getVideoId(item) {
  if (!item) return null;

  if (item.videoId) return item.videoId;

  if (typeof item.id === "string") {
    if (item.id.length === 11) return item.id;

    const match = item.id.match(
      /(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{11})/
    );

    if (match) return match[1];
  }

  if (item.url) {
    try {
      const url = new URL(item.url);
      const id = url.searchParams.get("v");

      if (id) return id;

      if (url.hostname.includes("youtu.be")) {
        return url.pathname.slice(1).split("/")[0];
      }
    } catch {}
  }

  return null;
}

function extractApiError(error) {
  if (error?.response?.data) {
    const data = error.response.data;

    if (typeof data === "string") {
      return data.slice(0, 500);
    }

    if (data.detail) {
      return String(data.detail).slice(0, 500);
    }

    if (data.error) {
      return String(data.error).slice(0, 500);
    }

    try {
      return JSON.stringify(data).slice(0, 500);
    } catch {}
  }

  if (error?.code) {
    return `${error.code}: ${error.message || "Request failed"}`;
  }

  return error?.message || "Unknown error";
}

module.exports = {
  config: {
    name: "song",
    aliases: ["music", "audio", "mp3"],
    version: "2.0",
    author: "Rakib",
    countDown: 5,
    role: 0,
    shortDescription: "Search and download songs",
    longDescription: "Search YouTube and download selected result as MP3.",
    category: "media"
  },

  onStart: async function ({ event, args, message }) {
    try {
      const query = args.join(" ").trim();

      if (!query) {
        return message.reply(
          "🎵 | Example:\n.song Shape of You"
        );
      }

      const api = await getApiUrls();

      const searchUrl =
        `${api.ytv}/api/search?q=${encodeURIComponent(query)}&apikey=rakib69`;

      const res = await axios.get(searchUrl, {
        timeout: 30000
      });

      const results =
        res.data?.results ||
        res.data?.items ||
        res.data?.data ||
        [];

      if (!Array.isArray(results) || !results.length) {
        return message.reply("❌ | No songs found.");
      }

      const filtered = results.filter(item => {
        const duration = Number(item.duration);

        return (
          duration > 0 &&
          duration <= 900
        );
      });

      if (!filtered.length) {
        return message.reply(
          "❌ | No songs under 15 minutes found."
        );
      }

      const top = filtered.slice(0, 5);

      let body =
        `🎵 YouTube Song Search\n` +
        `━━━━━━━━━━━━━━━━━━\n` +
        `🔎 ${query}\n\n`;

      const attachments = [];

      for (let i = 0; i < top.length; i++) {
        const item = top[i];

        const title =
          item.title ||
          "Unknown Song";

        const channel =
          item.channel ||
          item.channelTitle ||
          item.author ||
          "Unknown Artist";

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
        `↩️ Reply 1-5 to download MP3`;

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
        "[SONG SEARCH ERROR]",
        error
      );

      return message.reply(
        "❌ | Song search failed.\n\n" +
        extractApiError(error)
      );
    }
  },

  onReply: async function ({ event, Reply, message }) {
    let tempDir = null;
    let loading = null;

    try {
      if (event.senderID !== Reply.author) {
        return;
      }

      const text =
        String(event.body || "").trim();

      if (!/^[1-5]$/.test(text)) {
        return message.reply(
          "⚠️ | Reply with a number 1-5."
        );
      }

      const index =
        Number(text) - 1;

      const item =
        Reply.results?.[index];

      if (!item) {
        return message.reply(
          "❌ | Invalid selection."
        );
      }

      const videoId =
        getVideoId(item);

      if (!videoId) {
        return message.reply(
          "❌ | YouTube video ID পাওয়া যায়নি."
        );
      }

      const title =
        item.title ||
        "Unknown Song";

      const videoUrl =
        `https://www.youtube.com/watch?v=${videoId}`;

      try {
        await message.unsend(
          event.messageReply.messageID,
          event.threadID
        );
      } catch {}

      loading = await message.reply(
        `⏳ | "${title}"\n🎧 MP3 তৈরি হচ্ছে...`
      );

      const api =
        await getApiUrls();

      const downloadUrl =
        `${api.yt}/download`;

      tempDir =
        fs.mkdtempSync(
          path.join(
            os.tmpdir(),
            "rakib-song-"
          )
        );

      const fileName =
        `${safeFileName(title)}-${crypto
          .randomBytes(4)
          .toString("hex")}.mp3`;

      const outputFile =
        path.join(
          tempDir,
          fileName
        );

      console.log(
        `[SONG] Downloading: ${videoUrl}`
      );

      const response =
        await axios.post(
          downloadUrl,
          {
            url: videoUrl,
            quality: "best",
            audio_only: true
          },
          {
            responseType: "stream",

            // Render/API slow হলেও wait করবে
            timeout: 15 * 60 * 1000,

            maxContentLength: Infinity,
            maxBodyLength: Infinity,

            headers: {
              "Content-Type":
                "application/json",
              Accept:
                "audio/mpeg,audio/*,application/octet-stream"
            },

            validateStatus:
              status =>
                status >= 200 &&
                status < 300
          }
        );

      const contentType =
        String(
          response.headers["content-type"] || ""
        ).toLowerCase();

      console.log(
        `[SONG] Content-Type: ${contentType}`
      );

      // API যদি JSON error দেয়
      if (
        contentType.includes("application/json") ||
        contentType.includes("text/plain")
      ) {
        let errorBody = "";

        response.data.on(
          "data",
          chunk => {
            errorBody += chunk.toString();
          }
        );

        await new Promise(resolve => {
          response.data.on("end", resolve);
          response.data.on("error", resolve);
        });

        throw new Error(
          errorBody.slice(0, 500) ||
          "API returned an error."
        );
      }

      // Stream error আলাদাভাবে ধরবে
      response.data.on(
        "error",
        err => {
          console.error(
            "[SONG STREAM ERROR]",
            err
          );
        }
      );

      await pipeline(
        response.data,
        fs.createWriteStream(outputFile)
      );

      if (!fs.existsSync(outputFile)) {
        throw new Error(
          "MP3 file was not created."
        );
      }

      const stat =
        fs.statSync(outputFile);

      if (!stat.size) {
        throw new Error(
          "Downloaded MP3 is empty."
        );
      }

      console.log(
        `[SONG] READY: ${(stat.size / 1024 / 1024).toFixed(2)} MB`
      );

      if (loading) {
        try {
          await message.unsend(
            loading.messageID,
            event.threadID
          );
        } catch {}
      }

      await message.reply({
        body:
          `🎵 ${title}\n` +
          `🎧 MP3 Audio\n` +
          `📦 ${(stat.size / 1024 / 1024).toFixed(2)} MB`,
        attachment:
          fs.createReadStream(outputFile)
      });

      // Messenger attachment পড়া শেষ করার সময় দেওয়া
      setTimeout(() => {
        try {
          fs.rmSync(
            tempDir,
            {
              recursive: true,
              force: true
            }
          );
        } catch {}
      }, 60000);

      tempDir = null;

    } catch (error) {
      console.error(
        "[SONG DOWNLOAD ERROR]",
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

      return message.reply(
        "❌ Song download failed.\n\n" +
        extractApiError(error)
      );
    }
  }
};

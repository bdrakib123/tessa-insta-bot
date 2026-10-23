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

  const response = await axios.get(CONFIG_URL, {
    timeout: 15000,
    responseType: "json"
  });

  if (!response.data || typeof response.data !== "object") {
    throw new Error("Invalid apiUrl.json");
  }

  if (!response.data.yt || !response.data.ytv) {
    throw new Error("yt/ytv API missing");
  }

  apiCache = response.data;
  apiCacheTime = now;

  return apiCache;
}

function formatDuration(seconds) {
  seconds = Number(seconds);

  if (!seconds || isNaN(seconds)) {
    return "Unknown";
  }

  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);

  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  return `${m}:${String(s).padStart(2, "0")}`;
}

function safeFileName(name) {
  return String(name || "youtube-video")
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100) || "youtube-video";
}

function getVideoId(item) {
  if (!item) return null;

  if (item.videoId) {
    return String(item.videoId);
  }

  if (item.url) {
    try {
      const url = new URL(item.url);

      const id = url.searchParams.get("v");

      if (id) {
        return id;
      }

      if (url.hostname.includes("youtu.be")) {
        return url.pathname
          .replace("/", "")
          .split("/")[0];
      }
    } catch {}
  }

  return null;
}

function getErrorMessage(error) {
  if (!error) {
    return "Unknown error";
  }

  if (error.response) {
    const status = error.response.status;
    const data = error.response.data;

    if (typeof data === "string") {
      return `HTTP ${status}: ${data.slice(0, 500)}`;
    }

    if (Buffer.isBuffer(data)) {
      return `HTTP ${status}`;
    }

    if (data && typeof data === "object") {
      if (data.detail) {
        return String(data.detail);
      }

      if (data.error) {
        return String(data.error);
      }

      try {
        return `HTTP ${status}: ${JSON.stringify(data).slice(0, 500)}`;
      } catch {
        return `HTTP ${status}`;
      }
    }

    return `HTTP ${status}`;
  }

  if (error.code) {
    return `${error.code}: ${error.message || "Request failed"}`;
  }

  return error.message || "Unknown error";
}

module.exports = {
  config: {
    name: "video",
    aliases: ["ytvideo", "vdl"],
    version: "4.0",
    author: "Rakib",
    countDown: 5,
    role: 0,
    shortDescription: "Search and download YouTube videos",
    longDescription: "Search YouTube and download selected video.",
    category: "media"
  },

  onStart: async function ({ event, args, message }) {
    try {
      const query = args.join(" ").trim();

      if (!query) {
        return message.reply(
          "🎬 | Video name দাও।\n\nExample:\n.video Shape of You"
        );
      }

      const api = await getApiUrls();

      const searchUrl =
        `${api.ytv}/api/search?q=${encodeURIComponent(query)}&apikey=rakib69`;

      console.log(`[VIDEO SEARCH] ${searchUrl}`);

      const response = await axios.get(searchUrl, {
        timeout: 30000,
        responseType: "json",
        validateStatus: status =>
          status >= 200 && status < 300
      });

      const data = response.data;

      if (!data || typeof data !== "object") {
        throw new Error("Invalid search API response.");
      }

      const results = Array.isArray(data.results)
        ? data.results
        : [];

      if (!results.length) {
        return message.reply(
          `❌ | "${query}" এর জন্য কোনো ভিডিও পাওয়া যায়নি।`
        );
      }

      const filtered = results
        .filter(item => {
          if (!item || typeof item !== "object") {
            return false;
          }

          const duration = Number(item.duration);

          return (
            getVideoId(item) &&
            duration > 0 &&
            duration <= 900
          );
        })
        .slice(0, 5);

      if (!filtered.length) {
        return message.reply(
          "❌ | 15 মিনিটের মধ্যে কোনো valid video পাওয়া যায়নি।"
        );
      }

      let body =
        `🎬 𝗬𝗢𝗨𝗧𝗨𝗕𝗘 𝗩𝗜𝗗𝗘𝗢 𝗦𝗘𝗔𝗥𝗖\n` +
        `━━━━━━━━━━━━━━━━━━\n` +
        `🔎 ${query}\n\n`;

      filtered.forEach((item, index) => {
        body +=
          `${index + 1}. ${item.title || "Unknown Video"}\n` +
          `👤 ${item.channel || "Unknown Channel"}\n` +
          `⏱ ${item.durationText || formatDuration(item.duration)}\n\n`;
      });

      body +=
        `━━━━━━━━━━━━━━━━━━\n` +
        `↩️ Reply with 1-${filtered.length} to download`;

      /*
       * IMPORTANT:
       * Reply data-তে শুধু plain JSON রাখছি।
       * কোনো Axios response / stream / attachment object নেই।
       */
      const sent = await message.reply(body);

      global.GoatBot.onReply.set(
        sent.messageID,
        {
          commandName: "video",
          author: event.senderID,

          results: filtered.map(item => ({
            title: String(
              item.title || "Unknown Video"
            ),

            videoId: String(
              getVideoId(item)
            ),

            channel: String(
              item.channel || "Unknown Channel"
            ),

            duration: Number(
              item.duration || 0
            )
          }))
        }
      );

    } catch (error) {
      console.error(
        "[VIDEO SEARCH ERROR]",
        error
      );

      return message.reply(
        "❌ | Video search failed.\n\n" +
        getErrorMessage(error)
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

      const input =
        String(event.body || "").trim();

      if (!/^[1-5]$/.test(input)) {
        return message.reply(
          "⚠️ | 1-5 এর মধ্যে একটি number reply করো।"
        );
      }

      const index =
        Number(input) - 1;

      const item =
        Reply.results &&
        Reply.results[index];

      if (!item || !item.videoId) {
        return message.reply(
          "❌ | Invalid video selection."
        );
      }

      const videoUrl =
        `https://www.youtube.com/watch?v=${item.videoId}`;

      try {
        await message.unsend(
          event.messageReply.messageID,
          event.threadID
        );
      } catch {}

      loading = await message.reply(
        `⏳ | ${item.title}\n🎬 ভিডিও ডাউনলোড হচ্ছে...`
      );

      const api = await getApiUrls();

      const downloadUrl =
        `${api.yt}/download`;

      tempDir =
        fs.mkdtempSync(
          path.join(
            os.tmpdir(),
            "tessa-video-"
          )
        );

      const fileName =
        `${safeFileName(item.title)}-${crypto
          .randomBytes(4)
          .toString("hex")}.mp4`;

      const outputFile =
        path.join(
          tempDir,
          fileName
        );

      console.log(
        `[VIDEO] Downloading: ${videoUrl}`
      );

      let response;

      /*
       * প্রথমে 360p
       * API slow/fail হলে 720p
       */
      try {
        response = await axios.post(
          downloadUrl,
          {
            url: videoUrl,
            quality: "360",
            audio_only: false
          },
          {
            responseType: "stream",

            timeout:
              15 * 60 * 1000,

            maxContentLength:
              Infinity,

            maxBodyLength:
              Infinity,

            headers: {
              "Content-Type":
                "application/json",

              Accept:
                "video/mp4,video/*,application/octet-stream"
            },

            validateStatus:
              status =>
                status >= 200 &&
                status < 300
          }
        );

      } catch (error360) {
        console.log(
          "[VIDEO] 360p failed, trying 720p..."
        );

        response = await axios.post(
          downloadUrl,
          {
            url: videoUrl,
            quality: "720",
            audio_only: false
          },
          {
            responseType: "stream",

            timeout:
              15 * 60 * 1000,

            maxContentLength:
              Infinity,

            maxBodyLength:
              Infinity,

            headers: {
              "Content-Type":
                "application/json",

              Accept:
                "video/mp4,video/*,application/octet-stream"
            },

            validateStatus:
              status =>
                status >= 200 &&
                status < 300
          }
        );
      }

      const contentType =
        String(
          response.headers["content-type"] || ""
        ).toLowerCase();

      console.log(
        `[VIDEO] Content-Type: ${contentType}`
      );

      /*
       * API যদি JSON error পাঠায়,
       * stream object কখনো JSON.stringify হবে না।
       */
      if (
        contentType.includes("application/json") ||
        contentType.includes("text/plain")
      ) {
        let errorText = "";

        response.data.on(
          "data",
          chunk => {
            errorText += chunk.toString();
          }
        );

        await new Promise(resolve => {
          response.data.on(
            "end",
            resolve
          );

          response.data.on(
            "error",
            resolve
          );
        });

        throw new Error(
          errorText ||
          "Video API returned an error."
        );
      }

      if (
        !contentType.includes("video") &&
        !contentType.includes("octet-stream")
      ) {
        throw new Error(
          `Invalid video content-type: ${
            contentType || "unknown"
          }`
        );
      }

      await pipeline(
        response.data,
        fs.createWriteStream(outputFile)
      );

      if (!fs.existsSync(outputFile)) {
        throw new Error(
          "Video file was not created."
        );
      }

      const stat =
        fs.statSync(outputFile);

      if (stat.size <= 0) {
        throw new Error(
          "Downloaded video is empty."
        );
      }

      console.log(
        `[VIDEO] READY: ${(stat.size / 1024 / 1024).toFixed(2)} MB`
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
          `🎬 ${item.title}\n` +
          `👤 ${item.channel}\n` +
          `📦 ${(stat.size / 1024 / 1024).toFixed(2)} MB`,

        attachment:
          fs.createReadStream(outputFile)
      });

      /*
       * Messenger stream শেষ হওয়ার জন্য
       * 60 sec পরে temp folder delete
       */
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

      return message.reply(
        "❌ | Video download failed.\n\n" +
        getErrorMessage(error)
      );
    }
  }
};

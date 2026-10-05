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

  if (!res.data.yt) {
    throw new Error("yt API is missing from apiUrl.json.");
  }

  apiCache = res.data;
  apiCacheTime = now;

  return apiCache;
}

function extractYouTubeUrl(text) {
  if (!text) return null;

  const regex =
    /https?:\/\/(?:www\.)?(?:youtube\.com\/(?:watch\?v=[\w-]+|shorts\/[\w-]+|live\/[\w-]+)|youtu\.be\/[\w-]+)/i;

  const match = text.match(regex);

  return match ? match[0] : null;
}

function normalizeYouTubeUrl(url) {
  try {
    const parsed = new URL(url);

    if (parsed.hostname.includes("youtu.be")) {
      const id = parsed.pathname.slice(1).split("/")[0];

      if (id) {
        return `https://www.youtube.com/watch?v=${id}`;
      }
    }

    if (parsed.hostname.includes("youtube.com")) {
      const id = parsed.searchParams.get("v");

      if (id) {
        return `https://www.youtube.com/watch?v=${id}`;
      }

      const shorts = parsed.pathname.match(/^\/shorts\/([^/]+)/);

      if (shorts) {
        return `https://www.youtube.com/watch?v=${shorts[1]}`;
      }

      const live = parsed.pathname.match(/^\/live\/([^/]+)/);

      if (live) {
        return `https://www.youtube.com/watch?v=${live[1]}`;
      }
    }

    return url;
  } catch {
    return url;
  }
}

function safeFileName(name) {
  return String(name || "youtube-video")
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100) || "youtube-video";
}

async function getErrorMessage(error) {
  if (error?.response?.data) {
    if (typeof error.response.data === "string") {
      return error.response.data.slice(0, 500);
    }

    if (error.response.data.detail) {
      return String(error.response.data.detail).slice(0, 500);
    }

    if (error.response.data.error) {
      return String(error.response.data.error).slice(0, 500);
    }

    try {
      return JSON.stringify(error.response.data).slice(0, 500);
    } catch {}
  }

  return error?.message || "Unknown error";
}

const activeDownloads = new Set();

module.exports = {
  config: {
    name: "autoyt",
    version: "2.0",
    author: "Rakib",
    role: 0,
    countDown: 5,
    shortDescription: "Auto download YouTube videos",
    longDescription: "Automatically downloads YouTube videos when a link is sent.",
    category: "media"
  },

  onStart: async function () {},

  onChat: async function ({ event, message }) {
    let tempDir = null;
    let loading = null;

    try {
      const text = String(event.body || "");
      const foundUrl = extractYouTubeUrl(text);

      if (!foundUrl) return;

      const videoUrl = normalizeYouTubeUrl(foundUrl);

      // Prevent duplicate download for the same URL
      const downloadKey = `${event.threadID}:${videoUrl}`;

      if (activeDownloads.has(downloadKey)) {
        return;
      }

      activeDownloads.add(downloadKey);

      try {
        loading = await message.reply(
          "⏳ | YouTube ভিডিও ডাউনলোড হচ্ছে..."
        );

        const api = await getApiUrls();

        if (!api.yt) {
          throw new Error("YouTube download API পাওয়া যায়নি।");
        }

        const downloadUrl = `${api.yt}/download`;

        tempDir = fs.mkdtempSync(
          path.join(os.tmpdir(), "rakib-autoyt-")
        );

        const randomId = crypto.randomBytes(4).toString("hex");

        const tempFile = path.join(
          tempDir,
          `youtube-${randomId}.mp4`
        );

        console.log(`[AUTOYT] Downloading: ${videoUrl}`);

        let response;

        // First try 360p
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
              timeout: 10 * 60 * 1000,
              maxContentLength: Infinity,
              maxBodyLength: Infinity,
              headers: {
                "Content-Type": "application/json",
                Accept: "video/mp4,application/octet-stream,application/json"
              },
              validateStatus: status =>
                status >= 200 && status < 300
            }
          );
        } catch (err360) {
          console.log("[AUTOYT] 360p failed, trying 720p...");

          response = await axios.post(
            downloadUrl,
            {
              url: videoUrl,
              quality: "720",
              audio_only: false
            },
            {
              responseType: "stream",
              timeout: 10 * 60 * 1000,
              maxContentLength: Infinity,
              maxBodyLength: Infinity,
              headers: {
                "Content-Type": "application/json",
                Accept: "video/mp4,application/octet-stream,application/json"
              },
              validateStatus: status =>
                status >= 200 && status < 300
            }
          );
        }

        const contentType = String(
          response.headers["content-type"] || ""
        ).toLowerCase();

        console.log(`[AUTOYT] Content-Type: ${contentType}`);

        if (
          !contentType.includes("video") &&
          !contentType.includes("octet-stream")
        ) {
          throw new Error(
            `API returned invalid video content-type: ${
              contentType || "unknown"
            }`
          );
        }

        await pipeline(
          response.data,
          fs.createWriteStream(tempFile)
        );

        if (!fs.existsSync(tempFile)) {
          throw new Error("Video file was not created.");
        }

        const stat = fs.statSync(tempFile);

        if (!stat.size) {
          throw new Error("Downloaded video is empty.");
        }

        console.log(
          `[AUTOYT] READY: ${(stat.size / 1024 / 1024).toFixed(2)} MB`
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
            `🎬 YouTube Video\n` +
            `📦 ${(stat.size / 1024 / 1024).toFixed(2)} MB`,
          attachment: fs.createReadStream(tempFile)
        });

        // Give Messenger time to finish reading the stream
        setTimeout(() => {
          try {
            if (tempDir) {
              fs.rmSync(tempDir, {
                recursive: true,
                force: true
              });
            }
          } catch {}
        }, 30000);

        tempDir = null;

      } finally {
        activeDownloads.delete(downloadKey);
      }

    } catch (error) {
      console.error("[AUTOYT ERROR]", error);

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
          fs.rmSync(tempDir, {
            recursive: true,
            force: true
          });
        } catch {}
      }

      return message.reply(
        "❌ | YouTube ভিডিও ডাউনলোড করা যায়নি.\n\n" +
        (await getErrorMessage(error))
      );
    }
  }
};

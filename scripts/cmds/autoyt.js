const axios = require("axios");
const fs = require("fs");
const path = require("path");
const os = require("os");
const crypto = require("crypto");
const { pipeline } = require("stream/promises");

const API_URL_FILE =
  "https://raw.githubusercontent.com/bdrakib6t9/HOON/main/apiUrl.json";

let cachedApi = null;
let apiCacheTime = 0;

const activeDownloads = new Set();

async function getApi() {
  const now = Date.now();

  if (cachedApi && now - apiCacheTime < 5 * 60 * 1000) {
    return cachedApi;
  }

  const { data } = await axios.get(API_URL_FILE, {
    timeout: 30000,
    responseType: "json"
  });

  if (!data || !data.yt) {
    throw new Error("YouTube API URL not found");
  }

  cachedApi = data;
  apiCacheTime = now;

  return data;
}

function extractYouTubeId(url) {
  try {
    const u = new URL(url);

    if (u.hostname === "youtu.be") {
      return u.pathname.slice(1).split("/")[0];
    }

    if (
      u.hostname.includes("youtube.com") ||
      u.hostname.includes("youtube-nocookie.com")
    ) {
      if (u.pathname === "/watch") {
        return u.searchParams.get("v");
      }

      if (u.pathname.startsWith("/shorts/")) {
        return u.pathname.split("/")[2];
      }

      if (u.pathname.startsWith("/live/")) {
        return u.pathname.split("/")[2];
      }

      if (u.pathname.startsWith("/embed/")) {
        return u.pathname.split("/")[2];
      }
    }
  } catch {}

  return null;
}

function normalizeYouTubeUrl(url) {
  const id = extractYouTubeId(url);

  if (!id) return null;

  return `https://www.youtube.com/watch?v=${id}`;
}

function isYouTubeUrl(text) {
  return /(?:https?:\/\/)?(?:www\.)?(?:youtube\.com|youtu\.be|youtube-nocookie\.com)\//i.test(
    text
  );
}

function getErrorMessage(error) {
  if (error?.response?.data) {
    const data = error.response.data;

    if (typeof data === "string") {
      return data.slice(0, 500);
    }

    if (Buffer.isBuffer(data)) {
      return data.toString("utf8").slice(0, 500);
    }

    if (typeof data === "object") {
      return (
        data.error ||
        data.message ||
        data.detail ||
        data.msg ||
        "YouTube download failed"
      );
    }
  }

  return error?.message || "YouTube download failed";
}

module.exports = {
  config: {
    name: "autoyt",
    version: "3.0",
    author: "Hoon",
    category: "media",
    role: 0,
    description: "Automatically downloads YouTube links as video"
  },

  onStart: async function () {},

  onChat: async function ({ event, message }) {
    try {
      const body = String(event.body || "").trim();

      if (!body || !isYouTubeUrl(body)) {
        return;
      }

      const urlMatch = body.match(
        /https?:\/\/(?:www\.)?(?:youtube\.com|youtu\.be|youtube-nocookie\.com)\/[^\s]+/i
      );

      if (!urlMatch) return;

      const originalUrl = urlMatch[0];
      const videoUrl = normalizeYouTubeUrl(originalUrl);

      if (!videoUrl) return;

      const videoId = extractYouTubeId(videoUrl);

      if (!videoId) return;

      /*
       * Same thread + same video already downloading হলে
       * duplicate request prevent করবে।
       */
      const downloadKey = `${event.threadID}:${videoId}`;

      if (activeDownloads.has(downloadKey)) {
        return;
      }

      activeDownloads.add(downloadKey);

      let outputFile = null;

      try {
        const api = await getApi();

        const tempName = `autoyt-${Date.now()}-${crypto
          .randomBytes(5)
          .toString("hex")}.mp4`;

        outputFile = path.join(os.tmpdir(), tempName);

        let response;

        /*
         * First 360p try.
         * Smaller file হওয়ায় Messenger-এর জন্য safer।
         */
        try {
          response = await axios.post(
            `${api.yt}/download`,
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
              validateStatus: () => true
            }
          );

          /*
           * API JSON error দিলে 720p fallback করার আগে
           * stream response কিনা check করা হবে।
           */
          const contentType = String(
            response.headers?.["content-type"] || ""
          ).toLowerCase();

          if (
            response.status < 200 ||
            response.status >= 300 ||
            !(
              contentType.includes("video") ||
              contentType.includes("octet-stream") ||
              contentType.includes("application/mp4")
            )
          ) {
            throw new Error("360p download failed");
          }
        } catch {
          /*
           * 360p fail করলে 720p fallback।
           */
          response = await axios.post(
            `${api.yt}/download`,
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
              validateStatus: () => true
            }
          );

          const contentType = String(
            response.headers?.["content-type"] || ""
          ).toLowerCase();

          if (
            response.status < 200 ||
            response.status >= 300 ||
            !(
              contentType.includes("video") ||
              contentType.includes("octet-stream") ||
              contentType.includes("application/mp4")
            )
          ) {
            throw new Error("720p download failed");
          }
        }

        await pipeline(
          response.data,
          fs.createWriteStream(outputFile)
        );

        if (
          !fs.existsSync(outputFile) ||
          fs.statSync(outputFile).size < 1024
        ) {
          throw new Error("Downloaded video is empty or invalid");
        }

        await message.reply({
          body: "🎬 YouTube video:",
          attachment: fs.createReadStream(outputFile)
        });

        /*
         * Messenger attachment পাঠানোর পর কিছু সময় রেখে
         * temp file delete।
         */
        setTimeout(() => {
          try {
            if (outputFile && fs.existsSync(outputFile)) {
              fs.unlinkSync(outputFile);
            }
          } catch {}
        }, 60 * 1000);
      } catch (error) {
        /*
         * Auto command হওয়ায় failure হলে chat spam করবে না।
         * Console-এ useful error থাকবে।
         */
        console.error(
          "[autoyt] Download failed:",
          getErrorMessage(error)
        );

        try {
          if (outputFile && fs.existsSync(outputFile)) {
            fs.unlinkSync(outputFile);
          }
        } catch {}
      } finally {
        activeDownloads.delete(downloadKey);
      }
    } catch (error) {
      console.error(
        "[autoyt] Error:",
        getErrorMessage(error)
      );
    }
  }
};

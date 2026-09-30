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
 * ACTIVE DOWNLOADS
 * ========================================================= */

const activeDownloads = new Set();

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

  const res = await axios.get(
    CONFIG_URL,
    {
      timeout: 15000
    }
  );

  if (
    !res.data ||
    typeof res.data !== "object"
  ) {
    throw new Error(
      "Invalid API configuration."
    );
  }

  if (!res.data.yt) {
    throw new Error(
      "YT API not found in apiUrl.json."
    );
  }

  apiCache = res.data;
  apiCacheTime = now;

  return apiCache;
}

/* =========================================================
 * YOUTUBE URL DETECTOR
 * ========================================================= */

function extractYouTubeUrl(text) {
  if (!text) {
    return null;
  }

  const regex =
    /https?:\/\/(?:www\.)?(?:youtube\.com\/(?:watch\?v=|shorts\/|live\/)|youtu\.be\/)[^\s<>"']+/i;

  const match =
    text.match(regex);

  if (!match) {
    return null;
  }

  return match[0]
    .replace(
      /[)\]}>.,!?]+$/,
      ""
    )
    .trim();
}

/* =========================================================
 * NORMALIZE URL
 * ========================================================= */

function normalizeYouTubeUrl(url) {
  try {
    const parsed =
      new URL(url);

    parsed.hash = "";

    return parsed.toString();
  } catch {
    return url;
  }
}

/* =========================================================
 * ERROR MESSAGE
 * ========================================================= */

async function getErrorMessage(error) {
  try {
    if (error?.response?.data) {
      const data =
        error.response.data;

      if (typeof data === "string") {
        return data.slice(0, 500);
      }

      if (
        data &&
        typeof data === "object" &&
        typeof data.on === "function"
      ) {
        const chunks = [];

        for await (
          const chunk of data
        ) {
          chunks.push(chunk);
        }

        const text =
          Buffer
            .concat(chunks)
            .toString("utf8");

        if (text) {
          try {
            const json =
              JSON.parse(text);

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

      if (
        typeof data === "object"
      ) {
        return (
          data.detail ||
          data.error ||
          data.message ||
          JSON.stringify(data).slice(0, 500)
        );
      }
    }

    return (
      error?.message ||
      "Unknown error"
    );

  } catch {
    return (
      error?.message ||
      "Unknown error"
    );
  }
}

/* =========================================================
 * DOWNLOAD VIDEO
 * ========================================================= */

async function downloadVideo(
  url,
  quality,
  filePath
) {
  const api =
    await getApiUrls();

  const downloadUrl =
    `${api.yt}/download`;

  console.log(
    `[AUTOYT] Trying ${quality}p`
  );

  if (fs.existsSync(filePath)) {
    try {
      fs.unlinkSync(filePath);
    } catch {}
  }

  const response =
    await axios.post(
      downloadUrl,
      {
        url,
        quality: String(quality),
        audio_only: false
      },
      {
        responseType: "stream",

        timeout:
          10 * 60 * 1000,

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
      `API returned invalid content-type: ${
        contentType || "unknown"
      }`
    );
  }

  await pipeline(
    response.data,
    fs.createWriteStream(
      filePath
    )
  );

  if (
    !fs.existsSync(filePath)
  ) {
    throw new Error(
      "Video file was not created."
    );
  }

  const stat =
    fs.statSync(filePath);

  if (!stat.size) {
    throw new Error(
      "Downloaded video is empty."
    );
  }

  console.log(
    `[AUTOYT] ${quality}p success: ${
      (stat.size / 1024 / 1024).toFixed(2)
    } MB`
  );

  return stat;
}

/* =========================================================
 * MODULE
 * ========================================================= */

module.exports = {
  config: {
    name: "autoyt",
    version: "2.0",
    author: "Rakib",
    countDown: 0,
    role: 0,
    shortDescription:
      "Auto download YouTube videos",
    longDescription:
      "Automatically downloads YouTube videos when a YouTube link is sent.",
    category: "media"
  },

  /* =======================================================
   * COMMAND
   * ======================================================= */

  onStart: async function () {
    // No command needed.
  },

  /* =======================================================
   * AUTO CHAT
   * ======================================================= */

  onChat: async function ({
    event,
    message
  }) {
    let tempFile = null;

    try {
      const body =
        event.body || "";

      const youtubeUrl =
        extractYouTubeUrl(body);

      if (!youtubeUrl) {
        return;
      }

      const normalizedUrl =
        normalizeYouTubeUrl(
          youtubeUrl
        );

      /* =====================================================
       * DUPLICATE PROTECTION
       * ===================================================== */

      if (
        activeDownloads.has(
          normalizedUrl
        )
      ) {
        console.log(
          "[AUTOYT] Already downloading:",
          normalizedUrl
        );

        return;
      }

      activeDownloads.add(
        normalizedUrl
      );

      /* =====================================================
       * TEMP FILE
       * ===================================================== */

      tempFile =
        path.join(
          os.tmpdir(),
          `autoyt_${crypto
            .randomBytes(8)
            .toString("hex")}.mp4`
        );

      let selectedQuality = 360;
      let stat;

      try {
        /* ===================================================
         * 360P
         * =================================================== */

        try {
          stat =
            await downloadVideo(
              normalizedUrl,
              "360",
              tempFile
            );

          selectedQuality = 360;

        } catch (error360) {
          console.error(
            "[AUTOYT] 360p failed:",
            await getErrorMessage(
              error360
            )
          );

          /* ================================================
           * 720P FALLBACK
           * ================================================ */

          if (
            fs.existsSync(
              tempFile
            )
          ) {
            try {
              fs.unlinkSync(
                tempFile
              );
            } catch {}
          }

          stat =
            await downloadVideo(
              normalizedUrl,
              "720",
              tempFile
            );

          selectedQuality = 720;
        }

        /* ===================================================
         * FINAL CHECK
         * =================================================== */

        if (
          !stat ||
          !fs.existsSync(tempFile)
        ) {
          throw new Error(
            "Downloaded video is unavailable."
          );
        }

        const finalStat =
          fs.statSync(
            tempFile
          );

        if (!finalStat.size) {
          throw new Error(
            "Downloaded video is empty."
          );
        }

        /* ===================================================
         * SEND
         * =================================================== */

        await message.reply({
          body:
            `🎬 YouTube Video\n` +
            `🎞 Quality: ${selectedQuality}p\n` +
            `📦 Size: ${(finalStat.size / 1024 / 1024).toFixed(2)} MB`,

          attachment:
            fs.createReadStream(
              tempFile
            )
        });

      } catch (error) {
        console.error(
          "[AUTOYT DOWNLOAD ERROR]",
          await getErrorMessage(
            error
          )
        );

      } finally {
        /* ===================================================
         * CLEANUP
         * =================================================== */

        setTimeout(() => {
          try {
            if (
              tempFile &&
              fs.existsSync(
                tempFile
              )
            ) {
              fs.unlinkSync(
                tempFile
              );
            }
          } catch (error) {
            console.error(
              "[AUTOYT CLEANUP ERROR]",
              error.message
            );
          }
        }, 30000);
      }

    } catch (error) {
      console.error(
        "[AUTOYT ERROR]",
        error.message
      );

    } finally {
      const body =
        event?.body || "";

      const youtubeUrl =
        extractYouTubeUrl(body);

      if (youtubeUrl) {
        activeDownloads.delete(
          normalizeYouTubeUrl(
            youtubeUrl
          )
        );
      }
    }
  }
};

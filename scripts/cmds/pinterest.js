const axios = require("axios");
const fs = require("fs");
const path = require("path");

module.exports = {
  config: {
    name: "pinterest",
    aliases: ["pin"],
    version: "3.0",
    author: "Rakib",
    countDown: 5,
    role: 0,
    shortDescription: "Search images from Pinterest",
    category: "media",
    guide: "{pn} <query> - <amount (max 20)>"
  },

  onStart: async function ({ api, event, args }) {
    let loading = null;
    const downloadedFiles = [];

    try {
      // ─────────────────────────────
      // Input
      // ─────────────────────────────
      const input = args.join(" ").trim();

      if (!input) {
        return api.sendMessage(
          "📌 Usage:\npinterest cat - 5\npin anime girl - 10",
          event.threadID,
          event.messageID
        );
      }

      // শেষের "-" কে amount separator হিসেবে ধরবে
      const match = input.match(/^(.*?)\s*-\s*(\d+)\s*$/);

      let query;
      let limit;

      if (match) {
        query = match[1].trim();
        limit = parseInt(match[2], 10);
      } else {
        query = input;
        limit = 5;
      }

      if (!query) {
        return api.sendMessage(
          "❌ Please enter a search query.",
          event.threadID,
          event.messageID
        );
      }

      // Limit: 1-20
      if (!Number.isFinite(limit) || limit < 1) limit = 5;
      if (limit > 20) limit = 20;

      // ─────────────────────────────
      // Cache folder
      // ─────────────────────────────
      const cacheDir = path.join(__dirname, "cache");

      if (!fs.existsSync(cacheDir)) {
        fs.mkdirSync(cacheDir, { recursive: true });
      }

      // ─────────────────────────────
      // Loading message
      // ─────────────────────────────
      loading = await api.sendMessage(
        `⏳ Searching Pinterest for "${query}"...`,
        event.threadID
      );

      // ─────────────────────────────
      // Load API URL
      // ─────────────────────────────
      const apiList = await axios.get(
        "https://raw.githubusercontent.com/bdrakib6t9/HOON/main/apiUrl.json",
        {
          timeout: 15000
        }
      );

      const baseURL = apiList?.data?.pin;

      if (!baseURL || typeof baseURL !== "string") {
        throw new Error("Pinterest API URL not found in apiUrl.json");
      }

      // ─────────────────────────────
      // Pinterest API request
      // ─────────────────────────────
      const res = await axios.get(
        `${baseURL.replace(/\/$/, "")}/pinterest`,
        {
          params: {
            q: query,
            limit: limit
          },
          timeout: 30000
        }
      );

      if (
        !res.data ||
        res.data.status !== true ||
        !Array.isArray(res.data.data) ||
        res.data.data.length === 0
      ) {
        const reason =
          res.data?.error ||
          res.data?.message ||
          "No images found";

        return api.editMessage(
          `❌ Pinterest search failed!\n\nReason: ${reason}`,
          loading.messageID
        );
      }

      const images = res.data.data.slice(0, limit);

      // ─────────────────────────────
      // Download images
      // ─────────────────────────────
      for (let i = 0; i < images.length; i++) {
        const imageURL = images[i];

        if (
          typeof imageURL !== "string" ||
          !/^https?:\/\//i.test(imageURL)
        ) {
          console.log(`[Pinterest] Invalid URL skipped: ${imageURL}`);
          continue;
        }

        const filePath = path.join(
          cacheDir,
          `pin_${Date.now()}_${i}_${Math.random()
            .toString(36)
            .slice(2, 7)}.jpg`
        );

        try {
          const img = await downloadImage(imageURL);

          if (!img || !img.data || img.data.length === 0) {
            console.log(
              `[Pinterest] Empty image skipped: ${imageURL}`
            );
            continue;
          }

          const contentType = img.headers?.["content-type"] || "";

          if (
            contentType &&
            !contentType.toLowerCase().startsWith("image/")
          ) {
            console.log(
              `[Pinterest] Non-image response skipped: ${contentType}`
            );
            continue;
          }

          fs.writeFileSync(filePath, Buffer.from(img.data));

          downloadedFiles.push(filePath);

        } catch (err) {
          console.log(
            `[Pinterest] Image ${i + 1} failed:`,
            err.message
          );

          // একটা image fail করলে বাকিগুলো চলবে
          continue;
        }
      }

      // ─────────────────────────────
      // No valid downloads
      // ─────────────────────────────
      if (downloadedFiles.length === 0) {
        return api.editMessage(
          "❌ Images found, but all image downloads failed.",
          loading.messageID
        );
      }

      // ─────────────────────────────
      // Done
      // ─────────────────────────────
      await api.editMessage(
        `✅ Done | ${downloadedFiles.length}/${images.length} images`,
        loading.messageID
      );

      const attachments = downloadedFiles.map(file =>
        fs.createReadStream(file)
      );

      // ─────────────────────────────
      // Send
      // ─────────────────────────────
      return api.sendMessage(
        {
          attachment: attachments
        },
        event.threadID,
        () => {
          cleanup(downloadedFiles);
        }
      );

    } catch (err) {
      console.error("[Pinterest Command Error]", {
        message: err.message,
        status: err.response?.status,
        data: err.response?.data
      });

      cleanup(downloadedFiles);

      const status = err.response?.status;

      let errorMessage = "❌ Error fetching Pinterest images!";

      if (status === 403) {
        errorMessage += "\nPinterest/API denied the request (403).";
      } else if (status === 429) {
        errorMessage += "\nToo many requests. Try again later (429).";
      } else if (err.code === "ECONNABORTED") {
        errorMessage += "\nRequest timed out.";
      } else {
        errorMessage += `\n${err.message}`;
      }

      try {
        if (loading?.messageID) {
          return api.editMessage(
            errorMessage,
            loading.messageID
          );
        }
      } catch {}

      return api.sendMessage(
        errorMessage,
        event.threadID,
        event.messageID
      );
    }
  }
};


// ═══════════════════════════════════
// Download image with retry
// ═══════════════════════════════════

async function downloadImage(url, retries = 3) {
  let lastError;

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      return await axios.get(url, {
        responseType: "arraybuffer",
        timeout: 20000,

        maxContentLength: 15 * 1024 * 1024,
        maxBodyLength: 15 * 1024 * 1024,

        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) " +
            "AppleWebKit/537.36 (KHTML, like Gecko) " +
            "Chrome/120.0.0.0 Safari/537.36",

          "Referer": "https://www.pinterest.com/",
          "Accept": "image/avif,image/webp,image/apng,image/*,*/*;q=0.8"
        }
      });

    } catch (err) {
      lastError = err;

      console.log(
        `[Pinterest] Download attempt ${attempt}/${retries} failed: ${err.message}`
      );

      if (attempt < retries) {
        await sleep(1000 * attempt);
      }
    }
  }

  throw lastError;
}


// ═══════════════════════════════════
// Cleanup
// ═══════════════════════════════════

function cleanup(files) {
  for (const file of files) {
    try {
      if (fs.existsSync(file)) {
        fs.unlinkSync(file);
      }
    } catch (err) {
      console.log(
        `[Pinterest] Cleanup failed: ${err.message}`
      );
    }
  }
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
          }

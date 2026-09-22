const axios = require("axios");
const fs = require("fs");
const path = require("path");

module.exports = {
  config: {
    name: "pinterest",
    aliases: ["pin"],
    version: "4.0",
    author: "Rakib",
    countDown: 5,
    role: 0,
    shortDescription: "Search random images from Pinterest",
    category: "media",
    guide: "{pn} <query> - <amount (max 20)>"
  },

  onStart: async function ({ api, event, args }) {
    let loading = null;
    const downloadedFiles = [];

    try {
      // ═══════════════════════════════════
      // INPUT
      // ═══════════════════════════════════

      const input = args.join(" ").trim();

      if (!input) {
        return api.sendMessage(
          "📌 Usage:\npinterest cat - 5\npin anime girl - 10",
          event.threadID,
          event.messageID
        );
      }

      // Last "-" = amount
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

      // ═══════════════════════════════════
      // LIMIT
      // ═══════════════════════════════════

      if (!Number.isFinite(limit) || limit < 1) {
        limit = 5;
      }

      if (limit > 20) {
        limit = 20;
      }

      // API থেকে বেশি image চাইব
      // যাতে কিছু download fail হলেও replacement থাকে
      const fetchLimit = Math.min(
        Math.max(limit * 2, 10),
        20
      );

      // ═══════════════════════════════════
      // CACHE DIRECTORY
      // ═══════════════════════════════════

      const cacheDir = path.join(__dirname, "cache");

      if (!fs.existsSync(cacheDir)) {
        fs.mkdirSync(cacheDir, {
          recursive: true
        });
      }

      // ═══════════════════════════════════
      // LOADING
      // ═══════════════════════════════════

      loading = await api.sendMessage(
        `⏳ Searching Pinterest for "${query}"...`,
        event.threadID
      );

      // ═══════════════════════════════════
      // API URL
      // ═══════════════════════════════════

      const apiList = await axios.get(
        "https://raw.githubusercontent.com/bdrakib6t9/HOON/main/apiUrl.json",
        {
          timeout: 15000
        }
      );

      const baseURL = apiList?.data?.pin;

      if (
        !baseURL ||
        typeof baseURL !== "string"
      ) {
        throw new Error(
          "Pinterest API URL not found in apiUrl.json"
        );
      }

      // ═══════════════════════════════════
      // PINTEREST API
      // ═══════════════════════════════════

      const res = await axios.get(
        `${baseURL.replace(/\/$/, "")}/pinterest`,
        {
          params: {
            q: query,
            limit: fetchLimit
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

      // ═══════════════════════════════════
      // UNIQUE IMAGE URLS
      // ═══════════════════════════════════

      const images = [
        ...new Set(
          res.data.data.filter(
            url =>
              typeof url === "string" &&
              /^https?:\/\//i.test(url)
          )
        )
      ];

      if (images.length === 0) {
        return api.editMessage(
          "❌ No valid Pinterest image URLs found.",
          loading.messageID
        );
      }

      // ═══════════════════════════════════
      // RANDOMIZE
      // ═══════════════════════════════════

      shuffle(images);

      console.log(
        `[Pinterest] "${query}" → ${images.length} candidates for ${limit} images`
      );

      // ═══════════════════════════════════
      // DOWNLOAD
      //
      // একসাথে কয়েকটা download হবে
      // ═══════════════════════════════════

      let successCount = 0;

      for (
        let i = 0;
        i < images.length &&
        successCount < limit;
        i++
      ) {
        const imageURL = images[i];

        try {
          const img =
            await downloadImage(imageURL);

          if (
            !img ||
            !img.data ||
            img.data.length === 0
          ) {
            console.log(
              `[Pinterest] Empty image skipped: ${imageURL}`
            );
            continue;
          }

          const contentType =
            img.headers?.["content-type"] || "";

          // Content-Type থাকলে image হতে হবে
          if (
            contentType &&
            !contentType
              .toLowerCase()
              .startsWith("image/")
          ) {
            console.log(
              `[Pinterest] Non-image skipped: ${contentType}`
            );
            continue;
          }

          // ═════════════════════════════
          // FILE EXTENSION
          // ═════════════════════════════

          const extension =
            getImageExtension(
              contentType,
              imageURL
            );

          const filePath = path.join(
            cacheDir,
            `pin_${Date.now()}_${successCount}_${Math.random()
              .toString(36)
              .slice(2, 8)}.${extension}`
          );

          fs.writeFileSync(
            filePath,
            Buffer.from(img.data)
          );

          downloadedFiles.push(
            filePath
          );

          successCount++;

          console.log(
            `[Pinterest] Downloaded ${successCount}/${limit}`
          );

        } catch (err) {
          console.log(
            `[Pinterest] Image ${i + 1} failed: ${err.message}`
          );

          // এই image বাদ দিয়ে পরেরটা try
          continue;
        }
      }

      // ═══════════════════════════════════
      // NO VALID DOWNLOAD
      // ═══════════════════════════════════

      if (
        downloadedFiles.length === 0
      ) {
        return api.editMessage(
          "❌ Images found, but image downloads failed.",
          loading.messageID
        );
      }

      // ═══════════════════════════════════
      // STATUS
      // ═══════════════════════════════════

      await api.editMessage(
        `✅ Done | ${downloadedFiles.length}/${limit} images`,
        loading.messageID
      );

      // ═══════════════════════════════════
      // ATTACHMENTS
      // ═══════════════════════════════════

      const attachments =
        downloadedFiles.map(file =>
          fs.createReadStream(file)
        );

      // ═══════════════════════════════════
      // SEND
      // ═══════════════════════════════════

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
      console.error(
        "[Pinterest Command Error]",
        {
          message: err.message,
          status: err.response?.status,
          data: err.response?.data
        }
      );

      cleanup(downloadedFiles);

      const status =
        err.response?.status;

      let errorMessage =
        "❌ Error fetching Pinterest images!";

      if (status === 403) {
        errorMessage +=
          "\nPinterest/API denied the request (403).";
      }

      else if (status === 429) {
        errorMessage +=
          "\nToo many requests. Try again later (429).";
      }

      else if (
        err.code === "ECONNABORTED"
      ) {
        errorMessage +=
          "\nRequest timed out.";
      }

      else {
        errorMessage +=
          `\n${err.message}`;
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


// ═══════════════════════════════════════
// DOWNLOAD IMAGE
// ═══════════════════════════════════════

async function downloadImage(
  url,
  retries = 2
) {
  let lastError;

  for (
    let attempt = 1;
    attempt <= retries;
    attempt++
  ) {
    try {
      return await axios.get(
        url,
        {
          responseType:
            "arraybuffer",

          timeout: 20000,

          maxContentLength:
            15 * 1024 * 1024,

          maxBodyLength:
            15 * 1024 * 1024,

          headers: {
            "User-Agent":
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) " +
              "AppleWebKit/537.36 (KHTML, like Gecko) " +
              "Chrome/120.0.0.0 Safari/537.36",

            "Referer":
              "https://www.pinterest.com/",

            "Accept":
              "image/avif,image/webp,image/apng,image/*,*/*;q=0.8"
          }
        }
      );

    } catch (err) {
      lastError = err;

      console.log(
        `[Pinterest] Download attempt ${attempt}/${retries} failed: ${err.message}`
      );

      if (
        attempt < retries
      ) {
        await sleep(
          800 * attempt
        );
      }
    }
  }

  throw lastError;
}


// ═══════════════════════════════════════
// GET IMAGE EXTENSION
// ═══════════════════════════════════════

function getImageExtension(
  contentType,
  url
) {
  const type =
    contentType.toLowerCase();

  if (
    type.includes("png")
  ) {
    return "png";
  }

  if (
    type.includes("webp")
  ) {
    return "webp";
  }

  if (
    type.includes("gif")
  ) {
    return "gif";
  }

  if (
    type.includes("jpeg") ||
    type.includes("jpg")
  ) {
    return "jpg";
  }

  // URL থেকে extension
  const match =
    url.match(
      /\.(jpg|jpeg|png|webp|gif)(?:\?|$)/i
    );

  if (match) {
    return match[1].toLowerCase();
  }

  return "jpg";
}


// ═══════════════════════════════════════
// SHUFFLE
// ═══════════════════════════════════════

function shuffle(array) {
  for (
    let i = array.length - 1;
    i > 0;
    i--
  ) {
    const j =
      Math.floor(
        Math.random() * (i + 1)
      );

    [
      array[i],
      array[j]
    ] = [
      array[j],
      array[i]
    ];
  }

  return array;
}


// ═══════════════════════════════════════
// CLEANUP
// ═══════════════════════════════════════

function cleanup(files) {
  for (const file of files) {
    try {
      if (
        fs.existsSync(file)
      ) {
        fs.unlinkSync(file);
      }
    } catch (err) {
      console.log(
        `[Pinterest] Cleanup failed: ${err.message}`
      );
    }
  }
}


// ═══════════════════════════════════════
// SLEEP
// ═══════════════════════════════════════

function sleep(ms) {
  return new Promise(
    resolve => setTimeout(resolve, ms)
  );
}

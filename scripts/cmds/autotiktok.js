const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");

const RAW_API =
  "https://raw.githubusercontent.com/bdrakib6t9/HOON/main/apiUrl.json";

const recentLinks = new Set();


// ========================================
// GET API BASE URL
// ========================================

async function getBaseUrl() {
  const { data } = await axios.get(RAW_API, {
    timeout: 15000
  });

  if (!data?.tik) {
    throw new Error("TikTok API URL not found.");
  }

  return String(data.tik).replace(/\/+$/, "");
}


// ========================================
// GET TIKTOK VIDEO INFO
// ========================================

async function getTikTokInfo(baseUrl, link) {
  const url =
    `${baseUrl}/video?url=${encodeURIComponent(link)}`;

  const response = await axios.get(url, {
    timeout: 60000,
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 " +
        "(KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36"
    }
  });

  const data = response.data;

  if (!data?.success) {
    throw new Error(
      data?.error ||
      "TikTok video information পাওয়া যায়নি।"
    );
  }

  return data;
}


// ========================================
// DOWNLOAD TIKTOK
// ========================================

async function downloadTikTok(link, message, api, event) {
  if (!link) {
    return message.reply(
      "❌ | Invalid TikTok link."
    );
  }

  if (recentLinks.has(link)) {
    return;
  }

  let wait = null;
  let filePath = null;

  try {
    recentLinks.add(link);

    // ========================================
    // WAIT MESSAGE
    // ========================================

    wait = await message.reply(
      "⏳ | 𝗧𝗘𝗦𝗦𝗔 𝗕𝗢𝗧\n\n" +
      "টিকটক ভিডিওটি প্রসেস হচ্ছে, অনুগ্রহ করে অপেক্ষা করুন..."
    );


    // ========================================
    // API BASE URL
    // ========================================

    const baseUrl = await getBaseUrl();

    console.log(
      `🔎 TikTok API: ${link}`
    );


    // ========================================
    // GET VIDEO INFO
    // ========================================

    const data = await getTikTokInfo(
      baseUrl,
      link
    );


    // ========================================
    // METADATA
    // ========================================

    const author =
      data.author ||
      data.author?.nickname ||
      "Unknown";

    const description =
      data.desc ||
      data.description ||
      "TikTok Video";

    const videoId =
      data.id ||
      "Unknown";

    const duration =
      data.duration || 0;


    // ========================================
    // DOWNLOAD URL
    // ========================================
    //
    // IMPORTANT:
    // Current API uses:
    // /download?url=...
    //
    // So we don't directly download TikTok CDN.
    // This avoids the previous 403 problem.
    //

    const downloadUrl =
      `${baseUrl}/download?url=${encodeURIComponent(link)}`;


    // ========================================
    // CACHE DIRECTORY
    // ========================================

    const cache =
      path.join(__dirname, "cache");

    await fs.ensureDir(cache);


    // ========================================
    // TEMP FILE
    // ========================================

    filePath = path.join(
      cache,
      `tiktok_${Date.now()}_${Math.random()
        .toString(36)
        .slice(2, 8)}.mp4`
    );


    // ========================================
    // DOWNLOAD FROM OUR API
    // ========================================

    console.log(
      `⬇️ Downloading TikTok: ${link}`
    );

    const response = await axios({
      url: downloadUrl,
      method: "GET",
      responseType: "stream",

      timeout: 300000,

      maxContentLength: Infinity,
      maxBodyLength: Infinity,

      headers: {
        "User-Agent":
          "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 " +
          "(KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",

        "Accept":
          "video/mp4,video/*,*/*;q=0.8"
      }
    });


    // ========================================
    // SAVE FILE
    // ========================================

    const writer =
      fs.createWriteStream(filePath);

    response.data.pipe(writer);

    await new Promise((resolve, reject) => {

      writer.on(
        "finish",
        resolve
      );

      writer.on(
        "error",
        reject
      );

      response.data.on(
        "error",
        reject
      );

    });


    // ========================================
    // CHECK FILE
    // ========================================

    if (
      !fs.existsSync(filePath)
    ) {
      throw new Error(
        "Downloaded video file পাওয়া যায়নি।"
      );
    }

    const fileSize =
      fs.statSync(filePath).size;

    if (fileSize <= 0) {
      throw new Error(
        "Downloaded video file is empty."
      );
    }


    console.log(
      `✅ TikTok downloaded: ${filePath}`
    );

    console.log(
      `📦 File size: ${(fileSize / 1024 / 1024).toFixed(2)} MB`
    );


    // ========================================
    // REMOVE WAIT MESSAGE
    // ========================================

    if (wait?.messageID) {
      await message.unsend(
        wait.messageID,
        event.threadID
      ).catch(() => {});
    }


    // ========================================
    // SEND VIDEO
    // ========================================

    return message.reply(
      {
        body:
          `🚀 𝗧𝗘𝗦𝗦𝗔 𝗕𝗢𝗧 𝗔𝘂𝘁𝗼-𝗗𝗼𝘄𝗻𝗹𝗼𝗮𝗱𝗲𝗿\n\n` +

          `✅ ভিডিও সফলভাবে ডাউনলোড হয়েছে!\n\n` +

          `👤 𝗔𝘂𝘁𝗵𝗼𝗿:\n` +
          `${author}\n\n` +

          `🎬 𝗖𝗮𝗽𝘁𝗶𝗼𝗻:\n` +
          `${description}\n\n` +

          `🆔 𝗩𝗶𝗱𝗲𝗼 𝗜𝗗:\n` +
          `${videoId}\n\n` +

          `⏱️ 𝗗𝘂𝗿𝗮𝘁𝗶: ${duration}s\n` +

          `⚡ 𝗪𝗮𝘁𝗲𝗿𝗺𝗮𝗿𝗸: ❌\n` +
          `📥 𝗤𝘂𝗮𝗹𝗶𝘁𝘆: HD / Original\n\n` +

          `━━━━━━━━━━━━━━━━━━\n` +
          `💙 Powered By 𝗧𝗘𝗦𝗦𝗔 𝗕𝗢𝗧`,

        attachment:
          fs.createReadStream(filePath)
      },

      () => {

        if (
          filePath &&
          fs.existsSync(filePath)
        ) {
          fs.unlink(filePath)
            .catch(() => {});
        }

      }
    );

  } catch (err) {

    console.error(
      "TikTok Auto Downloader Error:",
      err
    );


    // ========================================
    // DELETE TEMP FILE
    // ========================================

    if (
      filePath &&
      fs.existsSync(filePath)
    ) {
      await fs.unlink(filePath)
        .catch(() => {});
    }


    // ========================================
    // REMOVE WAIT
    // ========================================

    if (wait?.messageID) {
      await message.unsend(
        wait.messageID,
        event.threadID
      ).catch(() => {});
    }


    // ========================================
    // ERROR MESSAGE
    // ========================================

    return message.reply(
      "❌ | টিকটক ভিডিও ডাউনলোড করতে সমস্যা হয়েছে।\n\n" +
      `⚠️ | ${err.message}`
    );

  } finally {

    // ========================================
    // RELEASE LINK LOCK
    // ========================================

    setTimeout(() => {
      recentLinks.delete(link);
    }, 30000);

  }
}


// ========================================
// MODULE
// ========================================

module.exports = {

  config: {

    name: "autotiktok",

    aliases: [],

    version: "3.0",

    author: "Rakib Hasan",

    role: 0,

    category: "media",

    shortDescription:
      "Auto TikTok Downloader",

    longDescription:
      "Automatically download TikTok videos using Rakib TikTok API",

    guide:
      "{pn} <tiktok link>",

    countDown: 5
  },


  // ========================================
  // COMMAND
  // ========================================

  onStart: async function ({
    message,
    args,
    api,
    event
  }) {

    if (!args?.[0]) {

      return message.reply(
        "⚠️ | দয়া করে একটি টিকটক ভিডিও লিঙ্ক দিন।"
      );

    }


    const link =
      args[0].trim();


    // ========================================
    // VALIDATE TIKTOK URL
    // ========================================

    if (
      !/^https?:\/\/(?:www\.|m\.|vt\.|vm\.)?tiktok\.com\/[^\s]+/i.test(
        link
      )
    ) {

      return message.reply(
        "❌ | ইনভ্যালিড টিকটক লিঙ্ক।"
      );

    }


    return downloadTikTok(
      link,
      message,
      api,
      event
    );

  },


  // ========================================
  // AUTO DETECT
  // ========================================

  onChat: async function ({
    event,
    message,
    api
  }) {

    if (
      typeof event.body !== "string"
    ) {
      return;
    }


    // ========================================
    // IGNORE BOT MESSAGE
    // ========================================

    if (
      typeof api.getCurrentUserID ===
        "function" &&

      event.senderID ==
        api.getCurrentUserID()
    ) {

      return;

    }


    // ========================================
    // FIND TIKTOK URL
    // ========================================

    const match =
      event.body.match(
        /https?:\/\/(?:www\.|m\.|vt\.|vm\.)?tiktok\.com\/[^\s]+/i
      );


    if (!match) {
      return;
    }


    return downloadTikTok(
      match[0],
      message,
      api,
      event
    );

  }

};

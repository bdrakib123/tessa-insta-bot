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

  return data.tik.replace(/\/+$/, "");
}


// ========================================
// DOWNLOAD TIKTOK
// ========================================

async function downloadTikTok(link, message, api, event) {
  if (!link) {
    return message.reply("❌ | Invalid TikTok link.");
  }

  if (recentLinks.has(link)) {
    return;
  }

  let wait;
  let filePath;

  try {
    recentLinks.add(link);

    wait = await message.reply(
      "⏳ | 𝗧𝗘𝗦𝗦𝗔 𝗕𝗢𝗧\n\n" +
      "টিকটক ভিডিওটি প্রসেস হচ্ছে, অনুগ্রহ করে অপেক্ষা করুন..."
    );

    // ========================================
    // GET API
    // ========================================

    const baseUrl = await getBaseUrl();

    const apiUrl =
      `${baseUrl}/api/tiktok?url=${encodeURIComponent(link)}`;

    const response = await axios.get(apiUrl, {
      timeout: 60000
    });

    const result = response.data;

    if (!result?.status) {
      if (wait?.messageID) {
        await message.unsend(
          wait.messageID,
          event.threadID
        ).catch(() => {});
      }

      return message.reply(
        "❌ | দুঃখিত, ভিডিওটি প্রসেস করা সম্ভব হয়নি।"
      );
    }

    // ========================================
    // NEW API RESPONSE
    // ========================================

    const data = result;

    const author =
      data.author?.nickname || "Unknown";

    const description =
      data.description || "TikTok Video";

    // HD first, SD fallback
    const videoUrl =
      data.video?.hd ||
      data.video?.sd ||
      data.video?.watermark;

    if (!videoUrl) {
      if (wait?.messageID) {
        await message.unsend(
          wait.messageID,
          event.threadID
        ).catch(() => {});
      }

      return message.reply(
        "❌ | ভিডিও ফাইলটি খুঁজে পাওয়া যায়নি।"
      );
    }

    // ========================================
    // CACHE DIRECTORY
    // ========================================

    const cache = path.join(__dirname, "cache");

    await fs.ensureDir(cache);

    filePath = path.join(
      cache,
      `tiktok_${Date.now()}_${Math.random()
        .toString(36)
        .slice(2, 8)}.mp4`
    );

    // ========================================
    // DOWNLOAD VIDEO
    // ========================================

    console.log(`⬇️ Downloading TikTok: ${link}`);

    const stream = await axios({
      url: videoUrl,
      method: "GET",
      responseType: "stream",
      timeout: 300000,
      maxContentLength: Infinity,
      maxBodyLength: Infinity,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 " +
          "(KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",
        "Referer": "https://www.tiktok.com/"
      }
    });

    const writer = fs.createWriteStream(filePath);

    stream.data.pipe(writer);

    await new Promise((resolve, reject) => {
      writer.on("finish", resolve);
      writer.on("error", reject);
      stream.data.on("error", reject);
    });

    // ========================================
    // CHECK FILE
    // ========================================

    if (
      !fs.existsSync(filePath) ||
      fs.statSync(filePath).size === 0
    ) {
      throw new Error("Downloaded video file is empty.");
    }

    console.log(
      `✅ TikTok downloaded: ${filePath}`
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

          `⚡ 𝗪𝗮𝘁𝗲𝗿𝗺𝗮𝗿𝗸: ❌\n` +
          `📥 𝗤𝘂𝗮𝗹𝗶𝘁𝘆: HD / Original\n\n` +

          `━━━━━━━━━━━━━━━━━━\n` +
          `💙 Powered By 𝗧𝗘𝗦𝗦𝗔 𝗕𝗢𝗧`,

        attachment: fs.createReadStream(filePath)
      },

      () => {
        if (filePath && fs.existsSync(filePath)) {
          fs.unlink(filePath).catch(() => {});
        }
      }
    );

  } catch (err) {
    console.error("TikTok Auto Downloader Error:", err);

    if (filePath && fs.existsSync(filePath)) {
      await fs.unlink(filePath).catch(() => {});
    }

    if (wait?.messageID) {
      await message.unsend(
        wait.messageID,
        event.threadID
      ).catch(() => {});
    }

    return message.reply(
      "❌ | টিকটক ভিডিও ডাউনলোড করতে সমস্যা হয়েছে।\n\n" +
      `⚠️ | ${err.message}`
    );

  } finally {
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

    version: "2.0",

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

    if (!args[0]) {
      return message.reply(
        "⚠️ | দয়া করে একটি টিকটক ভিডিও লিঙ্ক দিন।"
      );
    }

    const link = args[0].trim();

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

    if (typeof event.body !== "string") {
      return;
    }

    // Ignore bot's own messages
    if (
      typeof api.getCurrentUserID === "function" &&
      event.senderID == api.getCurrentUserID()
    ) {
      return;
    }

    const match = event.body.match(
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

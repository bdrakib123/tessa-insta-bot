const axios = require("axios");
const fs = require("fs");
const path = require("path");

async function getAvatarUrl(uid) {
  if (!uid) return null;

  try {
    uid = String(uid).trim();

    const cacheDir = path.join(__dirname, "..", "cache");

    if (!fs.existsSync(cacheDir)) {
      fs.mkdirSync(cacheDir, { recursive: true });
    }

    // একই UID-এর জন্য একই file
    const filePath = path.join(
      cacheDir,
      `avatar_${uid}.jpg`
    );

    // Cache bypass
    const cacheBust =
      `${Date.now()}_${Math.random().toString(36).slice(2)}`;

    const url =
      "https://rakib-api.vercel.app/api/fb-avatar";

    console.log(`🖼️ Fetching fresh avatar: ${uid}`);

    const res = await axios.get(url, {
      params: {
        uid,
        apikey: "rakib69",
        cb: cacheBust
      },

      responseType: "arraybuffer",

      timeout: 30000,

      headers: {
        "Cache-Control": "no-cache, no-store, max-age=0",
        "Pragma": "no-cache",
        "Expires": "0"
      }
    });

    if (!res.data || !res.data.length) {
      throw new Error("Empty avatar response");
    }

    // পুরোনো file থাকলে replace হবে
    fs.writeFileSync(filePath, res.data);

    console.log(
      `✅ Avatar updated: ${filePath} (${res.data.length} bytes)`
    );

    return filePath;

  } catch (err) {
    console.error(
      "❌ fbAvatar API error:",
      err.message
    );

    return null;
  }
}

module.exports = {
  getAvatarUrl
};

const axios = require("axios");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const API_KEY = String(process.env.SIMMA_API_KEY || process.env.RAKIB_API_KEY || "").trim();

async function getAvatarUrl(uid) {
  if (!uid || !API_KEY) return null;

  let temporaryPath = null;
  try {
    uid = String(uid).trim();
    if (!/^\d+$/.test(uid)) {
      return null;
    }

    const cacheDir = path.join(__dirname, "..", "cache");
    await fs.promises.mkdir(cacheDir, { recursive: true });
    const filePath = path.join(
      cacheDir,
      `avatar_${uid}.jpg`
    );

    // Cache bypass
    const cacheBust =
      `${Date.now()}_${Math.random().toString(36).slice(2)}`;

    const url =
      "https://rakib-api.vercel.app/api/fb-avatar";

    const res = await axios.get(url, {
      params: {
        uid,
        apikey: API_KEY,
        cb: cacheBust
      },

      responseType: "arraybuffer",

      timeout: 30000,
      maxContentLength: 10 * 1024 * 1024,

      headers: {
        "Cache-Control": "no-cache, no-store, max-age=0",
        "Pragma": "no-cache",
        "Expires": "0"
      }
    });

    const imageBuffer = Buffer.from(res.data || []);
    if (!imageBuffer.length) {
      throw new Error("Empty avatar response");
    }

    temporaryPath = `${filePath}.${process.pid}.${crypto.randomUUID()}.tmp`;
    await fs.promises.writeFile(temporaryPath, imageBuffer, { flag: "wx" });
    await fs.promises.rename(temporaryPath, filePath);
    temporaryPath = null;

    return filePath;

  } catch (err) {
    console.error("Avatar API error:", err?.message || String(err));
    return null;
  } finally {
    if (temporaryPath) {
      try {
        await fs.promises.unlink(temporaryPath);
      } catch (error) {
        if (error.code !== "ENOENT") {
          console.error("Avatar temporary-file cleanup failed:", error.message);
        }
      }
    }
  }
}

module.exports = {
  getAvatarUrl
};

const axios = require("axios");

let cachedUid = null;
let ownerRequest = null;

async function loadOwner() {
  if (cachedUid) return cachedUid;
  if (ownerRequest) return ownerRequest;

  ownerRequest = (async () => {
    try {
      const res = await axios.get(
        "https://raw.githubusercontent.com/bdrakib123/bot-api-base/main/config/ownerUid.js",
        { timeout: 10000 }
      );
      const match = res.data.match(/const\s+ownerUid\s*=\s*(\[[\s\S]*?\])\s*;\s*module\.exports\s*=\s*\{\s*ownerUid\s*\}\s*;?/);
      if (!match)
        throw new Error("Owner UID data has an unexpected format");

      const ownerUIDs = JSON.parse(match[1]);
      if (!Array.isArray(ownerUIDs) || !ownerUIDs.every(uid => typeof uid === "string" && /^\d+$/.test(uid)))
        throw new Error("Owner UID data is invalid");

      cachedUid = ownerUIDs;
      return cachedUid;
    } catch (err) {
      console.error("Owner UID load error:", err.message);
      return null;
    } finally {
      ownerRequest = null;
    }
  })();

  return ownerRequest;
}

module.exports = { loadOwner };

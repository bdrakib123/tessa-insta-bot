const { resolveTarget } = require("../../bot/utils/igTarget");
const { formatProfileCard } = require("../../bot/utils/igProfile");

module.exports = {
  config: {
    name: "userinfo",
    aliases: ["spy", "iginfo"],
    version: "5.0",
    author: "Hoon / Instagram port",
    countDown: 5,
    role: 0,
    shortDescription: "Show Instagram profile information",
    longDescription: "Show the Instagram profile details available to the logged-in account.",
    category: "utility",
    guide: "{pn} [@username / Instagram profile link] or reply to a DM"
  },

  onStart: async function ({ api, event, args, message }) {
    try {
      const target = await resolveTarget({ api, event, args });
      if (!target) return message.reply("❌ Instagram user পাওয়া যায়নি।");

      let profile = null;
      if (typeof api.getUserProfile === "function") {
        profile = await api.getUserProfile(target);
      } else if (typeof api.getUserInfoV2 === "function") {
        const result = await api.getUserInfoV2(target);
        profile = result?.[String(target)] || result?.[Object.keys(result || {})[0]] || null;
      }

      if (!profile) {
        return message.reply("⚠️ Instagram profile পাওয়া যায়নি। ওই account-এর DM আগে open করে আবার চেষ্টা করো।");
      }

      const card = formatProfileCard(profile);
      return message.reply(card || "⚠️ Profile information পাওয়া যায়নি।");
    } catch (error) {
      console.error("[USERINFO] Instagram profile error:", error?.message || error);
      return message.reply("❌ Instagram profile load করা যায়নি। পরে আবার চেষ্টা করো।");
    }
  }
};

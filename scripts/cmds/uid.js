const { resolveTarget } = require("../../bot/utils/igTarget");

module.exports = {
  config: {
    name: "uid",
    version: "2.0",
    author: "Hoon / Instagram port",
    countDown: 5,
    role: 0,
    description: { en: "Show an Instagram user's ID and username" },
    category: "info",
    guide: { en: "{pn} [@username / Instagram profile link] or reply to a DM" }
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

      const id = String(profile?.id || profile?.pk || target);
      const username = profile?.username ? "@" + profile.username : "Not available";
      const name = profile?.name || profile?.fullName || "Not available";

      return message.reply(
        "╭─ INSTAGRAM USER ─╮\n" +
        "│ Name: " + name + "\n" +
        "│ Username: " + username + "\n" +
        "│ ID: " + id + "\n" +
        "╰─────────────────╯"
      );
    } catch (error) {
      console.error("[UID] Instagram lookup failed:", error?.message || error);
      return message.reply("❌ Instagram profile পাওয়া যায়নি। Username বা DM reply দিয়ে আবার চেষ্টা করো।");
    }
  }
};

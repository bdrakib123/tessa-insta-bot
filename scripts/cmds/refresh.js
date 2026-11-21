module.exports = {
  config: {
    name: "refresh",
    version: "5.0",
    author: "Hoon / Instagram port",
    countDown: 10,
    role: 0,
    description: { en: "Refresh an Instagram DM user's profile data" },
    category: "utility",
    guide: { en: "{pn} user [userID / @username / reply]" }
  },

  onStart: async function ({ args, event, message, usersData }) {
    const type = String(args[0] || "user").toLowerCase();
    if (type !== "user") {
      return message.reply(
        "⚠️ Instagram port supports user profile refresh only.\n" +
        "Use: refresh user [userID] or reply to a DM with: refresh user"
      );
    }

    let targetID = String(event.senderID || "");
    if (event.messageReply?.senderID) {
      targetID = String(event.messageReply.senderID);
    } else if (event.mentions && Object.keys(event.mentions).length) {
      targetID = String(Object.keys(event.mentions)[0]);
    } else if (args[1]) {
      targetID = String(args[1]).replace(/^@/, "");
    }

    if (!targetID) return message.reply("❌ Instagram user ID পাওয়া যায়নি।");

    try {
      await usersData.refreshInfo(targetID);
      const freshUser = await usersData.get(targetID);
      const name = String(freshUser?.name || "Unknown user");
      return message.reply(
        "✅ Instagram profile cache refreshed.\n" +
        "👤 Name: " + name + "\n" +
        "🆔 User ID: " + targetID + "\n\n" +
        "ℹ️ Instagram profile fields depend on what the current session can access."
      );
    } catch (error) {
      console.error("[REFRESH] Instagram user refresh failed:", error?.message || error);
      return message.reply("❌ Instagram user profile refresh করা যায়নি।");
    }
  }
};

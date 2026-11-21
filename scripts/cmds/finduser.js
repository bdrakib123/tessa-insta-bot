const { hasCurrentUserPermission } = require("../utils/rolePermissions");

module.exports = {
  config: {
    name: "finduser",
    aliases: ["searchuser"],
    version: "2.0",
    author: "Hoon / Instagram port",
    countDown: 5,
    role: 2,
    category: "owner",
    shortDescription: { en: "Search users known to this Instagram bot" },
    longDescription: { en: "Search the fresh Instagram DM user database by display name or username." },
    guide: { en: "{pn} <name or username>" }
  },

  onStart: async function ({ usersData, message, args, event }) {
    try {
      if (!hasCurrentUserPermission(event.senderID, 2, event.threadID)) {
        return message.reply("❌ | You don't have permission.");
      }

      const keyword = args.join(" ").trim().toLowerCase();
      if (!keyword) return message.reply("❌ | Please provide a name or username.\nExample: finduser rakib");

      const allUsers = await usersData.getAll();
      if (!Array.isArray(allUsers)) {
        return message.reply("❌ | Failed to load Instagram user database.");
      }

      const matches = allUsers.filter((user) => {
        if (!user) return false;
        const name = String(user.name || user.fullName || user.full_name || "").toLowerCase();
        const username = String(user.username || user.instagramUsername || "").toLowerCase();
        const id = String(user.userID || user.uid || user.id || "");
        return name.includes(keyword) || username.includes(keyword) || id.includes(keyword);
      }).slice(0, 30);

      if (!matches.length) return message.reply("🔎 No matching Instagram user found in the bot's DM database.");

      let output = "╭────『 INSTAGRAM USER SEARCH 』────╮\n";
      output += "│ Search: " + keyword + "\n";
      output += "│ Found: " + matches.length + "\n";
      output += "╰─────────────────────────────────╯\n\n";

      matches.forEach((user, index) => {
        const name = user.name || user.fullName || user.full_name || "Unknown";
        const username = user.username || user.instagramUsername || "Not saved";
        const id = user.userID || user.uid || user.id || "Unknown";
        output += (index + 1) + ". " + name + "\n   @" + String(username).replace(/^@/, "") + "\n   ID: " + id + "\n\n";
      });

      output += "ℹ️ শুধু bot-এর DM database-এ থাকা user-দের দেখানো হয়েছে।";
      return message.reply(output);
    } catch (error) {
      console.error("[FINDUSER] Instagram search failed:", error?.message || error);
      return message.reply("❌ | Failed to search Instagram user database.");
    }
  }
};

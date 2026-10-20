const { hasCurrentUserPermission } = require("../utils/rolePermissions");
const adultOutgoing = require("../../bot/handler/adultOutgoing");

module.exports = {
  config: {
    name: "thdinactive",
    aliases: ["thread-inactive", "thdun"],
    version: "4.0",
    author: "Hoon",
    role: 2,
    category: "owner",

    shortDescription: {
      en: "Show inactive groups"
    },

    longDescription: {
      en: "Show database groups where the bot is no longer present."
    },

    guide: {
      en: "{pn}"
    }
  },

  onStart: async function ({ threadsData, message, role, api, event }) {
    try {
      if (!hasCurrentUserPermission(event.senderID, 2, event.threadID)) {
        return await adultOutgoing.bypass(() =>
          message.reply("❌ | You don't have permission.")
        );
      }

      const allThreads = await threadsData.getAll();

      if (!Array.isArray(allThreads)) {
        return await adultOutgoing.bypass(() =>
          message.reply("❌ | Failed to get thread data.")
        );
      }

      const botID = String(api.getCurrentUserID());

      /*
       * Only database group threads
       */
      const groupThreads = allThreads.filter(
        thread =>
          thread &&
          thread.threadID &&
          thread.isGroup
      );

      let active = 0;
      let inactive = 0;

      /*
       * Check whether bot is currently inside the group
       */
      for (const thread of groupThreads) {
        const members = Array.isArray(thread.members)
          ? thread.members
          : [];

        const botMember = members.find(
          member =>
            member &&
            String(member.userID) === botID
        );

        if (botMember && botMember.inGroup === true) {
          active++;
        } else {
          inactive++;
        }
      }

      return await adultOutgoing.bypass(() =>
        message.reply(
`╭────『 INACTIVE THREADS 』────╮
 💀 Inactive Groups: ${inactive}
 📦 Total Groups: ${groupThreads.length}
 🤖 Active Groups: ${active}
`
        )
      );

    } catch (error) {
      console.error("[THDINACTIVE]", error);

      return await adultOutgoing.bypass(() =>
        message.reply(
          `❌ | Failed to get inactive threads.\n\n${error.message}`
        )
      );
    }
  }
};

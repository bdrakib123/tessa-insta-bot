const { hasCurrentUserPermission } = require("../utils/rolePermissions");
const adultOutgoing = require("../../bot/handler/adultOutgoing");

module.exports = {
  config: {
    name: "thdactive",
    aliases: ["thread-active", "thdin"],
    version: "4.0",
    author: "Hoon",
    role: 2,
    category: "owner",

    shortDescription: {
      en: "Show active groups"
    },

    longDescription: {
      en: "Show groups where the bot is currently present."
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

      let activeGroups = [];
      let inactiveCount = 0;

      /*
       * Check database threads and verify:
       * 1. It is a group
       * 2. Bot exists in members
       * 3. Bot's inGroup === true
       */
      for (const thread of allThreads) {
        if (!thread || !thread.threadID || !thread.isGroup)
          continue;

        const tid = String(thread.threadID);

        const members = Array.isArray(thread.members)
          ? thread.members
          : [];

        const botMember = members.find(
          member =>
            member &&
            String(member.userID) === botID
        );

        if (botMember && botMember.inGroup === true) {
          activeGroups.push(thread);
        }
      }

      /*
       * Remove duplicate thread IDs
       */
      const seen = new Set();

      activeGroups = activeGroups.filter(thread => {
        const tid = String(thread.threadID);

        if (seen.has(tid))
          return false;

        seen.add(tid);
        return true;
      });

      /*
       * Total group threads from database
       */
      const totalGroups = allThreads.filter(
        thread =>
          thread &&
          thread.threadID &&
          thread.isGroup
      ).length;

      inactiveCount = Math.max(
        0,
        totalGroups - activeGroups.length
      );

      const msg =
`╭────『 ACTIVE THREADS 』────╮
 🤖 Active Groups: ${activeGroups.length}
 📦 Total Groups: ${totalGroups}
 💀 Inactive Groups: ${inactiveCount}
`;

      return await adultOutgoing.bypass(() =>
        message.reply(msg)
      );

    } catch (error) {
      console.error("[THDACTIVE]", error);

      return await adultOutgoing.bypass(() =>
        message.reply(
          `❌ | Failed to get active threads.\n\n${error.message}`
        )
      );
    }
  }
};

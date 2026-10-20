const { hasCurrentUserPermission } = require("../utils/rolePermissions");
module.exports = {
  config: {
    name: "thdclean",
    aliases: ["thread-clean"],
    version: "3.0",
    author: "Hoon",
    role: 2,
    category: "owner",

    shortDescription: {
      en: "Mark left groups inactive"
    },

    longDescription: {
      en: "Check all database threads and mark the bot inactive in groups it has left. Threads are never deleted."
    },

    guide: {
      en: "{pn}"
    }
  },

  onStart: async function ({
    threadsData,
    message,
    role,
    api,
    event
  }) {
    try {
      if (!hasCurrentUserPermission(event.senderID, 2, event.threadID)) {
        return message.reply(
          "❌ | You don't have permission."
        );
      }

      const allThreads = await threadsData.getAll();

      if (!Array.isArray(allThreads)) {
        return message.reply(
          "❌ | Failed to get thread data."
        );
      }

      let active = 0;
      let inactive = 0;
      let updated = 0;

      const botID =
        String(api.getCurrentUserID());

      for (const thread of allThreads) {
        if (!thread || !thread.threadID)
          continue;

        const tid =
          String(thread.threadID);

        let isActive = false;

        try {
          const info =
            await api.getThreadInfo(tid);

          if (info) {
            isActive = true;
          }
        } catch (_) {
          isActive = false;
        }

        if (isActive) {
          active++;
          continue;
        }

        inactive++;

        /*
         * Bot is no longer in this group.
         * Keep database entry.
         * Only mark bot member as inactive.
         */

        const members =
          Array.isArray(thread.members)
            ? thread.members
            : [];

        const index =
          members.findIndex(member =>
            member &&
            String(member.userID) === botID
          );

        if (index !== -1) {
          if (members[index].inGroup !== false) {
            members[index].inGroup = false;

            await threadsData.set(
              tid,
              members,
              "members"
            );

            updated++;
          }
        }
      }

      return message.reply(
`╭────『 CLEAN COMPLETE 』────╮
 🤖 Active Groups: ${active}
 💀 Inactive Groups: ${inactive}
 📦 Total Threads: ${allThreads.length}
 🔄 Updated: ${updated}


 Database threads were NOT deleted.
Left groups were only marked inactive.`
      );

    } catch (error) {
      console.error("[THDCLEAN]", error);

      return message.reply(
`❌ | Failed to clean threads.

${error.message}`
      );
    }
  }
};

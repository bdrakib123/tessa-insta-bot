module.exports = {
  config: {
    name: "thdinactive",
    aliases: ["thread-inactive", "thdun"],
    version: "3.0",
    author: "Rakib",
    role: 2,
    category: "owner",
    shortDescription: {
      en: "Show inactive groups"
    },
    longDescription: {
      en: "Show database threads where the bot is no longer present."
    },
    guide: {
      en: "{pn}"
    }
  },

  onStart: async function ({ threadsData, message, role, api }) {
    try {
      if (role < 2)
        return message.reply("❌ | You don't have permission.");

      const allThreads = await threadsData.getAll();

      if (!Array.isArray(allThreads))
        return message.reply("❌ | Failed to get thread data.");

      let active = 0;
      let inactive = 0;

      for (const thread of allThreads) {
        if (!thread || !thread.threadID) {
          inactive++;
          continue;
        }

        try {
          const info = await api.getThreadInfo(
            String(thread.threadID)
          );

          if (info) {
            active++;
          } else {
            inactive++;
          }
        } catch (_) {
          inactive++;
        }
      }

      return message.reply(
`╭────『 INACTIVE THREADS 』────╮
 💀 Inactive Groups: ${inactive}
 📦 Total Threads: ${allThreads.length}
 🤖 Active Groups: ${active}
`
      );

    } catch (error) {
      console.error("[THDINACTIVE]", error);

      return message.reply(
        `❌ | Failed to get inactive threads.\n\n${error.message}`
      );
    }
  }
};

module.exports = {
  config: {
    name: "thdactive",
    aliases: ["thread-active", "thdin"],
    version: "3.0",
    author: "Rakib",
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

  onStart: async function ({ threadsData, message, role, api }) {
    try {
      if (role < 2)
        return message.reply("❌ | You don't have permission.");

      const allThreads = await threadsData.getAll();

      if (!Array.isArray(allThreads))
        return message.reply("❌ | Failed to get thread data.");

      const activeThreads = [];

      for (const thread of allThreads) {
        if (!thread || !thread.threadID)
          continue;

        const tid = String(thread.threadID);

        try {
          const info = await api.getThreadInfo(tid);

          if (info) {
            activeThreads.push({
              ...thread,
              threadID: tid,
              threadName:
                info.threadName ||
                info.name ||
                info.title ||
                thread.threadName ||
                "Unnamed Group"
            });
          }
        } catch (_) {
          // Bot is probably no longer in this group
        }
      }

      return message.reply(
`╭────『 ACTIVE THREADS 』────╮
 🤖 Active Groups: ${activeThreads.length}
 📦 Total Threads: ${allThreads.length}
 💀 Inactive: ${allThreads.length - activeThreads.length}
`
      );

    } catch (error) {
      console.error("[THDACTIVE]", error);

      return message.reply(
        `❌ | Failed to get active threads.\n\n${error.message}`
      );
    }
  }
};

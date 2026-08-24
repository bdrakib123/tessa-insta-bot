module.exports = {
  config: {
    name: "thdactive",
    aliases: ["thread-active", "thdin"],
    version: "3.0",
    author: "Rakib",
    role: 2,
    category: "owner",

    shortDescription: {
      en: "Show active group count"
    },

    longDescription: {
      en: "Show active groups, inactive threads and total database threads."
    },

    guide: {
      en: "{pn}"
    }
  },

  onStart: async function ({ threadsData, message, role }) {
    try {
      if (role < 2)
        return message.reply("❌ | You don't have permission.");

      const allThreads = await threadsData.getAll();

      if (!Array.isArray(allThreads))
        return message.reply("❌ | Failed to get thread data.");

      const activeThreads = allThreads.filter(thread =>
        thread &&
        thread.threadID &&
        thread.isGroup !== false
      );

      const inactiveThreads = allThreads.filter(thread =>
        !thread ||
        !thread.threadID ||
        thread.isGroup === false
      );

      return message.reply(
`╭────『 THREAD STATUS 』────╮
 🤖 Active Groups: ${activeThreads.length}
 💀 Inactive: ${inactiveThreads.length}
 📦 Total Threads: ${allThreads.length}
`
      );

    } catch (error) {
      console.error("[THDACTIVE]", error);

      return message.reply(
        `❌ | Failed to get thread status.\n\n${error.message}`
      );
    }
  }
};

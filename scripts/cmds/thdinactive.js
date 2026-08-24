module.exports = {
  config: {
    name: "thdinactive",
    aliases: ["thread-inactive", "thdun"],
    version: "3.0",
    author: "Rakib",
    role: 2,
    category: "owner",

    shortDescription: {
      en: "Show inactive threads"
    },

    longDescription: {
      en: "Show the number of inactive threads in database."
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

      const inactiveThreads = allThreads.filter(thread =>
        !thread ||
        !thread.threadID ||
        thread.isGroup === false
      );

      return message.reply(
`╭────『 INACTIVE THREADS 』────╮
 💀 Inactive: ${inactiveThreads.length}
 📦 Total Threads: ${allThreads.length}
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

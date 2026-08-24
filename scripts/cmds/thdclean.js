module.exports = {
  config: {
    name: "thdclean",
    aliases: ["thread-clean"],
    version: "3.0",
    author: "Rakib",
    role: 2,
    category: "owner",

    shortDescription: {
      en: "Clean inactive threads"
    },

    longDescription: {
      en: "Delete inactive threads, a specific thread ID, or threads matching a group name."
    },

    guide: {
      en: "{pn} all\n{pn} <threadID>\n{pn} <group name>"
    }
  },

  onStart: async function ({ args, threadsData, message, role }) {
    try {
      if (role < 2)
        return message.reply("❌ | You don't have permission.");

      const allThreads = await threadsData.getAll();

      if (!Array.isArray(allThreads))
        return message.reply("❌ | Failed to get thread data.");

      if (!args.length) {
        return message.reply(
`❌ | Usage:

thdclean all
thdclean <threadID>
thdclean <group name>`
        );
      }

      const input = args.join(" ").trim();

      /*
       * Delete invalid/inactive database entries.
       *
       * IMPORTANT:
       * Do not use members[].inGroup here.
       * A valid group thread can exist even when the
       * bot's member information is incomplete.
       */
      if (input.toLowerCase() === "all") {
        const inactiveThreads = allThreads.filter(thread =>
          !thread ||
          !thread.threadID ||
          thread.isGroup === false
        );

        if (!inactiveThreads.length) {
          return message.reply(
            "✅ | No inactive threads found."
          );
        }

        let deleted = 0;

        for (const thread of inactiveThreads) {
          if (!thread || !thread.threadID)
            continue;

          try {
            await threadsData.remove(thread.threadID);
            deleted++;
          } catch (error) {
            console.error(
              `[THDCLEAN] Failed ${thread.threadID}:`,
              error.message
            );
          }
        }

        return message.reply(
`╭────『 CLEAN COMPLETE 』────╮
 🗑️ Deleted: ${deleted}
 📦 Before: ${allThreads.length}
 📦 Remaining: ${allThreads.length - deleted}
`
        );
      }

      /*
       * Delete by Thread ID
       */
      if (/^\d+$/.test(input)) {
        const thread = allThreads.find(
          item =>
            item &&
            String(item.threadID) === input
        );

        if (!thread) {
          return message.reply(
            `❌ | Thread ID ${input} was not found in database.`
          );
        }

        await threadsData.remove(input);

        return message.reply(
`╭────『 THREAD REMOVED 』────╮
 ✅ Successfully removed
 🆔 ${input}
 📌 ${thread.threadName || "Unnamed Group"}
`
        );
      }

      /*
       * Delete by group name
       */
      const searchName = input.toLowerCase();

      const matched = allThreads.filter(thread =>
        thread &&
        String(thread.threadName || "")
          .toLowerCase()
          .includes(searchName)
      );

      if (!matched.length) {
        return message.reply(
          `❌ | No thread found matching: ${input}`
        );
      }

      let deleted = 0;

      for (const thread of matched) {
        try {
          await threadsData.remove(thread.threadID);
          deleted++;
        } catch (error) {
          console.error(
            `[THDCLEAN] Failed ${thread.threadID}:`,
            error.message
          );
        }
      }

      return message.reply(
`╭────『 CLEAN COMPLETE 』────╮
 🔎 Match: ${input}
 🗑️ Deleted: ${deleted}
`
      );

    } catch (error) {
      console.error("[THDCLEAN]", error);

      return message.reply(
        `❌ | Failed to clean threads.\n\n${error.message}`
      );
    }
  }
};

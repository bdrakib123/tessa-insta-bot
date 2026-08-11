module.exports = {
  config: {
    name: "thdlist",
    aliases: ["threadlist"],
    version: "2.0",
    author: "Rakib",
    role: 2,
    category: "owner",

    shortDescription: {
      en: "Show all active thread list"
    },

    longDescription: {
      en: "Show all active group threads and get their Thread ID by replying with a number."
    },

    guide: {
      en: "{pn}"
    }
  },

  onStart: async function ({
    threadsData,
    message,
    event,
    role
  }) {
    try {
      /*
       * Permission check
       */
      if (role < 2) {
        return message.reply(
          "❌ | You don't have permission."
        );
      }

      /*
       * Get all threads
       */
      const allThreads = await threadsData.getAll();

      if (!Array.isArray(allThreads)) {
        return message.reply(
          "❌ | Failed to get thread list."
        );
      }

      /*
       * Only active groups where bot is present
       */
      const botID = String(global.GoatBot.botID);

      const activeThreads = allThreads.filter(thread => {
        if (!thread) return false;

        /*
         * Must have a Thread ID
         */
        if (!thread.threadID) return false;

        /*
         * Check bot membership
         */
        const members = Array.isArray(thread.members)
          ? thread.members
          : [];

        return members.some(member =>
          String(member.userID) === botID &&
          member.inGroup === true
        );
      });

      if (!activeThreads.length) {
        return message.reply(
          "❌ | No active groups found."
        );
      }

      /*
       * Create list
       */
      let msg =
`╭────『 THREAD LIST 』────╮
│ 🤖 TESSA BOT
│ 📦 Active Groups: ${activeThreads.length}
╰────────────────────────╯

`;

      activeThreads.forEach((thread, index) => {
        const name =
          thread.threadName ||
          thread.name ||
          thread.title ||
          "Unnamed Group";

        msg +=
`〔 ${index + 1} 〕 ${name}
🆔 ${thread.threadID}

`;
      });

      msg +=
`━━━━━━━━━━━━━━━━━━
💬 Reply with a number
Example: 1
━━━━━━━━━━━━━━━━━━`;

      /*
       * Send list
       */
      const sent = await message.reply(msg);

      /*
       * Save reply data
       */
      global.GoatBot.onReply.set(sent.messageID, {
        commandName: "thdlist",
        messageID: sent.messageID,
        author: event.senderID,
        threads: activeThreads
      });

    } catch (error) {
      console.error(
        "[THDLIST] Error:",
        error
      );

      return message.reply(
`❌ | Failed to get thread list.

${error.message}`
      );
    }
  },

  onReply: async function ({
    message,
    Reply,
    event,
    api
  }) {
    try {
      /*
       * Only command owner
       */
      if (
        String(event.senderID) !==
        String(Reply.author)
      ) {
        return;
      }

      /*
       * Get reply number
       */
      const input = String(
        event.body || ""
      ).trim();

      const num = parseInt(input, 10);

      if (
        Number.isNaN(num) ||
        num < 1 ||
        num > Reply.threads.length
      ) {
        return message.reply(
`⚠️ | Invalid number.

Please reply with a number between 1-${Reply.threads.length}.`
        );
      }

      /*
       * Get selected thread
       */
      const selected =
        Reply.threads[num - 1];

      if (!selected) {
        return message.reply(
          "❌ | Thread not found."
        );
      }

      const tid = String(
        selected.threadID || ""
      ).trim();

      if (!tid) {
        return message.reply(
          "❌ | Thread ID not found."
        );
      }

      /*
       * Get group name
       */
      const groupName =
        selected.threadName ||
        selected.name ||
        selected.title ||
        "Unnamed Group";

      /*
       * Delete old list message
       */
      try {
        await api.unsendMessage(
          Reply.messageID,
          event.threadID
        );
      } catch (error) {
        console.log(
          "[THDLIST] Failed to delete old message:",
          error.message
        );
      }

      /*
       * Return Thread ID
       */
      return message.reply(
`╭──『 THREAD INFO 』──╮
│ 📌 Group: ${groupName}
│ 🆔 Thread ID:
│ ${tid}
╰────────────────────╯`
      );

    } catch (error) {
      console.error(
        "[THDLIST REPLY] Error:",
        error
      );

      return message.reply(
`❌ | Failed.

${error.message}`
      );
    }
  }
};
module.exports = {
  config: {
    name: "thdlist",
    aliases: ["threadlist"],
    version: "3.0",
    author: "Rakib",
    role: 2,
    category: "owner",

    shortDescription: {
      en: "Show all active group threads"
    },

    longDescription: {
      en: "Show all active group threads and get Thread ID by replying with a number."
    },

    guide: {
      en: "{pn}"
    }
  },

  onStart: async function ({ threadsData, message, event, role }) {
    try {
      if (role < 2)
        return message.reply("❌ | You don't have permission.");

      const allThreads = await threadsData.getAll();

      if (!Array.isArray(allThreads))
        return message.reply("❌ | Failed to get thread list.");

      const activeThreads = allThreads.filter(thread =>
        thread &&
        thread.threadID &&
        thread.isGroup !== false
      );

      if (!activeThreads.length)
        return message.reply("❌ | No active groups found.");

      let msg = `╭────『 THREAD LIST 』────╮
 🤖 TESSA BOT
 📦 Active Groups: ${activeThreads.length}


`;

      activeThreads.forEach((thread, index) => {
        const name =
          thread.threadName ||
          thread.name ||
          thread.title ||
          "Unnamed Group";

        msg += `〔 ${index + 1} 〕 ${name}

`;
      });

      msg += `━━━━━━━━━━━━━━━━━━
Example: 1
`;

      const sent = await message.reply(msg);

      global.GoatBot.onReply.set(sent.messageID, {
        commandName: "thdlist",
        messageID: sent.messageID,
        author: event.senderID,
        threads: activeThreads
      });

    } catch (error) {
      console.error("[THDLIST]", error);

      return message.reply(
        `❌ | Failed to get thread list.\n\n${error.message}`
      );
    }
  },

  onReply: async function ({ message, Reply, event }) {
    try {
      if (String(event.senderID) !== String(Reply.author))
        return;

      const input = String(event.body || "").trim();
      const num = Number(input);

      if (
        !Number.isInteger(num) ||
        num < 1 ||
        num > Reply.threads.length
      ) {
        return message.reply(
          `⚠️ | Invalid number.\n\nReply with a number between 1-${Reply.threads.length}.`
        );
      }

      const selected = Reply.threads[num - 1];

      if (!selected || !selected.threadID)
        return message.reply("❌ | Thread not found.");

      const groupName =
        selected.threadName ||
        selected.name ||
        selected.title ||
        "Unnamed Group";

      try {
        await message.unsend(Reply.messageID);
      } catch {}

      return message.reply(
`╭──『 THREAD INFO 』──╮
 📌 Group: ${groupName}
 🆔 Thread ID:
 ${selected.threadID}
`
      );

    } catch (error) {
      console.error("[THDLIST REPLY]", error);

      return message.reply(
        `❌ | Failed.\n\n${error.message}`
      );
    }
  }
};

const { hasCurrentUserPermission } = require("../utils/rolePermissions");
const adultOutgoing = require("../../bot/handler/adultOutgoing");

module.exports = {
  config: {
    name: "thdlist",
    aliases: ["threadlist"],
    version: "4.0",
    author: "Hoon",
    role: 2,
    category: "owner",

    shortDescription: {
      en: "Show active thread list"
    },

    longDescription: {
      en: "Show groups where the bot is currently present."
    },

    guide: {
      en: "{pn}"
    }
  },

  // ==========================================================
  // ON START
  // ==========================================================
  onStart: async function ({
    threadsData,
    message,
    event,
    role,
    api
  }) {
    try {
      // ------------------------------------------------------
      // PERMISSION
      // ------------------------------------------------------
      if (!hasCurrentUserPermission(event.senderID, 2, event.threadID)) {
        return adultOutgoing.bypass(() =>
          message.reply(
            "❌ | You don't have permission."
          )
        );
      }

      // ------------------------------------------------------
      // GET ALL DATABASE THREADS
      // ------------------------------------------------------
      const allThreads =
        await threadsData.getAll();

      if (!Array.isArray(allThreads)) {
        return adultOutgoing.bypass(() =>
          message.reply(
            "❌ | Failed to get thread list."
          )
        );
      }

      console.log(
        `[THDLIST] Database threads: ${allThreads.length}`
      );

      // ------------------------------------------------------
      // CHECK CURRENT ACCESS
      // ------------------------------------------------------
      const activeThreads = [];

      for (const thread of allThreads) {
        if (
          !thread ||
          !thread.threadID
        ) {
          continue;
        }

        const tid =
          String(thread.threadID);

        try {
          /*
           * getThreadInfo works only when the bot
           * can currently access the thread.
           */
          const info =
            await api.getThreadInfo(tid);

          if (!info) {
            continue;
          }

          /*
           * Only actual group chats.
           */
          const isGroup =
            info.isGroup === true ||
            info.isGroup === 1 ||
            info.threadType === 2 ||
            thread.isGroup === true;

          if (!isGroup) {
            continue;
          }

          const groupName =
            info.threadName ||
            info.name ||
            info.title ||
            thread.threadName ||
            thread.name ||
            "Unnamed Group";

          activeThreads.push({
            ...thread,

            threadID:
              tid,

            threadName:
              String(groupName)
          });

        } catch (error) {
          /*
           * If getThreadInfo fails,
           * bot probably cannot access the group.
           */
          continue;
        }
      }

      // ------------------------------------------------------
      // REMOVE DUPLICATES
      // ------------------------------------------------------
      const uniqueThreads = [];
      const seen = new Set();

      for (const thread of activeThreads) {
        const tid =
          String(thread.threadID);

        if (seen.has(tid)) {
          continue;
        }

        seen.add(tid);

        uniqueThreads.push(thread);
      }

      // ------------------------------------------------------
      // NO ACTIVE GROUP
      // ------------------------------------------------------
      if (!uniqueThreads.length) {
        return adultOutgoing.bypass(() =>
          message.reply(
            "❌ | No active groups found."
          )
        );
      }

      // ------------------------------------------------------
      // BUILD LIST
      // ------------------------------------------------------
      let msg =
`╭────『 THREAD LIST 』────╮
 🤖 TESSA BOT
 📦 Active Groups: ${uniqueThreads.length}


`;

      uniqueThreads.forEach(
        (thread, index) => {
          msg +=
`〔 ${index + 1} 〕 ${thread.threadName}

`;
        }
      );

      msg +=
`━━━━━━━━━━━━━━━━━━
Example: 1`;

      // ------------------------------------------------------
      // SEND LIST
      // BYPASS ADULT OUTGOING FILTER
      // ------------------------------------------------------
      const sent =
        await adultOutgoing.bypass(() =>
          message.reply(msg)
        );

      if (
        !sent ||
        !sent.messageID
      ) {
        console.error(
          "[THDLIST] Message ID missing."
        );

        return;
      }

      // ------------------------------------------------------
      // SAVE REPLY DATA
      // ------------------------------------------------------
      global.GoatBot.onReply.set(
        sent.messageID,
        {
          commandName:
            "thdlist",

          messageID:
            sent.messageID,

          author:
            event.senderID,

          threads:
            uniqueThreads
        }
      );

    } catch (error) {
      console.error(
        "[THDLIST]",
        error
      );

      return adultOutgoing.bypass(() =>
        message.reply(
`❌ | Failed to get thread list.

${error.message}`
        )
      );
    }
  },

  // ==========================================================
  // ON REPLY
  // ==========================================================
  onReply: async function ({
    message,
    Reply,
    event
  }) {
    try {
      // ------------------------------------------------------
      // ONLY ORIGINAL USER
      // ------------------------------------------------------
      if (
        String(event.senderID) !==
        String(Reply.author)
      ) {
        return;
      }

      // ------------------------------------------------------
      // INPUT
      // ------------------------------------------------------
      const input =
        String(event.body || "")
          .trim();

      const num =
        parseInt(input, 10);

      // ------------------------------------------------------
      // VALIDATE NUMBER
      // ------------------------------------------------------
      if (
        Number.isNaN(num) ||
        num < 1 ||
        num > Reply.threads.length
      ) {
        return adultOutgoing.bypass(() =>
          message.reply(
`⚠️ | Invalid number.

Please reply with a number between 1-${Reply.threads.length}.`
          )
        );
      }

      // ------------------------------------------------------
      // SELECT THREAD
      // ------------------------------------------------------
      const selected =
        Reply.threads[num - 1];

      if (!selected) {
        return adultOutgoing.bypass(() =>
          message.reply(
            "❌ | Thread not found."
          )
        );
      }

      // ------------------------------------------------------
      // THREAD ID
      // ------------------------------------------------------
      const tid =
        String(
          selected.threadID || ""
        ).trim();

      if (!tid) {
        return adultOutgoing.bypass(() =>
          message.reply(
            "❌ | Thread ID not found."
          )
        );
      }

      // ------------------------------------------------------
      // GROUP NAME
      // ------------------------------------------------------
      const groupName =
        selected.threadName ||
        selected.name ||
        selected.title ||
        "Unnamed Group";

      // ------------------------------------------------------
      // DELETE LIST
      // ------------------------------------------------------
      try {
        await message.unsend(
          Reply.messageID,
          event.threadID
        );
      } catch (_) {}

      // ------------------------------------------------------
      // SEND INFO
      // BYPASS ADULT OUTGOING FILTER
      // ------------------------------------------------------
      return adultOutgoing.bypass(() =>
        message.reply(
`╭──『 THREAD INFO 』──╮
 📌 Group: ${groupName}

 🆔 Thread ID:
 ${tid}
`
        )
      );

    } catch (error) {
      console.error(
        "[THDLIST REPLY]",
        error
      );

      return adultOutgoing.bypass(() =>
        message.reply(
`❌ | Failed.

${error.message}`
        )
      );
    }
  }
};

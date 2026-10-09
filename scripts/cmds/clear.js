module.exports = {
  config: {
    name: "clear",
    aliases: [],
    author: "Rakib",
    version: "5.0",
    cooldowns: 5,
    role: 4,

    shortDescription: {
      en: "Clear latest bot messages"
    },

    longDescription: {
      en: "Unsend the latest specified number of messages sent by the bot"
    },

    category: "𝗕𝗢𝗫",

    guide: {
      en: "{p}clear <number>"
    }
  },

  onStart: async function ({ api, event, args }) {
    const threadID = event.threadID;
    const botID = String(api.getCurrentUserID());

    const sleep = ms =>
      new Promise(resolve => setTimeout(resolve, ms));

    let target = parseInt(args[0]);

    // =========================
    // VALIDATION
    // =========================

    if (!target || target < 1) {
      return api.sendMessage(
        "❌ কতগুলো message clear করতে হবে সেটা দাও।\n\n" +
        "Example:\n" +
        "clear 1\n" +
        "clear 5\n" +
        "clear 50\n" +
        "clear 100",
        threadID
      );
    }

    // Maximum 1000 messages
    if (target > 1000) {
      target = 1000;
    }

    let removed = 0;
    let timestamp = undefined;

    // Prevent same page repeatedly loading
    let previousTimestamp = null;

    try {

      while (removed < target) {

        const remaining = target - removed;

        /*
         * Latest messages থেকে শুরু করে history আনা হবে।
         *
         * একটু বেশি message আনা হচ্ছে কারণ
         * সব message bot-এর নাও হতে পারে।
         */
        const batchSize = Math.min(
          Math.max(remaining * 2, 50),
          100
        );

        const messages = await api.getThreadHistory(
          threadID,
          batchSize,
          timestamp
        );

        if (!Array.isArray(messages) || messages.length === 0) {
          break;
        }

        /*
         * Facebook API অনেক সময় newest -> oldest
         * অথবা oldest -> newest order দিতে পারে।
         *
         * Timestamp দিয়ে নিশ্চিতভাবে newest message
         * আগে সাজানো হচ্ছে।
         */
        const sortedMessages = [...messages].sort(
          (a, b) =>
            Number(b?.timestamp || b?.timestampMs || 0) -
            Number(a?.timestamp || a?.timestampMs || 0)
        );

        /*
         * শুধু BOT-এর message নেওয়া হচ্ছে।
         */
        const botMessages = sortedMessages.filter(
          message =>
            message &&
            String(message.senderID) === botID &&
            message.messageID
        );

        /*
         * সবচেয়ে নতুন BOT message আগে unsend হবে।
         */
        for (const message of botMessages) {

          if (removed >= target) {
            break;
          }

          try {

            await api.unsendMessage(
              message.messageID,
              threadID
            );

            removed++;

            console.log(
              `✅ Clear: ${removed}/${target} - ${message.messageID}`
            );

            /*
             * Facebook-কে একটু breathing room
             */
            await sleep(1000);

          } catch (err) {

            console.log(
              `❌ Failed: ${message.messageID} - ${err.message}`
            );

          }
        }

        /*
         * এই batch-এর সবচেয়ে পুরোনো message বের করা।
         *
         * পরের request-এ এখান থেকে আরও পুরোনো
         * messages নেওয়া হবে।
         */
        const oldestMessage =
          sortedMessages[sortedMessages.length - 1];

        const nextTimestamp =
          oldestMessage?.timestamp ??
          oldestMessage?.timestampMs;

        if (!nextTimestamp) {
          break;
        }

        const numericTimestamp = Number(nextTimestamp);

        /*
         * একই timestamp এলে infinite loop আটকাবে।
         */
        if (
          previousTimestamp !== null &&
          numericTimestamp >= previousTimestamp
        ) {
          break;
        }

        previousTimestamp = numericTimestamp;
        timestamp = numericTimestamp;

        /*
         * API rate-limit এড়ানোর জন্য
         * ছোট delay।
         */
        await sleep(300);
      }

      console.log(
        `✅ Clear finished: ${removed}/${target} latest bot messages removed.`
      );

      /*
       * চাইলে এখানে result message দিতে পারো।
       * আমি বর্তমানে extra message পাঠাচ্ছি না।
       */

    } catch (error) {

      console.error("Clear Error:", error);

      await api.sendMessage(
        `❌ Clear failed:\n${error.message}`,
        threadID
      );
    }
  }
};

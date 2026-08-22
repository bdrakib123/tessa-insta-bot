module.exports = {
  config: {
    name: "clear",
    aliases: [],
    author: "Rakib",
    version: "4.0",
    cooldowns: 5,
    role: 4,

    shortDescription: {
      en: "Clear bot messages"
    },

    longDescription: {
      en: "Unsend a specified number of messages sent by the bot"
    },

    category: "𝗕𝗢𝗫",

    guide: {
      en: "{p}clear <number>"
    }
  },

  onStart: async function ({ api, event, args }) {
    const threadID = event.threadID;
    const botID = api.getCurrentUserID();

    const sleep = ms =>
      new Promise(resolve => setTimeout(resolve, ms));

    let target = parseInt(args[0]);

    // Default
    if (!target || target < 1) {
      return api.sendMessage(
        "❌ কতগুলো message clear করতে হবে সেটা দাও।\n\nExample:\nclear 1\nclear 5\nclear 50\nclear 100",
        threadID
      );
    }

    // Safety limit
    if (target > 1000) {
      target = 1000;
    }

    let removed = 0;
    let timestamp = undefined;

    try {
      while (removed < target) {
        const remaining = target - removed;

        /*
         * Facebook থেকে batch আনা।
         * amount একটু বেশি রাখা হচ্ছে কারণ
         * সব message bot-এর হবে না।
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

        const botMessages = messages.filter(
          message =>
            message &&
            message.senderID === botID &&
            message.messageID
        );

        for (const message of botMessages) {
          if (removed >= target) break;

          try {
            await api.unsendMessage(
              message.messageID,
              threadID
            );

            removed++;

            console.log(
              `✅ Clear: ${removed}/${target} - ${message.messageID}`
            );

            // 1000ms = 1 second
            await sleep(1000);

          } catch (err) {
            console.log(
              `❌ Failed: ${message.messageID} - ${err.message}`
            );
          }
        }

        /*
         * এই batch-এর সবচেয়ে পুরোনো message-এর timestamp
         * নিয়ে পরের batch-এ আরও পুরোনো messages আনবো।
         */
        const lastMessage =
          messages[messages.length - 1];

        const nextTimestamp =
          lastMessage?.timestamp ||
          lastMessage?.timestampMs;

        if (!nextTimestamp) {
          break;
        }

        timestamp = Number(nextTimestamp);

        /*
         * Safety:
         * একই timestamp বারবার এলে infinite loop আটকাবে।
         */
        if (
          timestamp ===
          Number(lastMessage?.previousTimestamp)
        ) {
          break;
        }

        // Facebook API-কে একটু breathing room
        await sleep(300);
      }

      console.log(
        `✅ Clear finished: ${removed}/${target} messages removed.`
      );

    } catch (error) {
      console.error("Clear Error:", error);

      await api.sendMessage(
        `❌ Clear failed:\n${error.message}`,
        threadID
      );
    }
  }
};

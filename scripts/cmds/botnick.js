module.exports = {
  config: {
    name: "botnick",
    aliases: ["nn"],
    version: "1.2",
    author: "Rakib",
    countDown: 5,
    role: 2,
    shortDescription: {
      en: "Change bot nickname in all groups"
    },
    longDescription: {
      en: "Change the bot nickname in all active group chats"
    },
    category: "owner",
    guide: {
      en: "{pn} <new nickname>"
    }
  },

  langs: {
    en: {
      missingNickname: "⚠️ Please enter a new nickname.",
      noGroups: "❌ No active group chats found."
    }
  },

  onStart: async function ({ api, args, threadsData, message, getLang }) {
    const newNickname = args.join(" ").trim();

    if (!newNickname) {
      return message.reply(getLang("missingNickname"));
    }

    try {
      const botID = String(api.getCurrentUserID());
      const allThreads = await threadsData.getAll();

      const threadIDs = [
        ...new Set(
          allThreads
            .filter(thread => thread?.isGroup)
            .map(thread => String(thread.threadID))
            .filter(Boolean)
        )
      ];

      if (!threadIDs.length) {
        return message.reply(getLang("noGroups"));
      }

      await message.reply(
        `⏳ Changing bot nickname...\n\n` +
        `✏️ ${newNickname}\n` +
        `📦 ${threadIDs.length} groups`
      );

      let success = 0;
      let failed = 0;

      for (const threadID of threadIDs) {
        let done = false;

        // Maximum 2 attempts only if the API actually rejects
        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            await api.changeNickname(
              newNickname,
              threadID,
              botID
            );

            // A resolved promise means the request was accepted.
            // taskExists is NOT treated as failure.
            done = true;
            break;

          } catch {
            if (attempt === 0) {
              await new Promise(resolve =>
                setTimeout(resolve, 1500)
              );
            }
          }
        }

        if (done) {
          success++;
        } else {
          failed++;
        }

        // Process groups one by one.
        // Keep a small gap between requests.
        await new Promise(resolve =>
          setTimeout(resolve, 1000)
        );
      }

      return message.reply(
        `📋 Bot nickname process finished.\n\n` +
        `✏️ Nickname: ${newNickname}\n` +
        `✅ Accepted: ${success}\n` +
        `❌ Failed: ${failed}`
      );

    } catch (error) {
      return message.reply(
        `❌ Bot nickname failed.\n\n` +
        `${error?.message || error}`
      );
    }
  }
};

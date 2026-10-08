module.exports = {
  config: {
    name: "dbclean",
    version: "3.0",
    author: "Rakib",
    countDown: 10,
    role: 4,
    description: {
      en: "Sync group members without deleting message-count history"
    },
    category: "system",
    guide: {
      en: "{pn}"
    }
  },

  onStart: async function ({ api, event, message, threadsData }) {
    try {
      const threadID = event.threadID;
      const threadData = await threadsData.get(threadID);

      if (!threadData) {
        return message.reply(
          "❌ | Thread data not found"
        );
      }

      if (!threadData.members || !Array.isArray(threadData.members)) {
        return message.reply(
          "❌ | Members data not found"
        );
      }

      await message.reply(
        "🔄 | Syncing member status...\n\n" +
        "⚠️ Message-count history will NOT be deleted."
      );

      // Get real members from Facebook
      const threadInfo = await api.getThreadInfo(threadID);

      const participantIDs = (threadInfo.participantIDs || [])
        .map(String);

      const members = threadData.members;

      let activeCount = 0;
      let leftCount = 0;

      /*
       * IMPORTANT:
       * Do NOT remove old members.
       *
       * We only update their inGroup status.
       *
       * This keeps old message counts available for:
       * - .count
       * - .count all
       * - Group Total Message
       * - historical ranking
       */

      for (const member of members) {
        if (!member || !member.userID) {
          continue;
        }

        const uid = String(member.userID);

        if (participantIDs.includes(uid)) {
          member.inGroup = true;
          activeCount++;
        } else {
          member.inGroup = false;
          leftCount++;
        }
      }

      // Save WITHOUT deleting historical members
      await threadsData.set(
        threadID,
        members,
        "members"
      );

      /*
       * Calculate statistics
       */

      const totalDatabaseMembers = members.length;

      const totalMessages = members.reduce(
        (sum, member) =>
          sum + (Number(member.count) || 0),
        0
      );

      const activeMessages = members
        .filter(member => member.inGroup === true)
        .reduce(
          (sum, member) =>
            sum + (Number(member.count) || 0),
          0
        );

      const leftMessages = members
        .filter(member => member.inGroup === false)
        .reduce(
          (sum, member) =>
            sum + (Number(member.count) || 0),
          0
        );

      return message.reply(
        `🧹 DATABASE SYNC COMPLETE\n\n` +

        `👥 Current Group Members: ${participantIDs.length}\n` +
        `💾 History Members: ${totalDatabaseMembers}\n\n` +

        `🟢 Active Records: ${activeCount}\n` +
        `🚪 Left Records: ${leftCount}\n\n` +

        `💬 Group Total Messages: ${totalMessages}\n` +
        `🟢 Active Member Messages: ${activeMessages}\n` +
        `🚪 Left Member Messages: ${leftMessages}\n\n` +

        `✅ Message-count history preserved.`
      );

    } catch (err) {
      console.error(
        "[DBCLEAN ERROR]",
        err
      );

      return message.reply(
        "❌ | Database sync failed\n\n" +
        err.message
      );
    }
  }
};

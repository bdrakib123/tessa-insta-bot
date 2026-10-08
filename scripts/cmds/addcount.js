module.exports = {
  config: {
    name: "addcount",
    aliases: ["gtm"],
    version: "1.0",
    author: "Rakib",
    countDown: 3,
    role: 5,
    shortDescription: "Add message count",
    longDescription: "Add custom message count to group total message",
    category: "group",
    guide: "{pn} <amount>"
  },

  onStart: async function ({ message, args, threadsData, event }) {
    const threadID = event.threadID;

    // Amount check
    const amount = Number(args[0]);

    if (!args[0]) {
      return message.reply(
        "❌ Usage:\naddcount 10000"
      );
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      return message.reply(
        "❌ Please enter a valid positive number.\n\nExample:\naddcount 10000"
      );
    }

    if (!Number.isInteger(amount)) {
      return message.reply(
        "❌ Only whole numbers are allowed.\n\nExample:\naddcount 10000"
      );
    }

    try {
      // Get existing members data
      let members = await threadsData.get(threadID, "members");

      if (!Array.isArray(members)) {
        members = [];
      }

      /*
       * Store manual/group-added count separately.
       * This prevents it from being attached to any member.
       */
      let manualCount = await threadsData.get(threadID, "manualCount");

      manualCount = Number(manualCount) || 0;
      manualCount += amount;

      await threadsData.set(
        threadID,
        manualCount,
        "manualCount"
      );

      // Calculate current total member messages
      const memberTotal = members.reduce((total, user) => {
        return total + (Number(user?.count) || 0);
      }, 0);

      const groupTotal = memberTotal + manualCount;

      return message.reply(
        `✅ Message count added successfully!\n\n` +
        `➕ Added: ${amount.toLocaleString()}\n` +
        `📊 Group Total Message: ${groupTotal.toLocaleString()}\n` +
        `💾 Saved permanently.`
      );

    } catch (error) {
      console.error("ADDCOUNT ERROR:", error);

      return message.reply(
        `❌ Failed to add count.\n\n` +
        `Error: ${error.message}`
      );
    }
  }
};

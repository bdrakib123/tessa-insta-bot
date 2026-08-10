const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

module.exports = {
  config: {
    name: "pnduser",
    aliases: ["ap"],
    version: "1.1",
    author: "Rakib",
    countDown: 5,
    role: 1,
    description: {
      en: "View the approval queue or approve all pending members automatically"
    },
    category: "box chat",
    guide: {
      en: "{pn} - View the pending approval list\n{pn} all - Add all pending members automatically"
    }
  },

  onStart: async function ({ message, api, event, args }) {
    try {
      const threadID = event.threadID;

      // Get thread information
      const info = await api.getThreadInfo(threadID);

      // Safely get approval queue
      const queue = Array.isArray(info?.approvalQueue)
        ? info.approvalQueue
        : [];

      // No pending users
      if (queue.length === 0) {
        return message.reply(
          "There are currently no users in the approval queue."
        );
      }

      // Handle all command
      if (args.length > 0 && args[0].toLowerCase() === "all") {
        await message.reply(
          `Starting to add ${queue.length} pending member${queue.length > 1 ? "s" : ""} one by one. Please wait...`
        );

        let successCount = 0;
        let failCount = 0;

        for (const user of queue) {
          const uid =
            user?.requesterID ||
            user?.userID ||
            user?.id;

          if (!uid) {
            failCount++;
            continue;
          }

          try {
            await api.addUserToGroup(uid, threadID);
            successCount++;
          } catch (err) {
            failCount++;
            console.error(
              `Failed to add pending user ${uid}:`,
              err?.message || err
            );
          }

          // Delay between requests to reduce Facebook rate-limit issues
          await sleep(1500);
        }

        return message.reply(
          `Approval process completed successfully.\n\nSuccessfully added: ${successCount}\nFailed to add: ${failCount}`
        );
      }

      // Get user IDs for name lookup
      const uids = queue
        .map(user =>
          user?.requesterID ||
          user?.userID ||
          user?.id
        )
        .filter(Boolean);

      let usersData = {};

      if (uids.length > 0) {
        try {
          usersData = await api.getUserInfo(uids);
        } catch (err) {
          console.error(
            "Failed to fetch user information:",
            err?.message || err
          );
        }
      }

      // Display pending list
      if (args.length === 0) {
        let msg =
          `Pending Member List\n` +
          `Total: ${queue.length}\n` +
          `━━━━━━━━━━━━━━━━━━\n`;

        queue.forEach((user, index) => {
          const uid =
            user?.requesterID ||
            user?.userID ||
            user?.id ||
            "Unknown";

          const name =
            usersData?.[uid]?.name ||
            user?.name ||
            "Facebook User";

          msg +=
            `${index + 1}. Name: ${name}\n` +
            `UID: ${uid}\n` +
            `━━━━━━━━━━━━━━━━━━\n`;
        });

        return message.reply(msg.slice(0, 4000));
      }

      // Invalid argument
      return message.reply(
        "Invalid command.\n\nUse pnduser to view the pending list.\nUse pnduser all to add all pending members."
      );

    } catch (error) {
      console.error("pnduser error:", error);

      return message.reply(
        "An error occurred while processing the approval queue.\nPlease try again later."
      );
    }
  }
};
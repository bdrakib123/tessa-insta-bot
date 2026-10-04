const fs = require("fs-extra");
const path = require("path");

module.exports = {
  config: {
    name: "trypair",
    aliases: ["tp"],
    version: "2.0",
    author: "Rakib",
    countDown: 5,
    role: 0,
    shortDescription: "Randomly use pair/fun commands",
    longDescription: "Selects a random command and automatically targets a random group member.",
    category: "fun",
    guide: "{pn}"
  },

  onStart: async function ({
    api,
    event,
    message,
    usersData,
    threadsData
  }) {

    const commandList = [
      "angry","bestu","bonk","bro","condom","crush","dance",
      "divorce","engaged","family","fight","findpair","gay",
      "hack","hero","heroine","hug","jail","kill","kiss",
      "lesbu","love","married","marry","murgi","myboy",
      "mygirl","myking","myqueen","pair","pairme","pregnant",
      "propose","prs","ps","rajakar","rank","reject","rip",
      "salami","sis","slap","takla","toilet","trash","tus",
      "us","usta"
    ];

    const randomCommand =
      commandList[Math.floor(Math.random() * commandList.length)];

    const commandPath = path.join(
      __dirname,
      `${randomCommand}.js`
    );

    if (!fs.existsSync(commandPath)) {
      return message.reply(
        `❌ Command file পাওয়া যায়নি!\n\n🎲 ${randomCommand}.js`
      );
    }

    let command;

    try {
      delete require.cache[require.resolve(commandPath)];
      command = require(commandPath);
    } catch (err) {
      console.error(`[TRYPPAIR] Require error:`, err);
      return message.reply(
        `❌ ${randomCommand} command load করা যায়নি।`
      );
    }

    if (!command || typeof command.onStart !== "function") {
      return message.reply(
        `❌ ${randomCommand} command-এর onStart পাওয়া যায়নি।`
      );
    }

    // ==========================================
    // EXISTING REPLY / MENTION TARGET
    // ==========================================

    let targetID = null;
    let targetName = "Unknown";

    if (
      event.type === "message_reply" &&
      event.messageReply?.senderID
    ) {
      targetID = String(event.messageReply.senderID);
    }

    if (
      !targetID &&
      event.mentions &&
      Object.keys(event.mentions).length
    ) {
      targetID = String(Object.keys(event.mentions)[0]);
    }

    // ==========================================
    // RANDOM GROUP TARGET
    // ==========================================

    if (!targetID) {
      try {
        let members = [];

        try {
          const threadData =
            await threadsData.get(event.threadID);

          if (
            threadData?.members &&
            Array.isArray(threadData.members)
          ) {
            members = threadData.members.map(m => ({
              id: String(m.userID),
              name: m.name
            }));
          }
        } catch (err) {
          console.log(
            "[TRYPPAIR] threadsData failed:",
            err.message
          );
        }

        if (!members.length) {
          const threadInfo =
            await api.getThreadInfo(event.threadID);

          const rawUserInfo =
            threadInfo?.userInfo || {};

          if (Array.isArray(rawUserInfo)) {
            members = rawUserInfo.map(u => ({
              id: String(u.id || u.userID),
              name:
                u.name ||
                u.fullName ||
                u.firstName
            }));
          } else {
            members = Object.entries(rawUserInfo).map(
              ([id, u]) => ({
                id: String(u?.id || id),
                name:
                  u?.name ||
                  u?.fullName ||
                  u?.firstName
              })
            );
          }
        }

        const botID =
          String(api.getCurrentUserID());

        const senderID =
          String(event.senderID);

        members = members.filter(
          m =>
            m.id &&
            m.id !== botID &&
            m.id !== senderID
        );

        if (!members.length) {
          return message.reply(
            "❌ এই group-এ target করার মতো অন্য কোনো member পাওয়া যায়নি।"
          );
        }

        const selected =
          members[
            Math.floor(
              Math.random() * members.length
            )
          ];

        targetID = String(selected.id);
        targetName = selected.name || "Unknown";

      } catch (err) {
        console.error(
          "[TRYPPAIR] Target error:",
          err
        );

        return message.reply(
          "❌ Group member থেকে random target নেওয়া যায়নি।"
        );
      }
    }

    // ==========================================
    // TARGET NAME
    // ==========================================

    if (!targetName || targetName === "Unknown") {
      try {
        targetName =
          await usersData.getName(targetID);
      } catch {
        targetName = "Unknown";
      }
    }

    // ==========================================
    // TARGET EVENT
    // ==========================================

    const targetEvent = {
      ...event,

      mentions: {
        ...(event.mentions || {}),
        [targetID]: targetName
      },

      messageReply: {
        ...(event.messageReply || {}),
        senderID: targetID,
        body: targetName,
        attachments:
          event.messageReply?.attachments || []
      },

      type: "message_reply"
    };

    console.log(
      `[TRYPPAIR] 🎲 ${randomCommand} → ${targetID} (${targetName})`
    );

    // ==========================================
    // EXECUTE
    // ==========================================

    try {
      await command.onStart({
        api,
        event: targetEvent,
        message,
        usersData,
        threadsData,
        args: [targetID],
        commandName: randomCommand
      });
    } catch (err) {
      console.error(
        `[TRYPPAIR] ${randomCommand} failed:`,
        err
      );

      return message.reply(
        `❌ Random command চালাতে সমস্যা হয়েছে!\n\n` +
        `🎲 Command: ${randomCommand}\n` +
        `👤 Target: ${targetName}`
      );
    }
  }
};

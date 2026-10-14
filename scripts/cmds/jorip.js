const { loadOwner } = require("../../hoon/customId/ownerUid");
const { loadBox } = require("../../hoon/customId/ownBox");

module.exports = {
  config: {
    name: "jorip",
    aliases: ["survey"],
    version: "13.1",
    author: "Hoon",
    countDown: 5,
    role: 0,
    category: "system"
  },

  langs: {
    en: {
      notOwner: "❌ Owner only command.",
      noContent: "Please provide survey text."
    },
    bn: {
      notOwner: "❌ এই কমান্ড শুধু Owner ব্যবহার করতে পারবে।",
      noContent: "কমান্ডের পরে জোরিপ লিখো।"
    }
  },

  // ================= START =================
  onStart: async function ({
    api,
    message,
    event,
    args,
    threadsData,
    getLang
  }) {
    // Load owner UID
    const ownerUIDsRaw = await loadOwner();

    const ownerUIDs = Array.isArray(ownerUIDsRaw)
      ? ownerUIDsRaw.map(String)
      : [String(ownerUIDsRaw)];

    const senderID = String(event.senderID);

    if (!ownerUIDs.includes(senderID)) {
      return message.reply(getLang("notOwner"));
    }

    let content = args.join(" ").trim();

    if (!content && event.messageReply?.body) {
      content = event.messageReply.body;
    }

    if (!content) {
      return message.reply(getLang("noContent"));
    }

    const progressMsg = await message.reply("🚀 Jorip starting...");

    // ================= GET ALL THREADS =================
    let allThreads = [];

    try {
      if (threadsData?.getAll) {
        allThreads = await threadsData.getAll();
      }
    } catch (error) {
      console.error("[JORIP] threadsData.getAll error:", error);
    }

    if (
      (!allThreads || allThreads.length === 0) &&
      global.db?.allThreadData
    ) {
      allThreads = global.db.allThreadData;
    }

    if (!allThreads || allThreads.length === 0) {
      return api.editMessage(
        "❌ No thread data found.",
        progressMsg.messageID
      );
    }

    // ================= TARGETS =================
    // শুধু actual group thread + bot member থাকা group
    const botID = api.getCurrentUserID();

    const targets = allThreads
      .filter(t => t.isGroup === true)
      .filter(t =>
        Array.isArray(t.members) &&
        t.members.some(m => String(m.userID) === String(botID))
      )
      .filter(t => !(t.banned?.status || t.data?.banned?.status))
      .map(t => t.threadID || t.id)
      .filter(Boolean)
      .map(String);

    const total = targets.length;

    if (total === 0) {
      return api.editMessage(
        "❌ No valid group found.",
        progressMsg.messageID
      );
    }

    let sent = 0;
    let failed = 0;
    let editCount = 0;

    const surveyBody =
      "📊 𝐉𝐎𝐑𝐈𝐏\n\n" +
      content +
      "\n\n👉 Reply to this message to give your opinion.";

    // ================= SEND SURVEY =================
    for (const tid of targets) {
      api.sendMessage(surveyBody, tid, (err, info) => {
        if (!err && info?.messageID) {
          global.GoatBot.onReply.set(info.messageID, {
            commandName: this.config.name,
            type: "joripReply"
          });

          sent++;
        } else {
          failed++;

          console.error(
            `[JORIP] Failed to send to thread ${tid}:`,
            err || "Unknown error"
          );
        }

        const processed = sent + failed;

        // Progress update
        if (processed % 50 === 0 && editCount < 5) {
          editCount++;

          api.editMessage(
            `📡 Progress\nTotal: ${total}\nProcessed: ${processed}\nSent: ${sent}\nFailed: ${failed}`,
            progressMsg.messageID
          );
        }

        // Finished
        if (processed === total) {
          api.editMessage(
            `✅ Completed!\n\nTotal: ${total}\nSent: ${sent}\nFailed: ${failed}`,
            progressMsg.messageID
          );
        }
      });

      // Small delay to avoid sending too aggressively
      await new Promise(resolve => setTimeout(resolve, 120));
    }
  },

  // ================= REPLY SYSTEM =================
  onReply: async function ({
    api,
    event,
    Reply,
    usersData,
    threadsData
  }) {
    const senderID = String(event.senderID);
    const threadID = String(event.threadID);
    const messageID = event.messageID;
    const text = event.body || "(no text)";

    // ================= LOAD OWNER + ADMIN BOX =================
    const ownerUIDsRaw = await loadOwner();
    const adminBoxesRaw = await loadBox();

    const ownerUIDs = Array.isArray(ownerUIDsRaw)
      ? ownerUIDsRaw.map(String)
      : [String(ownerUIDsRaw)];

    const adminThreadIDs = Array.isArray(adminBoxesRaw)
      ? adminBoxesRaw.map(String)
      : [String(adminBoxesRaw)];

    // ================= USER SIDE =================
    if (
      Reply.type === "joripReply" ||
      Reply.type === "ownerReplyBack"
    ) {
      let userName = "User";
      let threadName = "Unknown Group";

      try {
        userName = await usersData.getName(senderID);
      } catch (error) {
        console.error("[JORIP] getName error:", error);
      }

      try {
        const info = await threadsData.get(threadID);

        threadName =
          info?.threadName ||
          info?.name ||
          "Unknown Group";
      } catch (error) {
        console.error("[JORIP] getThread error:", error);
      }

      const forwardText =
        "📩 𝐉𝐎𝐑𝐈𝐏 𝐑𝐄𝐒𝐏𝐎𝐍𝐒𝐄\n\n" +
        "👤 User: " +
        userName +
        "\n" +
        "👥 Group: " +
        threadName +
        "\n\n" +
        "💬 " +
        text;

      // Forward response to all admin boxes
      for (const adminID of adminThreadIDs) {
        api.sendMessage(
          forwardText,
          adminID,
          (err, info) => {
            if (!err && info?.messageID) {
              global.GoatBot.onReply.set(info.messageID, {
                commandName: this.config.name,
                type: "ownerReply",

                originalThreadID: threadID,
                originalUserID: senderID,
                originalMessage: text
              });
            } else if (err) {
              console.error(
                `[JORIP] Failed to forward response to ${adminID}:`,
                err
              );
            }
          }
        );
      }

      // FIXED:
      // Old:
      // api.setMessageReaction("✅", event.messageID, event.threadID, () => {}, true);

      return api.setMessageReaction(
        "✅",
        messageID,
        threadID
      );
    }

    // ================= OWNER SIDE =================
    if (Reply.type === "ownerReply") {
      // Only owner can reply
      if (!ownerUIDs.includes(senderID)) {
        return;
      }

      const targetThread = String(Reply.originalThreadID);
      const targetUser = String(Reply.originalUserID);
      const originalMessage = Reply.originalMessage || "";

      let userName = "User";

      try {
        userName = await usersData.getName(targetUser);
      } catch (error) {
        console.error("[JORIP] target user getName error:", error);
      }

      const mentionTag = `@${userName}`;

      const bodyText =
        "📢 𝐎𝐖𝐍𝐄𝐑 𝐑𝐄𝐏𝐋𝐘\n\n" +
        "🔁 Replying to:\n" +
        `"${originalMessage}"\n\n` +
        `${mentionTag}\n\n` +
        text;

      api.sendMessage(
        {
          body: bodyText,
          mentions: [
            {
              id: targetUser,
              tag: mentionTag
            }
          ]
        },
        targetThread,
        (err, info) => {
          if (!err && info?.messageID) {
            global.GoatBot.onReply.set(info.messageID, {
              commandName: this.config.name,
              type: "ownerReplyBack"
            });
          } else if (err) {
            console.error(
              `[JORIP] Failed to send owner reply to ${targetThread}:`,
              err
            );
          }
        }
      );

      // FIXED:
      // Old:
      // api.setMessageReaction("✅", event.messageID, event.threadID, () => {}, true);

      return api.setMessageReaction(
        "✅",
        messageID,
        threadID
      );
    }
  }
};

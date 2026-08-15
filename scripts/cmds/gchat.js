module.exports = {
  config: {
    name: "gchat",
    aliases: ["gcchat"],
    version: "18.1",
    author: "Rakib",
    countDown: 5,
    role: 0,
    category: "system"
  },

  langs: {
    en: {
      noContent: "Please provide survey text."
    },
    bn: {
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
    // যে গ্রুপ থেকে gchat চালানো হয়েছে
    const adminThreadID = String(event.threadID);

    let content = args.join(" ").trim();

    if (!content && event.messageReply?.body) {
      content = event.messageReply.body;
    }

    if (!content) {
      return message.reply(getLang("noContent"));
    }

    const progressMsg = await message.reply(
      "🚀 𝐆-𝐂𝐇𝐀𝐓 𝐒𝐓𝐀𝐑𝐓𝐈𝐍𝐆..."
    );

    // ================= GET ALL THREADS =================
    let allThreads = [];

    try {
      if (threadsData?.getAll) {
        allThreads = await threadsData.getAll();
      }
    } catch (error) {
      console.error("[GCHAT] getAll error:", error);
    }

    // Fallback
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

    // ================= TARGET THREADS =================
    const targets = allThreads
      .filter(t => !(t.banned?.status || t.data?.banned?.status))
      .map(t => t.threadID || t.id)
      .filter(Boolean)
      .map(String);

    if (targets.length === 0) {
      return api.editMessage(
        "❌ No valid group found.",
        progressMsg.messageID
      );
    }

    const surveyBody =
      "📩 𝐆𝐋𝐎𝐁𝐀𝐋 𝐂𝐇𝐀𝐓\n\n" +
      content +
      "\n\n👉 Reply to this message to give your opinion.";

    let success = 0;
    let fail = 0;

    // ================= SEND TO ALL GROUPS =================
    for (const tid of targets) {
      await new Promise(resolve => {
        api.sendMessage(
          surveyBody,
          tid,
          (err, info) => {
            if (!err && info?.messageID) {
              success++;

              global.GoatBot.onReply.set(info.messageID, {
                commandName: this.config.name,
                type: "joripReply",

                // Reply কোন group থেকে এসেছে
                adminThreadID,

                // Original G-CHAT text
                originalMessage: content
              });
            } else {
              fail++;

              if (err) {
                console.error(
                  `[GCHAT] Failed to send to ${tid}:`,
                  err
                );
              }
            }

            resolve();
          }
        );
      });

      // Small delay
      await new Promise(resolve =>
        setTimeout(resolve, 120)
      );
    }

    // ================= FINISHED =================
    return api.editMessage(
      `✅ G-CHAT FINISHED\n\n📤 Sent: ${success}\n❌ Failed: ${fail}`,
      progressMsg.messageID
    );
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

    // ================= USER INFO =================
    let senderName = "User";
    let currentGroupName = "Unknown Group";

    try {
      senderName = await usersData.getName(senderID);
    } catch (error) {
      console.error(
        "[GCHAT] getName error:",
        error
      );
    }

    try {
      const info = await threadsData.get(threadID);

      currentGroupName =
        info?.threadName ||
        info?.name ||
        "Unknown Group";
    } catch (error) {
      console.error(
        "[GCHAT] getThread error:",
        error
      );
    }

    const previousMessage =
      Reply.originalMessage ||
      "(no previous message)";

    const formattedMessage =
      "📢 𝐆-𝐂𝐇𝐀𝐓 𝐑𝐄𝐏𝐋𝐘\n\n" +
      "👤 From: " +
      senderName +
      "\n" +
      "👥 Group: " +
      currentGroupName +
      "\n\n" +
      "🔁 Replying to:\n" +
      `"${previousMessage}"\n\n` +
      text;

    // =====================================================
    // USER → ADMIN
    // =====================================================
    if (
      Reply.type === "joripReply" ||
      Reply.type === "ownerReplyBack"
    ) {
      const adminThreadID = Reply.adminThreadID;

      if (!adminThreadID) {
        console.error(
          "[GCHAT] Missing adminThreadID in Reply"
        );

        return api.setMessageReaction(
          "❌",
          messageID,
          threadID
        );
      }

      api.sendMessage(
        formattedMessage,
        adminThreadID,
        (err, info) => {
          if (!err && info?.messageID) {
            global.GoatBot.onReply.set(info.messageID, {
              commandName: this.config.name,
              type: "ownerReply",

              // User's original group
              originalThreadID: threadID,

              // User who replied
              originalUserID: senderID,

              // Admin group
              adminThreadID,

              // User's response
              originalMessage: text
            });
          } else if (err) {
            console.error(
              "[GCHAT] Failed to send user response to admin:",
              err
            );
          }
        }
      );

      // FIXED FCA SIGNATURE
      return api.setMessageReaction(
        "✅",
        messageID,
        threadID
      );
    }

    // =====================================================
    // ADMIN → USER
    // =====================================================
    if (Reply.type === "ownerReply") {
      const targetThread = Reply.originalThreadID;
      const targetUser = Reply.originalUserID;

      if (!targetThread || !targetUser) {
        console.error(
          "[GCHAT] Missing targetThread or targetUser"
        );

        return api.setMessageReaction(
          "❌",
          messageID,
          threadID
        );
      }

      let targetUserName = "User";

      try {
        targetUserName =
          await usersData.getName(
            String(targetUser)
          );
      } catch (error) {
        console.error(
          "[GCHAT] target user getName error:",
          error
        );
      }

      const mentionTag = `@${targetUserName}`;

      api.sendMessage(
        {
          body: formattedMessage,
          mentions: [
            {
              id: String(targetUser),
              tag: mentionTag
            }
          ]
        },
        targetThread,
        (err, info) => {
          if (!err && info?.messageID) {
            global.GoatBot.onReply.set(info.messageID, {
              commandName: this.config.name,
              type: "ownerReplyBack",

              adminThreadID:
                Reply.adminThreadID,

              originalThreadID:
                targetThread,

              originalUserID:
                targetUser,

              originalMessage:
                text
            });
          } else if (err) {
            console.error(
              "[GCHAT] Failed to send admin reply:",
              err
            );
          }
        }
      );

      // FIXED FCA SIGNATURE
      return api.setMessageReaction(
        "✅",
        messageID,
        threadID
      );
    }
  }
};

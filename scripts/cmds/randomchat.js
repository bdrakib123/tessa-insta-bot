const { getStreamsFromAttachment } = global.utils;

const mediaTypes = [
  "photo",
  "png",
  "animated_image",
  "video",
  "audio"
];

const groupCache = {};
const listMessageCache = {};

module.exports = {
  config: {
    name: "randomchat",
    aliases: ["rchat"],
    version: "3.0.0",
    author: "Rakib",
    countDown: 2,
    role: {
      onStart: 4,
      onReply: 0
    },
    shortDescription: "Random chat between groups with reply loop",
    category: "Communication",
    guide: {
      en:
        "{pn} list\n" +
        "{pn} [Serial/TID] [Message]\n" +
        "Reply: [Message]\n" +
        "Reply: [Serial] [Message]"
    }
  },

  // ============================================================
  // ON START
  // ============================================================
  onStart: async function ({
    api,
    event,
    args,
    usersData,
    commandName
  }) {
    const {
      threadID,
      messageID,
      senderID,
      attachments = []
    } = event;

    // ==========================================================
    // GROUP LIST
    // ==========================================================
    if (
      args[0] &&
      args[0].toLowerCase() === "list"
    ) {
      try {
        const list = await api.getThreadList(
          100,
          null,
          ["INBOX"]
        );

        let msg = "┏━━━❰ GROUP LIST ❱━━━┓\n\n";
        let count = 1;

        groupCache[threadID] = {};

        for (const item of list) {
          if (
            item.isGroup &&
            String(item.threadID) !== String(threadID)
          ) {
            msg +=
              `${count}. 🏷️ ${item.name || "Unnamed Group"}\n` +
              `🆔 ${item.threadID}\n\n`;

            groupCache[threadID][String(count)] =
              String(item.threadID);

            count++;
          }
        }

        if (count === 1) {
          return api.sendMessage(
            "❌ No other groups found!",
            threadID,
            messageID
          );
        }

        msg +=
          "┗━━━━━━━━━━━━━━━━━━┛\n" +
          "💡 Usage:\n" +
          "• .rchat [Number] [Message]\n" +
          "• Reply → [Message]\n" +
          "• Reply → [Number] [Message]";

        // ------------------------------------------------------
        // Delete previous LIST message if one exists
        // ------------------------------------------------------
        if (listMessageCache[threadID]) {
          try {
            await api.unsendMessage(
              listMessageCache[threadID]
            );
          } catch (e) {
            console.error(
              "[RCHAT] Old list delete failed:",
              e.message
            );
          }

          delete listMessageCache[threadID];
        }

        const sent = await api.sendMessage(
          msg,
          threadID,
          messageID
        );

        // ------------------------------------------------------
        // Save ONLY the LIST message ID
        // ------------------------------------------------------
        if (sent && sent.messageID) {
          listMessageCache[threadID] =
            sent.messageID;
        }

        return;
      } catch (err) {
        console.error(
          "[RCHAT LIST ERROR]",
          err
        );

        return api.sendMessage(
          "❌ Error: Could not fetch the group list.",
          threadID,
          messageID
        );
      }
    }

    // ==========================================================
    // TARGET + MESSAGE
    // ==========================================================
    let targetTID = args[0];
    const content = args.slice(1).join(" ").trim();

    if (!targetTID || !content) {
      return api.sendMessage(
        "⚠️ Please provide a Serial Number/TID and a message.\n\n" +
        "Example:\n" +
        ".rchat 3 Hello",
        threadID,
        messageID
      );
    }

    // ==========================================================
    // SERIAL → TID
    // ==========================================================
    if (
      /^\d+$/.test(String(targetTID)) &&
      String(targetTID).length <= 3
    ) {
      const serial = String(targetTID);

      if (
        !groupCache[threadID] ||
        !groupCache[threadID][serial]
      ) {
        return api.sendMessage(
          "❌ Serial number not found.\n" +
          "Please run `.rchat list` first.",
          threadID,
          messageID
        );
      }

      targetTID =
        groupCache[threadID][serial];
    }

    // ==========================================================
    // DELETE ONLY THE GROUP LIST MESSAGE
    // ==========================================================
    if (listMessageCache[threadID]) {
      try {
        await api.unsendMessage(
          listMessageCache[threadID]
        );
      } catch (e) {
        console.error(
          "[RCHAT LIST DELETE ERROR]",
          e.message
        );
      }

      delete listMessageCache[threadID];
    }

    // ==========================================================
    // SENDER NAME
    // ==========================================================
    let senderName = "Unknown";

    try {
      senderName =
        await usersData.getName(senderID) ||
        "Unknown";
    } catch (e) {
      console.error(
        "[RCHAT NAME ERROR]",
        e.message
      );
    }

    // ==========================================================
    // ATTACHMENTS
    // ==========================================================
    let attachment = [];

    try {
      const allAttachments = [
        ...attachments,
        ...(event.messageReply?.attachments || [])
      ].filter(item =>
        mediaTypes.includes(item.type)
      );

      if (allAttachments.length > 0) {
        attachment =
          await getStreamsFromAttachment(
            allAttachments
          );
      }
    } catch (e) {
      console.error(
        "[RCHAT ATTACHMENT ERROR]",
        e.message
      );
    }

    // ==========================================================
    // FORM MESSAGE
    // ==========================================================
    const formMessage = {
      body:
        `🔗 RANDOM CHAT CONNECTED\n` +
        `━━━━━━━━━━━━━━━━━━\n` +
        `👤 From: ${senderName}\n` +
        `💬 Message: ${content}\n` +
        `━━━━━━━━━━━━━━━━━━\n` +
        `↩️ Reply to continue`,
      ...(attachment.length
        ? { attachment }
        : {})
    };

    // ==========================================================
    // SEND
    // ==========================================================
    try {
      api.sendMessage(
        formMessage,
        targetTID,
        (err, info) => {
          if (err) {
            console.error(
              "[RCHAT SEND ERROR]",
              err
            );

            return api.sendMessage(
              "❌ Failed to send message to target group.",
              threadID,
              messageID
            );
          }

          if (!info || !info.messageID) {
            console.error(
              "[RCHAT] No messageID returned."
            );
            return;
          }

          // ----------------------------------------------------
          // CREATE REPLY BRIDGE
          // ----------------------------------------------------
          global.GoatBot.onReply.set(
            info.messageID,
            {
              commandName,

              targetMessageID: info.messageID,

              sourceTID: String(threadID),
              targetTID: String(targetTID),

              sourceMessageID: messageID
            }
          );
        }
      );

      return api.sendMessage(
        `✅ Message sent successfully!\n` +
        `🔗 Connected Group: ${targetTID}`,
        threadID,
        messageID
      );
    } catch (err) {
      console.error(
        "[RCHAT MAIN ERROR]",
        err
      );

      return api.sendMessage(
        "❌ Error: Failed to send the message.",
        threadID,
        messageID
      );
    }
  },

  // ============================================================
  // REPLY SYSTEM
  // ============================================================
  onReply: async function ({
    api,
    event,
    Reply,
    usersData,
    commandName
  }) {
    const {
      threadID,
      messageID,
      senderID,
      body,
      attachments = []
    } = event;

    // ==========================================================
    // VALIDATE
    // ==========================================================
    if (
      !Reply ||
      !Reply.sourceTID ||
      !Reply.targetTID
    ) {
      console.error(
        "[RCHAT] Invalid Reply object:",
        Reply
      );
      return;
    }

    const currentTID =
      String(threadID);

    const sourceTID =
      String(Reply.sourceTID);

    const targetTID =
      String(Reply.targetTID);

    // ==========================================================
    // DETERMINE DIRECTION
    // ==========================================================
    let sendToTID;

    if (currentTID === sourceTID) {
      // SOURCE → TARGET
      sendToTID = targetTID;
    } else if (currentTID === targetTID) {
      // TARGET → SOURCE
      sendToTID = sourceTID;
    } else {
      console.error(
        "[RCHAT] Unknown reply thread:",
        currentTID
      );
      return;
    }

    // ==========================================================
    // REPLY TEXT
    // ==========================================================
    const rawBody =
      typeof body === "string"
        ? body.trim()
        : "";

    if (!rawBody && !attachments.length) {
      return;
    }

    // ==========================================================
    // SERIAL REDIRECT FROM REPLY
    //
    // Example:
    // Reply: 3 Hello
    //
    // → sends Hello to group #3
    // ==========================================================
    let finalText = rawBody;

    const serialMatch =
      rawBody.match(/^(\d{1,3})(?:\s+([\s\S]*))?$/);

    if (
      serialMatch &&
      groupCache[threadID]
    ) {
      const serial =
        serialMatch[1];

      const requestedTID =
        groupCache[threadID][serial];

      if (requestedTID) {
        sendToTID = String(requestedTID);

        finalText =
          serialMatch[2]
            ? serialMatch[2].trim()
            : "";

        // ------------------------------------------------------
        // If only number was given, don't send empty message
        // ------------------------------------------------------
        if (
          !finalText &&
          !attachments.length
        ) {
          return api.sendMessage(
            `⚠️ Group #${serial} selected, but no message was provided.`,
            threadID,
            messageID
          );
        }
      }
    }

    // ==========================================================
    // SENDER NAME
    // ==========================================================
    let senderName = "Unknown";

    try {
      senderName =
        await usersData.getName(senderID) ||
        "Unknown";
    } catch (e) {
      console.error(
        "[RCHAT NAME ERROR]",
        e.message
      );
    }

    // ==========================================================
    // ATTACHMENTS
    // ==========================================================
    let attachment = [];

    try {
      const validAttachments =
        attachments.filter(item =>
          mediaTypes.includes(item.type)
        );

      if (validAttachments.length) {
        attachment =
          await getStreamsFromAttachment(
            validAttachments
          );
      }
    } catch (e) {
      console.error(
        "[RCHAT ATTACHMENT ERROR]",
        e.message
      );
    }

    // ==========================================================
    // MESSAGE
    // ==========================================================
    const formMessage = {
      body:
        `📩 RCHAT REPLY\n` +
        `━━━━━━━━━━━━━━━━━━\n` +
        `👤 From: ${senderName}\n` +
        `💬 Message: ${
          finalText || "Sent an attachment"
        }\n` +
        `━━━━━━━━━━━━━━━━━━\n` +
        `↩️ Reply to continue`,
      ...(attachment.length
        ? { attachment }
        : {})
    };

    // ==========================================================
    // SEND + RE-REGISTER REPLY
    // ==========================================================
    try {
      api.sendMessage(
        formMessage,
        sendToTID,
        async (err, info) => {
          if (err) {
            console.error(
              "[RCHAT REPLY SEND ERROR]",
              err
            );

            try {
              api.setMessageReaction(
                "❌",
                messageID,
                threadID,
                () => {},
                true
              );
            } catch (e) {}

            return;
          }

          if (
            !info ||
            !info.messageID
          ) {
            console.error(
              "[RCHAT] Reply messageID missing."
            );
            return;
          }

          // ====================================================
          // KEEP REPLY LOOP ALIVE
          // ====================================================
          global.GoatBot.onReply.set(
            info.messageID,
            {
              commandName,

              targetMessageID:
                info.messageID,

              sourceTID:
                sourceTID,

              targetTID:
                targetTID,

              sourceMessageID:
                messageID
            }
          );

          // ====================================================
          // SUCCESS REACTION
          // ====================================================
          try {
            api.setMessageReaction(
              "✅",
              messageID,
              threadID,
              () => {},
              true
            );
          } catch (e) {}
        }
      );
    } catch (err) {
      console.error(
        "[RCHAT REPLY ERROR]",
        err
      );

      try {
        api.setMessageReaction(
          "❌",
          messageID,
          threadID,
          () => {},
          true
        );
      } catch (e) {}
    }
  }
};

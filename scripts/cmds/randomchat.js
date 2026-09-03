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

// ============================================================
// DELETE ONLY GROUP LIST MESSAGE
// ============================================================
async function deleteListMessage(api, threadID) {
  const listMID = listMessageCache[threadID];

  if (!listMID)
    return;

  try {
    await api.unsendMessage(listMID);
  } catch (err) {
    console.error(
      "[RCHAT] Failed to delete list:",
      err.message
    );
  }

  delete listMessageCache[threadID];
}

module.exports = {
  config: {
    name: "randomchat",
    aliases: ["rchat"],
    version: "4.1.0",
    author: "Rakib",
    countDown: 2,

    role: {
      onStart: 4,
      onReply: 0
    },

    shortDescription:
      "Rchat with unlimited reply loop",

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

        let msg =
          "┏━━━❰GROUP LIST❱━━━┓\n\n";

        let count = 1;

        // IMPORTANT:
        // Same cache system as your original code
        groupCache[threadID] = {};

        list.forEach(item => {
          if (
            item.isGroup &&
            item.threadID !== threadID
          ) {
            msg +=
              `${count}. 🏷️ ${item.name || "Unnamed Group"}\n` +
              `🆔 ${item.threadID}\n\n`;

            groupCache[threadID][count] =
              item.threadID;

            count++;
          }
        });

        if (count === 1) {
          return api.sendMessage(
            "❌ No other groups found!",
            threadID,
            messageID
          );
        }

        msg +=
          "┗━━━━━━━━━━━━┛\n" +
          "💡 Usage: .rchat [Number] [Message]\n" +
          "💡 Reply: [Number] [Message]";

        // ------------------------------------------------------
        // Delete previous LIST ONLY
        // ------------------------------------------------------
        await deleteListMessage(
          api,
          threadID
        );

        // ------------------------------------------------------
        // Send LIST
        // ------------------------------------------------------
        return api.sendMessage(
          msg,
          threadID,
          (err, info) => {
            if (err) {
              console.error(
                "[RCHAT LIST SEND ERROR]",
                err
              );
              return;
            }

            // --------------------------------------------------
            // Save ONLY list message ID
            // --------------------------------------------------
            if (
              info &&
              info.messageID
            ) {
              listMessageCache[threadID] =
                info.messageID;
            }
          }
        );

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
    let targetTID =
      args[0];

    const content =
      args
        .slice(1)
        .join(" ")
        .trim();

    if (
      !targetTID ||
      !content
    ) {
      return api.sendMessage(
        "⚠️ Please provide a Serial Number or TID and a message.\n\n" +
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
      /^\d+$/.test(
        String(targetTID)
      ) &&
      String(targetTID).length <= 3
    ) {
      const serial =
        String(targetTID);

      if (
        groupCache[threadID] &&
        groupCache[threadID][serial]
      ) {
        targetTID =
          groupCache[threadID][serial];
      } else {
        return api.sendMessage(
          "❌ Serial number not found. Please run '.rchat list' first.",
          threadID,
          messageID
        );
      }
    }

    // ==========================================================
    // SAVE SERIAL MAP BEFORE LIST DELETE
    // ==========================================================
    const savedGroupMap =
      groupCache[threadID]
        ? {
            ...groupCache[threadID]
          }
        : {};

    // ==========================================================
    // DELETE ONLY LIST MESSAGE
    // ==========================================================
    await deleteListMessage(
      api,
      threadID
    );

    // ==========================================================
    // SENDER NAME
    // ==========================================================
    let senderName =
      "Unknown";

    try {
      senderName =
        await usersData.getName(
          senderID
        ) || "Unknown";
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
        mediaTypes.includes(
          item.type
        )
      );

      if (
        allAttachments.length
      ) {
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
    // MESSAGE
    // ==========================================================
    const formMessage = {
      body:
        `🔗 random connected group admin\n` +
        `━━━━━━━━━━━━━━━━━━\n` +
        `👤 From: ${senderName}\n` +
        `💬 Message: ${content}\n` +
        `━━━━━━━━━━━━━━━━━━\n` +
        `(Reply to this message to send back!)`,

      ...(attachment.length
        ? { attachment }
        : {})
    };

    // ==========================================================
    // SEND TO TARGET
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

            return;
          }

          if (
            !info ||
            !info.messageID
          ) {
            console.error(
              "[RCHAT] No messageID returned"
            );
            return;
          }

          // ====================================================
          // CREATE REPLY LOOP
          // ====================================================
          global.GoatBot.onReply.set(
            info.messageID,
            {
              commandName,

              targetMessageID:
                info.messageID,

              sourceTID:
                String(threadID),

              targetTID:
                String(targetTID),

              sourceMessageID:
                messageID,

              // Keep serial list alive
              groupMap:
                savedGroupMap
            }
          );
        }
      );

      return api.sendMessage(
        `✅ Message sent successfully!`,
        threadID,
        messageID
      );

    } catch (err) {
      console.error(
        "[RCHAT SEND ERROR]",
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
  // REPLY LOOP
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
        "[RCHAT] Invalid Reply:",
        Reply
      );
      return;
    }

    const currentTID =
      String(threadID);

    const sourceTID =
      String(Reply.sourceTID);

    const connectedTID =
      String(Reply.targetTID);

    // ==========================================================
    // DEFAULT ROUTE
    // ==========================================================
    let sendToTID;

    if (
      currentTID === sourceTID
    ) {
      sendToTID =
        connectedTID;
    } else if (
      currentTID === connectedTID
    ) {
      sendToTID =
        sourceTID;
    } else {
      console.error(
        "[RCHAT] Unknown thread:",
        currentTID
      );
      return;
    }

    // ==========================================================
    // BODY
    // ==========================================================
    const rawBody =
      typeof body === "string"
        ? body.trim()
        : "";

    if (
      !rawBody &&
      !attachments.length
    ) {
      return;
    }

    let finalText =
      rawBody;

    // ==========================================================
    // REPLY SERIAL ROUTING
    //
    // Example:
    //
    // 3 Hello
    //
    // → Group #3
    // ==========================================================
    const serialMatch =
      rawBody.match(
        /^(\d{1,3})(?:\s+([\s\S]*))?$/
      );

    if (
      serialMatch &&
      Reply.groupMap
    ) {
      const serial =
        serialMatch[1];

      const selectedTID =
        Reply.groupMap[serial];

      if (selectedTID) {
        // ----------------------------------------------
        // Send to selected serial group
        // ----------------------------------------------
        sendToTID =
          String(selectedTID);

        finalText =
          serialMatch[2]
            ? serialMatch[2].trim()
            : "";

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
    let senderName =
      "Unknown";

    try {
      senderName =
        await usersData.getName(
          senderID
        ) || "Unknown";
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
          mediaTypes.includes(
            item.type
          )
        );

      if (
        validAttachments.length
      ) {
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
    // FORM MESSAGE
    // ==========================================================
    const formMessage = {
      body:
        `📩 Rchat Reply from ${senderName}\n` +
        `━━━━━━━━━━━━━━━━━━\n` +
        `${finalText || "Sent an attachment"}\n` +
        `━━━━━━━━━━━━━━━━━━\n` +
        `(Reply to continue)`,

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
        sendToTID,
        (err, info) => {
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
              "[RCHAT] No reply messageID"
            );
            return;
          }

          // ====================================================
          // KEEP LOOP ALIVE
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
                connectedTID,

              sourceMessageID:
                messageID,

              // Keep serial mapping
              groupMap:
                Reply.groupMap || {}
            }
          );

          // ====================================================
          // REACTION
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

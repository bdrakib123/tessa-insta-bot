const { getStreamsFromAttachment } = global.utils;
const adultOutgoing = require("../../bot/handler/adultOutgoing");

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
    version: "5.0.0",
    author: "Hoon",
    countDown: 2,

    role: {
      onStart: 4,
      onReply: 0
    },

    shortDescription: "Random chat between active groups",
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
  // GET ACTIVE GROUPS
  // ============================================================
  getActiveGroups: async function ({
    threadsData,
    api,
    currentThreadID
  }) {
    try {
      const allThreads =
        await threadsData.getAll();

      const botID =
        String(api.getCurrentUserID());

      const groups = [];

      for (const item of allThreads) {
        if (
          !item ||
          !item.threadID ||
          !item.isGroup
        ) {
          continue;
        }

        const tid =
          String(item.threadID);

        // Current group বাদ
        if (
          tid === String(currentThreadID)
        ) {
          continue;
        }

        const members =
          Array.isArray(item.members)
            ? item.members
            : [];

        const botMember =
          members.find(member =>
            member &&
            String(member.userID) === botID
          );

        // Bot বর্তমানে group-এ না থাকলে বাদ
        if (
          !botMember ||
          botMember.inGroup !== true
        ) {
          continue;
        }

        groups.push(item);
      }

      // --------------------------------------------------------
      // Remove duplicate TIDs
      // --------------------------------------------------------
      const unique = [];
      const seen = new Set();

      for (const group of groups) {
        const tid =
          String(group.threadID);

        if (seen.has(tid)) {
          continue;
        }

        seen.add(tid);
        unique.push(group);
      }

      return unique;

    } catch (err) {
      console.error(
        "[RCHAT ACTIVE GROUP ERROR]",
        err
      );

      return [];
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
    threadsData,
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
      String(args[0]).toLowerCase() === "list"
    ) {
      try {
        const list =
          await module.exports.getActiveGroups({
            threadsData,
            api,
            currentThreadID: threadID
          });

        console.log(
          `[RCHAT] Active groups found: ${list.length}`
        );

        if (!list.length) {
          return adultOutgoing.bypass(() =>
            api.sendMessage(
              "❌ No other active groups found!",
              threadID,
              undefined,
              messageID
            )
          );
        }

        // ------------------------------------------------------
        // RESET CACHE
        // ------------------------------------------------------
        groupCache[threadID] = {};

        let msg =
          "┏━━━❰ GROUP LIST ❱━━━┓\n\n";

        let count = 1;

        // ------------------------------------------------------
        // BUILD LIST
        // ------------------------------------------------------
        for (const item of list) {
          const tid =
            String(item.threadID);

          const name =
            item.threadName ||
            item.name ||
            "Unnamed Group";

          msg +=
            `${count}. 🏷️ ${name}\n` +
            `🆔 ${tid}\n\n`;

          groupCache[threadID][String(count)] =
            tid;

          count++;
        }

        msg +=
          "┗━━━━━━━━━━━━━━━━━━┛\n\n" +
          `📊 Total Active Groups: ${count - 1}\n\n` +
          "💡 Usage:\n" +
          "• .rchat [Number] [Message]\n" +
          "• .rchat [TID] [Message]\n" +
          "• Reply → [Message]\n" +
          "• Reply → [Number] [Message]";

        // ------------------------------------------------------
        // DELETE OLD LIST
        // ------------------------------------------------------
        if (
          listMessageCache[threadID]
        ) {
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

        // ------------------------------------------------------
        // SEND LIST
        // BYPASS ADULT OUTGOING FILTER
        // ------------------------------------------------------
        const sent =
          await adultOutgoing.bypass(() =>
            api.sendMessage(
              msg,
              threadID,
              undefined,
              messageID
            )
          );

        // ------------------------------------------------------
        // SAVE LIST MESSAGE ID
        // ------------------------------------------------------
        if (
          sent &&
          sent.messageID
        ) {
          listMessageCache[threadID] =
            sent.messageID;
        }

        return;

      } catch (err) {
        console.error(
          "[RCHAT LIST ERROR]",
          err
        );

        return adultOutgoing.bypass(() =>
          api.sendMessage(
            "❌ Error: Could not fetch the active group list.\n\n" +
            `Reason: ${err.message || "Unknown error"}`,
            threadID,
            undefined,
            messageID
          )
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
      return adultOutgoing.bypass(() =>
        api.sendMessage(
          "⚠️ Please provide a Serial Number/TID and a message.\n\n" +
          "Example:\n" +
          ".rchat 3 Hello",
          threadID,
          undefined,
          messageID
        )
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
        !groupCache[threadID] ||
        !groupCache[threadID][serial]
      ) {
        return adultOutgoing.bypass(() =>
          api.sendMessage(
            "❌ Serial number not found.\n\n" +
            "Please run `.rchat list` first.",
            threadID,
            undefined,
            messageID
          )
        );
      }

      targetTID =
        groupCache[threadID][serial];
    }

    targetTID =
      String(targetTID);

    // ==========================================================
    // DELETE LIST
    // ==========================================================
    if (
      listMessageCache[threadID]
    ) {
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
    let senderName =
      "Unknown";

    try {
      senderName =
        await usersData.getName(
          senderID
        ) ||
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
    // SEND TO TARGET
    // ==========================================================
    try {
      await adultOutgoing.bypass(() =>
        new Promise((resolve) => {
          api.sendMessage(
            formMessage,
            targetTID,
            (err, info) => {
              if (err) {
                console.error(
                  "[RCHAT SEND ERROR]",
                  err
                );

                adultOutgoing.bypass(() =>
                  api.sendMessage(
                    "❌ Failed to send message to target group.",
                    threadID,
                    undefined,
                    messageID
                  )
                );

                return resolve();
              }

              if (
                !info ||
                !info.messageID
              ) {
                console.error(
                  "[RCHAT] No messageID returned."
                );

                return resolve();
              }

              // ------------------------------------------------
              // CREATE REPLY BRIDGE
              // ------------------------------------------------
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
                    messageID
                }
              );

              resolve();
            }
          );
        })
      );

      return adultOutgoing.bypass(() =>
        api.sendMessage(
          `✅ Message sent successfully!\n` +
          `🔗 Connected Group: ${targetTID}`,
          threadID,
          undefined,
          messageID
        )
      );

    } catch (err) {
      console.error(
        "[RCHAT MAIN ERROR]",
        err
      );

      return adultOutgoing.bypass(() =>
        api.sendMessage(
          "❌ Error: Failed to send the message.",
          threadID,
          undefined,
          messageID
        )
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

    if (
      currentTID === sourceTID
    ) {
      sendToTID =
        targetTID;

    } else if (
      currentTID === targetTID
    ) {
      sendToTID =
        sourceTID;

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

    if (
      !rawBody &&
      !attachments.length
    ) {
      return;
    }

    // ==========================================================
    // SERIAL REDIRECT
    // ==========================================================
    let finalText =
      rawBody;

    const serialMatch =
      rawBody.match(
        /^(\d{1,3})(?:\s+([\s\S]*))?$/
      );

    if (
      serialMatch &&
      groupCache[threadID]
    ) {
      const serial =
        serialMatch[1];

      const requestedTID =
        groupCache[threadID][serial];

      if (requestedTID) {
        sendToTID =
          String(requestedTID);

        finalText =
          serialMatch[2]
            ? serialMatch[2].trim()
            : "";

        if (
          !finalText &&
          !attachments.length
        ) {
          return adultOutgoing.bypass(() =>
            api.sendMessage(
              `⚠️ Group #${serial} selected, but no message was provided.`,
              threadID,
              undefined,
              messageID
            )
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
        ) ||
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
        `📩 RCHAT REPLY\n` +
        `━━━━━━━━━━━━━━━━━━\n` +
        `👤 From: ${senderName}\n` +
        `💬 Message: ${
          finalText ||
          "Sent an attachment"
        }\n` +
        `━━━━━━━━━━━━━━━━━━\n` +
        `↩️ Reply to continue`,

      ...(attachment.length
        ? { attachment }
        : {})
    };

    // ==========================================================
    // SEND REPLY
    // ==========================================================
    try {
      await adultOutgoing.bypass(() =>
        new Promise((resolve) => {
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
                    () => {},
                    threadID
                  );
                } catch (e) {}

                return resolve();
              }

              if (
                !info ||
                !info.messageID
              ) {
                console.error(
                  "[RCHAT] Reply messageID missing."
                );

                return resolve();
              }

              // ------------------------------------------------
              // KEEP REPLY LOOP ALIVE
              // ------------------------------------------------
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

              // ------------------------------------------------
              // SUCCESS REACTION
              // ------------------------------------------------
              try {
                api.setMessageReaction(
                    "✅",
                    messageID,
                    () => {},
                    threadID
                  );
              } catch (e) {}

              resolve();
            }
          );
        })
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
                    () => {},
                    threadID
                  );
      } catch (e) {}
    }
  }
};

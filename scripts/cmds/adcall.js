const { loadBox } = require("../../rakib/customId/ownBox");

module.exports = {
  config: {
    name: "adcall",
    version: "5.0",
    author: "Rakib",
    role: 0,
    shortDescription: "Send message to admin groups",
    category: "utility",
    guide: {
      en: "{pn} <message>"
    }
  },

  onStart: async function ({
    api,
    event,
    args,
    usersData,
    commandName
  }) {
    const msg = args.join(" ").trim();

    if (!msg) {
      return api.sendMessage(
        "❌ Please provide a message.",
        event.threadID
      );
    }

    try {
      const ownBox = await loadBox();

      if (!Array.isArray(ownBox) || ownBox.length === 0) {
        return api.sendMessage(
          "❌ No admin groups configured.",
          event.threadID
        );
      }

      const senderID = String(event.senderID);

      let senderName = "Unknown";

      try {
        senderName = await usersData.getName(senderID);
      } catch {
        try {
          const senderInfo = await api.getUserInfo(senderID);
          senderName =
            senderInfo?.[senderID]?.name || "Unknown";
        } catch {}
      }

      const sourceThreadID = String(event.threadID);

      const forwardMsg =
`📢 𝗔𝗗𝗖𝗔𝗟𝗟 𝗔𝗟𝗘𝗥𝗧

👤 From: ${senderName}
🆔 User ID: ${senderID}
💬 Message: ${msg}

📍 From Group ID: ${sourceThreadID}

↩️ Reply to this message to reply back.`;

      let successCount = 0;

      /*
       * Remove duplicate group IDs
       */
      const targetGroups = [
        ...new Set(
          ownBox
            .map(String)
            .filter(Boolean)
        )
      ];

      /*
       * Send to every admin group
       */
      for (const targetThreadID of targetGroups) {
        try {
          const info = await new Promise(
            (resolve, reject) => {
              api.sendMessage(
                forwardMsg,
                targetThreadID,
                (err, result) => {
                  if (err) {
                    return reject(err);
                  }

                  resolve(result);
                }
              );
            }
          );

          if (info?.messageID) {
            /*
             * Save route:
             *
             * Admin group reply
             *        ↓
             * Original group
             */
            global.GoatBot.onReply.set(
              info.messageID,
              {
                commandName,

                /*
                 * Message that was sent
                 * inside admin group
                 */
                targetMessageID:
                  info.messageID,

                /*
                 * Original sender's group
                 */
                backToTID:
                  sourceThreadID,

                /*
                 * Original command message
                 */
                backToMID:
                  event.messageID,

                /*
                 * Extra information
                 */
                sourceUserID:
                  senderID,

                sourceThreadID:
                  sourceThreadID,

                adminThreadID:
                  String(targetThreadID)
              }
            );
          }

          successCount++;
        } catch (err) {
          console.log(
            "❌ Failed to send adcall to:",
            targetThreadID,
            err?.message || err
          );
        }
      }

      if (successCount > 0) {
        return api.sendMessage(
          `✅ Adcall sent to ${successCount} admin group(s).\n\n↩️ Admins can reply directly to the message.`,
          event.threadID
        );
      }

      return api.sendMessage(
        "❌ Could not send to any admin group.",
        event.threadID
      );

    } catch (err) {
      console.error(
        "[ADCALL ERROR]",
        err
      );

      return api.sendMessage(
        "❌ Something went wrong.",
        event.threadID
      );
    }
  },


  /*
   * ============================================================
   * REPLY LOOP
   * ============================================================
   */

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

    const currentThreadID =
      String(threadID);

    const originalThreadID =
      String(Reply.sourceThreadID || Reply.backToTID);

    const adminThreadID =
      String(Reply.adminThreadID || "");

    let senderName = "Unknown";

    try {
      senderName =
        await usersData.getName(senderID);
    } catch {
      try {
        const info =
          await api.getUserInfo(senderID);

        senderName =
          info?.[senderID]?.name ||
          "Unknown";
      } catch {}
    }

    /*
     * ========================================================
     * ADMIN → USER
     * ========================================================
     *
     * Reply যদি admin group থেকে আসে,
     * তাহলে original group-এ পাঠাবে।
     */

    if (
      adminThreadID &&
      currentThreadID === adminThreadID
    ) {
      const replyText =
        body?.trim() ||
        "Sent an attachment";

      const message =
`📩 𝗔𝗗𝗖𝗔𝗟𝗟 𝗥𝗘𝗣𝗟𝗬

👤 Admin: ${senderName}
💬 Reply: ${replyText}

━━━━━━━━━━━━━━━━━━
↩️ Reply to continue`;

      try {
        const info = await new Promise(
          (resolve, reject) => {
            api.sendMessage(
              message,
              originalThreadID,
              (err, result) => {
                if (err) {
                  return reject(err);
                }

                resolve(result);
              },
              Reply.backToMID
            );
          }
        );

        /*
         * Continue loop:
         *
         * User/original group can reply
         * to this admin response.
         */

        if (info?.messageID) {
          global.GoatBot.onReply.set(
            info.messageID,
            {
              commandName,

              targetMessageID:
                info.messageID,

              backToTID:
                currentThreadID,

              backToMID:
                messageID,

              sourceThreadID:
                currentThreadID,

              adminThreadID:
                adminThreadID
            }
          );
        }

        api.setMessageReaction(
          "✅",
          messageID,
          currentThreadID,
          () => {},
          true
        );

      } catch (err) {
        console.error(
          "[ADCALL ADMIN REPLY ERROR]",
          err
        );

        api.setMessageReaction(
          "❌",
          messageID,
          currentThreadID,
          () => {},
          true
        );
      }

      return;
    }


    /*
     * ========================================================
     * USER → ADMIN
     * ========================================================
     *
     * Original group থেকে reply করলে
     * admin group-এ পাঠাবে।
     */

    const replyText =
      body?.trim() ||
      "Sent an attachment";

    const message =
`📩 𝗔𝗗𝗖𝗔𝗟𝗟 𝗙𝗢𝗟𝗟𝗢𝗪-𝗨𝗣

👤 From: ${senderName}
🆔 User ID: ${senderID}
💬 Reply: ${replyText}

📍 From Group ID: ${currentThreadID}

━━━━━━━━━━━━━━━━━━
↩️ Reply to continue`;

    /*
     * এখানে adminThreadID থাকলে সেই admin group-এ
     * পাঠানো হবে।
     */
    if (!adminThreadID) {
      return api.sendMessage(
        "❌ Admin reply route expired.",
        currentThreadID,
        messageID
      );
    }

    try {
      const info = await new Promise(
        (resolve, reject) => {
          api.sendMessage(
            message,
            adminThreadID,
            (err, result) => {
              if (err) {
                return reject(err);
              }

              resolve(result);
            },
            Reply.targetMessageID
          );
        }
      );

      /*
       * Continue two-way loop.
       */

      if (info?.messageID) {
        global.GoatBot.onReply.set(
          info.messageID,
          {
            commandName,

            targetMessageID:
              info.messageID,

            backToTID:
              currentThreadID,

            backToMID:
              messageID,

            sourceThreadID:
              currentThreadID,

            adminThreadID:
              adminThreadID
          }
        );
      }

      api.setMessageReaction(
        "✅",
        messageID,
        currentThreadID,
        () => {},
        true
      );

    } catch (err) {
      console.error(
        "[ADCALL USER REPLY ERROR]",
        err
      );

      api.setMessageReaction(
        "❌",
        messageID,
        currentThreadID,
        () => {},
        true
      );
    }
  }
};

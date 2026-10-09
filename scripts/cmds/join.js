const adultOutgoing = require("../../bot/handler/adultOutgoing");

module.exports = {
  config: {
    name: "join",
    version: "2.0",
    author: "Hoon",
    countDown: 5,
    role: 2,
    shortDescription: "Join/add bot to a group",
    longDescription: "Show active bot groups and join/add using group TID",
    category: "user",
    guide: {
      en:
        "{p}{n} - Show active group list\n" +
        "{p}{n} <TID> - Join using TID"
    }
  },

  // ==========================================================
  // ON START
  // ==========================================================
  onStart: async function ({
    api,
    event,
    args,
    message,
    threadsData
  }) {
    try {
      /*
       * ==========================================
       * DIRECT TID MODE
       * join <TID>
       * ==========================================
       */

      if (args && args.length > 0) {
        const input =
          args.join(" ").trim();

        const threadID =
          input.replace(/\D/g, "");

        if (!threadID) {
          return adultOutgoing.bypass(() =>
            message.reply(
              "❌ | Invalid Thread ID.\n\n" +
              "Example:\n" +
              "join 1234567890123456"
            )
          );
        }

        return await joinByThreadID({
          api,
          event,
          message,
          threadID,
          oldMessageID: null
        });
      }

      /*
       * ==========================================
       * GET THREADS FROM DATABASE
       * ==========================================
       */

      const allThreads =
        await threadsData.getAll();

      const botID =
        String(api.getCurrentUserID());

      /*
       * ==========================================
       * ONLY ACTIVE GROUPS
       * ==========================================
       *
       * Bot must:
       * - have thread data
       * - be a group
       * - exist in members
       * - have inGroup === true
       */

      const filteredList =
        allThreads.filter(group => {
          if (
            !group ||
            !group.threadID ||
            !group.isGroup
          ) {
            return false;
          }

          const members =
            Array.isArray(group.members)
              ? group.members
              : [];

          const botMember =
            members.find(member =>
              member &&
              String(member.userID) === botID
            );

          return (
            botMember &&
            botMember.inGroup === true
          );
        });

      /*
       * ==========================================
       * REMOVE DUPLICATE TIDS
       * ==========================================
       */

      const uniqueGroups = [];
      const seen = new Set();

      for (const group of filteredList) {
        const tid =
          String(group.threadID);

        if (seen.has(tid)) {
          continue;
        }

        seen.add(tid);

        uniqueGroups.push(group);
      }

      if (!uniqueGroups.length) {
        return adultOutgoing.bypass(() =>
          message.reply(
            "❌ | No active group chats found."
          )
        );
      }

      /*
       * ==========================================
       * BUILD GROUP LIST
       * ==========================================
       */

      let msg =
`╭────『 GROUP LIST 』────╮
 🤖 HOON TESSA BOT
 📦 Active Groups: ${uniqueGroups.length}


`;

      const validGroups = [];

      uniqueGroups.forEach((group, index) => {
        const threadID =
          group.threadID ||
          group.threadKey ||
          group.thread_id;

        if (!threadID) {
          return;
        }

        let groupName =
          group.threadName ||
          group.name ||
          group.thread_name ||
          group.title ||
          group.chatName;

        if (
          !groupName ||
          String(groupName).trim() === ""
        ) {
          groupName =
            "Unnamed Group";
        }

        groupName =
          String(groupName);

        const tid =
          String(threadID);

        validGroups.push({
          threadID: tid,
          threadName: groupName
        });

        msg +=
`╭─〔 ${validGroups.length} 〕────────
 📌 ${groupName}
 🆔 ${tid}


`;
      });

      msg +=
`💬 Reply:
 Number → Select group
 join <TID> → Direct join

Example:
join 1234567890123456`;

      /*
       * ==========================================
       * SEND LIST
       * BYPASS ADULT OUTGOING FILTER
       * ==========================================
       */

      const sentMessage =
        await adultOutgoing.bypass(() =>
          message.reply(msg)
        );

      if (
        !sentMessage ||
        !sentMessage.messageID
      ) {
        console.error(
          "[JOIN] List messageID missing."
        );

        return;
      }

      /*
       * ==========================================
       * SAVE REPLY DATA
       * ==========================================
       */

      global.GoatBot.onReply.set(
        sentMessage.messageID,
        {
          commandName: "join",

          messageID:
            sentMessage.messageID,

          threadID:
            event.threadID,

          author:
            event.senderID,

          groups:
            validGroups
        }
      );

    } catch (error) {
      console.error(
        "[JOIN] Error listing groups:",
        error
      );

      return adultOutgoing.bypass(() =>
        message.reply(
`❌ | Failed to get active group list.

${error.message}`
        )
      );
    }
  },

  // ==========================================================
  // ON REPLY
  // ==========================================================
  onReply: async function ({
    api,
    event,
    Reply,
    message
  }) {
    try {
      /*
       * ==========================================
       * ONLY COMMAND OWNER
       * ==========================================
       */

      if (
        String(event.senderID) !==
        String(Reply.author)
      ) {
        return;
      }

      /*
       * ==========================================
       * INPUT
       * ==========================================
       */

      const body =
        String(event.body || "")
          .trim();

      let input =
        body;

      if (
        input
          .toLowerCase()
          .startsWith("join ")
      ) {
        input =
          input
            .slice(5)
            .trim();
      }

      /*
       * ==========================================
       * DIRECT TID
       * ==========================================
       */

      if (
        /^\d{10,}$/.test(input)
      ) {
        return await joinByThreadID({
          api,
          event,
          message,
          threadID: input,
          oldMessageID:
            Reply.messageID
        });
      }

      /*
       * ==========================================
       * NUMBER SELECTION
       * ==========================================
       */

      const groupIndex =
        parseInt(input, 10);

      if (
        Number.isNaN(groupIndex) ||
        groupIndex <= 0
      ) {
        return adultOutgoing.bypass(() =>
          message.reply(
`⚠️ | Invalid input.

Reply with:
1-${Reply.groups?.length || "available groups"}

Or:
join <TID>`
          )
        );
      }

      if (
        !Array.isArray(Reply.groups) ||
        groupIndex > Reply.groups.length
      ) {
        return adultOutgoing.bypass(() =>
          message.reply(
            "❌ | Invalid group number."
          )
        );
      }

      const selectedGroup =
        Reply.groups[
          groupIndex - 1
        ];

      if (!selectedGroup) {
        return adultOutgoing.bypass(() =>
          message.reply(
            "❌ | Group not found."
          )
        );
      }

      /*
       * ==========================================
       * JOIN SELECTED GROUP
       * ==========================================
       */

      return await joinByThreadID({
        api,
        event,
        message,

        threadID:
          selectedGroup.threadID,

        groupName:
          selectedGroup.threadName,

        oldMessageID:
          Reply.messageID
      });

    } catch (error) {
      console.error(
        "[JOIN REPLY] Error:",
        error
      );

      return adultOutgoing.bypass(() =>
        message.reply(
`❌ | An error occurred.

${error.message}`
        )
      );
    }
  }
};


/*
 * ============================================================
 * JOIN BY THREAD ID
 * ============================================================
 */

async function joinByThreadID({
  api,
  event,
  message,
  threadID,
  groupName,
  oldMessageID
}) {
  try {
    threadID =
      String(threadID).trim();

    if (!threadID) {
      return adultOutgoing.bypass(() =>
        message.reply(
          "❌ | Thread ID is required."
        )
      );
    }

    /*
     * ==========================================
     * DELETE PREVIOUS LIST MESSAGE
     * ==========================================
     */

    if (oldMessageID) {
      try {
        await message.unsend(
          oldMessageID,
          event.threadID
        );
      } catch (error) {
        console.log(
          "[JOIN] Failed to delete old message:",
          error.message
        );
      }
    }

    /*
     * ==========================================
     * GET BOT UID
     * ==========================================
     */

    let botID;

    try {
      if (
        typeof api.getCurrentUserID ===
        "function"
      ) {
        botID =
          await api.getCurrentUserID();
      }
    } catch (error) {
      console.log(
        "[JOIN] getCurrentUserID failed:",
        error.message
      );
    }

    /*
     * FCA FALLBACK
     */

    if (!botID) {
      botID =
        api.currentUserID ||
        api.userID ||
        null;
    }

    if (!botID) {
      return adultOutgoing.bypass(() =>
        message.reply(
`❌ | Bot UID could not be detected.

Please check your FCA currentUserID implementation.`
        )
      );
    }

    /*
     * ==========================================
     * GET GROUP INFO
     * ==========================================
     */

    let threadInfo =
      null;

    try {
      if (
        typeof api.getThreadInfo ===
        "function"
      ) {
        threadInfo =
          await api.getThreadInfo(
            threadID
          );
      }
    } catch (error) {
      console.log(
        "[JOIN] getThreadInfo:",
        error.message
      );
    }

    /*
     * GET GROUP NAME
     */

    if (!groupName) {
      groupName =
        threadInfo?.threadName ||
        threadInfo?.name ||
        threadInfo?.title ||
        "Unknown Group";
    }

    /*
     * ==========================================
     * ADD BOT TO GROUP
     * ==========================================
     */

    try {
      await api.addUserToGroup(
        String(botID),
        String(threadID)
      );

    } catch (joinError) {
      console.error(
        "[JOIN] addUserToGroup failed:",
        joinError
      );

      return adultOutgoing.bypass(() =>
        message.reply(
`❌ | Failed to join/add bot to the group.

 🆔 TID: ${threadID}
Reason:
${joinError.message}

 The bot account must have permission/access to be added to this group.`
        )
      );
    }

    /*
     * ==========================================
     * SUCCESS
     * ==========================================
     */

    return adultOutgoing.bypass(() =>
      message.reply(
`╭──『 ADDED SUCCESS 』──╮
 ✅ Bot added successfully

 📌 Group: ${groupName}
 🆔 TID: ${threadID}
`
      )
    );

  } catch (error) {
    console.error(
      "[JOIN] Final error:",
      error
    );

    return adultOutgoing.bypass(() =>
      message.reply(
`❌ | Join failed.

${error.message}`
      )
    );
  }
}

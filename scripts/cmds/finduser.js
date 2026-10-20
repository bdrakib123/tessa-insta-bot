const { hasCurrentUserPermission } = require("../utils/rolePermissions");
module.exports = {
  config: {
    name: "finduser",
    aliases: ["searchuser"],
    version: "1.0",
    author: "Hoon",
    countDown: 5,
    role: 2,
    category: "owner",

    shortDescription: {
      en: "Find user and groups"
    },

    longDescription: {
      en: "Search a user by name and find all active groups where the user is present."
    },

    guide: {
      en: "{pn} <name>"
    }
  },

  onStart: async function ({
    api,
    threadsData,
    usersData,
    message,
    args,
    role,
    event
  }) {
    try {
      // ==========================
      // PERMISSION
      // ==========================

      if (!hasCurrentUserPermission(event.senderID, 2, event.threadID)) {
        return message.reply(
          "❌ | You don't have permission."
        );
      }

      // ==========================
      // SEARCH KEYWORD
      // ==========================

      const keyword = args
        .join(" ")
        .trim()
        .toLowerCase();

      if (!keyword) {
        return message.reply(
`❌ | Please provide a name.

Example:
finduser alasin`
        );
      }

      // ==========================
      // SEARCH USER DATABASE
      // ==========================

      const allUsers = await usersData.getAll();

      if (!Array.isArray(allUsers)) {
        return message.reply(
          "❌ | Failed to load user database."
        );
      }

      const matchedUsers = allUsers.filter(user => {
        if (!user) return false;

        const name = String(
          user.name ||
          user.fullName ||
          user.full_name ||
          ""
        ).trim();

        return (
          name &&
          name.toLowerCase().includes(keyword)
        );
      });

      if (!matchedUsers.length) {
        return message.reply(
`╭────『 FIND USER 』────╮
│ 🔎 Search: ${keyword}
│ 👤 Found: 0
╰──────────────────────╯

❌ No user found.`
        );
      }

      // ==========================
      // GET ALL THREADS
      // ==========================

      const allThreads =
        await threadsData.getAll();

      if (!Array.isArray(allThreads)) {
        return message.reply(
          "❌ | Failed to load thread database."
        );
      }

      // ==========================
      // BOT ID
      // ==========================

      const botID =
        String(global.GoatBot.botID);

      // ==========================
      // ACTIVE THREADS
      // SAME LOGIC AS THDLIST
      // ==========================

      const activeThreads =
        allThreads.filter(thread => {
          if (!thread?.threadID) {
            return false;
          }

          const members =
            Array.isArray(thread.members)
              ? thread.members
              : [];

          return members.some(member =>
            String(member?.userID) === botID &&
            member?.inGroup === true
          );
        });

      // ==========================
      // RESULT HEADER
      // ==========================

      let output =
`╭────『 FIND USER 』────╮
│ 🔎 Search: ${keyword}
│ 👤 Found: ${matchedUsers.length}
│ 📦 Active Groups: ${activeThreads.length}
╰──────────────────────╯

`;

      // ==========================
      // PROCESS EACH USER
      // ==========================

      for (let i = 0; i < matchedUsers.length; i++) {

        const user =
          matchedUsers[i];

        const uid = String(
          user.userID ||
          user.uid ||
          user.id ||
          ""
        ).trim();

        const name = String(
          user.name ||
          user.fullName ||
          user.full_name ||
          "Unknown User"
        ).trim();

        output +=
`〔 ${i + 1} 〕 ${name}
🆔 UID: ${uid}
`;

        // ==========================
        // FIND GROUPS
        // ==========================

        const foundGroups = [];

        for (const thread of activeThreads) {

          const threadID =
            String(thread.threadID);

          let found = false;

          // --------------------------------
          // FIRST: CHECK CACHED MEMBERS
          // --------------------------------

          const cachedMembers =
            Array.isArray(thread.members)
              ? thread.members
              : [];

          const cachedUser =
            cachedMembers.find(member =>
              String(member?.userID) === uid
            );

          if (
            cachedUser &&
            cachedUser.inGroup === true
          ) {
            found = true;
          }

          // --------------------------------
          // IF CACHE DOESN'T CONFIRM,
          // CHECK LIVE THREAD INFO
          // --------------------------------

          if (!found) {
            try {
              const info =
                await api.getThreadInfo(threadID);

              if (info) {

                // participantIDs
                if (
                  Array.isArray(info.participantIDs)
                ) {
                  found =
                    info.participantIDs.some(id =>
                      String(id) === uid
                    );
                }

                // userInfo fallback
                if (
                  !found &&
                  Array.isArray(info.userInfo)
                ) {
                  found =
                    info.userInfo.some(member =>
                      String(
                        member?.id ||
                        member?.userID ||
                        ""
                      ) === uid
                    );
                }
              }

            } catch (error) {
              console.log(
                `[FINDUSER] Failed thread ${threadID}:`,
                error.message
              );
            }
          }

          // --------------------------------
          // USER FOUND IN GROUP
          // --------------------------------

          if (found) {

            let groupName =
              thread.threadName ||
              thread.name ||
              thread.title ||
              "Unnamed Group";

            // Try live name
            try {
              const info =
                await api.getThreadInfo(threadID);

              if (
                info?.threadName
              ) {
                groupName =
                  info.threadName;
              }

            } catch {}

            // Prevent duplicate group
            if (
              !foundGroups.some(
                group =>
                  group.id === threadID
              )
            ) {
              foundGroups.push({
                name: groupName,
                id: threadID
              });
            }
          }
        }

        // ==========================
        // SHOW GROUPS
        // ==========================

        if (!foundGroups.length) {

          output +=
`\n👥 Groups: Not found

`;

        } else {

          output +=
`\n👥 Groups: ${foundGroups.length}

`;

          foundGroups.forEach(
            (group, index) => {

              output +=
`   ${index + 1}. ${group.name}
   🆔 ${group.id}

`;
            }
          );
        }
      }

      // ==========================
      // FOOTER
      // ==========================

      output +=
`━━━━━━━━━━━━━━━━━━
✅ Search Complete
━━━━━━━━━━━━━━━━━━`;

      return message.reply(output);

    } catch (error) {

      console.error(
        "[FINDUSER] Error:",
        error
      );

      return message.reply(
`❌ | Failed to find user.

${error.message}`
      );
    }
  }
};
